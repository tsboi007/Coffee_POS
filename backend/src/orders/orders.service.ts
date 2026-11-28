import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderSource, OrderStatus, Prisma } from '@prisma/client';
import { AuthUser } from '../auth/decorators';
import { PrismaService } from '../prisma/prisma.service';
import { CartItem, priceOrder, PricingError } from '../pricing/pricing';

const CODE_PREFIX: Record<OrderSource, string> = {
  COUNTER: 'CP',
  GRABFOOD: 'GRAB',
  SHOPEEFOOD: 'SPF',
};

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING: OrderStatus.PREPARING,
  PREPARING: OrderStatus.READY,
  READY: OrderStatus.SERVED,
};

const withItems = { items: { orderBy: { id: 'asc' } } } satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * UC02 Tạo đơn. Giá luôn đọc từ bảng products (chặn B3),
   * luật số lượng/đơn rỗng kiểm tra trong priceOrder (chặn B2).
   */
  async create(
    items: CartItem[],
    opts: { source?: OrderSource; cashier?: AuthUser; externalRef?: string } = {},
  ) {
    const source = opts.source ?? OrderSource.COUNTER;
    const ids = [...new Set(items.map((i) => i.productId))];
    const products = await this.prisma.product.findMany({ where: { id: { in: ids } } });

    let priced;
    try {
      priced = priceOrder(items, new Map(products.map((p) => [p.id, p])));
    } catch (e) {
      if (e instanceof PricingError) throw new BadRequestException(e.message);
      throw e;
    }

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          // mã tạm, thay bằng mã theo id ngay bên dưới trong cùng transaction
          code: `TMP-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          source,
          total: priced.total,
          counter: opts.cashier?.counter ?? null,
          cashierId: opts.cashier?.sub ?? null,
          items: { create: priced.lines },
        },
      });
      const code = opts.externalRef
        ? `${CODE_PREFIX[source]}-${opts.externalRef}`
        : `${CODE_PREFIX[source]}-${String(order.id).padStart(6, '0')}`;
      return tx.order.update({ where: { id: order.id }, data: { code }, include: withItems });
    });
  }

  list(statuses?: OrderStatus[]) {
    return this.prisma.order.findMany({
      where: statuses?.length ? { status: { in: statuses } } : {},
      include: withItems,
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
  }

  async findByCode(code: string) {
    const order = await this.prisma.order.findUnique({
      where: { code },
      include: { ...withItems, cashier: { select: { fullName: true } } },
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn');
    return order;
  }

  /** UC08 Pha chế chuyển trạng thái: Chờ pha → Đang pha → Đã xong → Đã giao */
  async updateStatus(id: number, status: OrderStatus) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Không tìm thấy đơn');
    if (NEXT_STATUS[order.status] !== status) {
      throw new BadRequestException(`Không thể chuyển đơn từ ${order.status} sang ${status}`);
    }
    return this.prisma.order.update({ where: { id }, data: { status }, include: withItems });
  }
}
