import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { OrderStatus, Size } from '@prisma/client';
import { MAX_QTY, MIN_QTY } from '../pricing/pricing';

/** Client chỉ gửi productId, size, qty. Field "price" nếu có sẽ bị ValidationPipe bỏ đi. */
export class OrderItemDto {
  @IsInt()
  @Min(1)
  productId: number;

  @IsEnum(Size, { message: 'Size phải là S, M hoặc L' })
  size: Size;

  @IsInt({ message: 'Số lượng phải là số nguyên' })
  @Min(MIN_QTY, { message: `Số lượng mỗi món phải từ ${MIN_QTY} đến ${MAX_QTY} ly` })
  @Max(MAX_QTY, { message: `Số lượng mỗi món phải từ ${MIN_QTY} đến ${MAX_QTY} ly` })
  qty: number;
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Đơn phải có ít nhất một món' })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];
}

export class UpdateStatusDto {
  @IsEnum(OrderStatus)
  status: OrderStatus;
}

export class ListOrdersQuery {
  @IsOptional()
  @IsEnum(OrderStatus, { each: true })
  status?: OrderStatus | OrderStatus[];
}
