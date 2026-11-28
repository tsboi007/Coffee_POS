import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OrdersService } from './orders.service';

function serviceWith(order: { id: number; status: OrderStatus } | null) {
  const update = jest.fn(async ({ data }) => ({ ...order, ...data }));
  const prisma = {
    order: { findUnique: jest.fn(async () => order), update },
    product: { findMany: jest.fn(async () => []) },
  } as unknown as PrismaService;
  return { service: new OrdersService(prisma), update };
}

describe('OrdersService.updateStatus', () => {
  it.each([
    ['PENDING', 'PREPARING'],
    ['PREPARING', 'READY'],
    ['READY', 'SERVED'],
  ] as [OrderStatus, OrderStatus][])('cho phép %s → %s', async (from, to) => {
    const { service, update } = serviceWith({ id: 1, status: from });
    await expect(service.updateStatus(1, to)).resolves.toMatchObject({ status: to });
    expect(update).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['PENDING', 'READY'],
    ['PENDING', 'SERVED'],
    ['READY', 'PENDING'],
    ['SERVED', 'PENDING'],
    ['PREPARING', 'PREPARING'],
  ] as [OrderStatus, OrderStatus][])('từ chối nhảy cóc / quay lui %s → %s', async (from, to) => {
    const { service, update } = serviceWith({ id: 1, status: from });
    await expect(service.updateStatus(1, to)).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('404 khi đơn không tồn tại', async () => {
    const { service } = serviceWith(null);
    await expect(service.updateStatus(99, OrderStatus.PREPARING)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('OrdersService.create', () => {
  it('đổi lỗi luật bán hàng thành 400 trước khi chạm DB', async () => {
    const { service } = serviceWith(null);
    await expect(service.create([{ productId: 1, size: 'M', qty: 1 }])).rejects.toBeInstanceOf(BadRequestException);
  });
});
