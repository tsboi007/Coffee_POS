import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { OrderStatus, Role } from '@prisma/client';
import { AuthUser, CurrentUser, Roles } from '../auth/decorators';
import { CreateOrderDto, ListOrdersQuery, UpdateStatusDto } from './orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** UC02 Thanh toán / Tạo đơn - chỉ Thu ngân và Admin, bắt buộc đăng nhập (B1). */
  @Post()
  @Roles(Role.CASHIER, Role.ADMIN)
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.create(dto.items, { cashier: user });
  }

  /** UC08 Màn quầy pha. ?status=PENDING&status=PREPARING */
  @Get()
  list(@Query() q: ListOrdersQuery) {
    const statuses = q.status ? ([] as OrderStatus[]).concat(q.status) : undefined;
    return this.orders.list(statuses);
  }

  /** UC06 Hóa đơn */
  @Get(':code')
  findOne(@Param('code') code: string) {
    return this.orders.findByCode(code);
  }

  @Patch(':id/status')
  @Roles(Role.BARISTA, Role.ADMIN)
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStatusDto) {
    return this.orders.updateStatus(id, dto.status);
  }
}
