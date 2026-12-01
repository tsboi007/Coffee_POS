import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PaymentMethod, PaymentStatus, Prisma, Role, SepayMatchResult } from '@prisma/client';
import { AuthUser } from '../auth/decorators';
import { PrismaService } from '../prisma/prisma.service';
import {
  bankAccountFromEnv,
  extractOrderCode,
  parseSepayDate,
  paymentStatusFor,
  transferContentFor,
  vietQrUrl,
} from './payment-matching';
import { SepayWebhookDto } from './payments.dto';

export interface SepayHandleResult {
  duplicate: boolean;
  matchResult: SepayMatchResult;
  orderCode: string | null;
  paymentStatus: PaymentStatus | null;
}

const isUniqueViolation = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Records a SePay transaction and, for incoming transfers, applies it to the matching order.
   * Idempotent: the SePay `id` is the primary key, so retries/replays never count money twice.
   */
  async handleSepay(dto: SepayWebhookDto): Promise<SepayHandleResult> {
    const transactionDate = parseSepayDate(dto.transactionDate);
    if (!transactionDate) throw new BadRequestException('transactionDate không hợp lệ');

    const base = {
      id: dto.id,
      gateway: dto.gateway,
      transactionDate,
      accountNumber: dto.accountNumber,
      code: dto.code ?? null,
      content: dto.content,
      transferType: dto.transferType,
      transferAmount: dto.transferAmount,
      referenceCode: dto.referenceCode ?? '',
      description: dto.description ?? '',
      rawPayload: { ...dto } as Prisma.InputJsonObject,
    };
    const orderCode = dto.transferType === 'in' ? extractOrderCode(dto.code, dto.content) : null;

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.transferType === 'out') {
          await tx.sepayTransaction.create({ data: { ...base, matchResult: SepayMatchResult.OUTGOING } });
          return { duplicate: false, matchResult: SepayMatchResult.OUTGOING, orderCode: null, paymentStatus: null };
        }

        const order = orderCode ? await tx.order.findUnique({ where: { code: orderCode } }) : null;
        if (!order) {
          await tx.sepayTransaction.create({ data: { ...base, matchResult: SepayMatchResult.NO_ORDER } });
          this.logger.warn(`SePay transaction ${dto.id} did not match any order (content: "${dto.content}")`);
          return { duplicate: false, matchResult: SepayMatchResult.NO_ORDER, orderCode, paymentStatus: null };
        }

        // Serialize concurrent transfers for the same order so paidAmount is summed correctly.
        await tx.$queryRaw`SELECT id FROM orders WHERE id = ${order.id} FOR UPDATE`;
        await tx.sepayTransaction.create({
          data: { ...base, matchResult: SepayMatchResult.MATCHED, orderId: order.id },
        });
        const locked = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
        const paidAmount = locked.paidAmount + dto.transferAmount;
        const paymentStatus = paymentStatusFor(paidAmount, locked.total);
        const covered = paymentStatus === PaymentStatus.PAID || paymentStatus === PaymentStatus.OVERPAID;
        await tx.order.update({
          where: { id: order.id },
          data: {
            paidAmount,
            paymentStatus,
            paymentMethod: PaymentMethod.BANK_TRANSFER,
            paidAt: covered ? (locked.paidAt ?? new Date()) : locked.paidAt,
          },
        });
        return { duplicate: false, matchResult: SepayMatchResult.MATCHED, orderCode: order.code, paymentStatus };
      });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      const existing = await this.prisma.sepayTransaction.findUniqueOrThrow({
        where: { id: dto.id },
        include: { order: { select: { code: true, paymentStatus: true } } },
      });
      return {
        duplicate: true,
        matchResult: existing.matchResult,
        orderCode: existing.order?.code ?? null,
        paymentStatus: existing.order?.paymentStatus ?? null,
      };
    }
  }

  /** VietQR for the amount still owed on an order; content carries the order code for matching. */
  async paymentQr(code: string) {
    const account = bankAccountFromEnv();
    if (!account) throw new ServiceUnavailableException('Chưa cấu hình tài khoản nhận chuyển khoản');
    const order = await this.prisma.order.findUnique({ where: { code } });
    if (!order) throw new NotFoundException('Không tìm thấy đơn');

    const amount = Math.max(order.total - order.paidAmount, 0);
    const content = transferContentFor(order.code);
    return {
      orderCode: order.code,
      amount,
      content,
      bank: account.bank,
      accountNumber: account.accountNumber,
      accountName: account.accountName,
      qrUrl: amount > 0 ? vietQrUrl(account, amount, content) : null,
    };
  }

  listSepay(result?: SepayMatchResult) {
    return this.prisma.sepayTransaction.findMany({
      where: result ? { matchResult: result } : {},
      include: { order: { select: { code: true, total: true, paidAmount: true, paymentStatus: true } } },
      orderBy: { receivedAt: 'desc' },
      take: 200,
    });
  }

  /**
   * CASH: cashier collected cash for an unpaid order.
   * RESOLVE: admin confirms an under/over-paid transfer was settled by hand.
   */
  async updateOrderPayment(id: number, action: 'CASH' | 'RESOLVE', user: AuthUser) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Không tìm thấy đơn');

    let updated: Prisma.BatchPayload;
    if (action === 'CASH') {
      updated = await this.prisma.order.updateMany({
        where: { id, paymentStatus: PaymentStatus.UNPAID },
        data: {
          paymentStatus: PaymentStatus.PAID,
          paymentMethod: PaymentMethod.CASH,
          paidAmount: order.total,
          paidAt: new Date(),
        },
      });
      if (updated.count === 0) throw new BadRequestException('Đơn này đã có thanh toán');
    } else {
      if (user.role !== Role.ADMIN) throw new ForbiddenException('Chỉ chủ quán được xử lý thanh toán lệch');
      updated = await this.prisma.order.updateMany({
        where: { id, paymentStatus: { in: [PaymentStatus.UNDERPAID, PaymentStatus.OVERPAID] } },
        data: { paymentStatus: PaymentStatus.PAID, paidAt: order.paidAt ?? new Date() },
      });
      if (updated.count === 0) throw new BadRequestException('Đơn không ở trạng thái thanh toán thiếu/dư');
    }

    return this.prisma.order.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { id: 'asc' } } } });
  }
}
