import { ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Headers,
  Module,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, MaxLength, ValidateNested } from 'class-validator';
import { OrderSource } from '@prisma/client';
import { Public } from '../auth/decorators';
import { CreateOrderDto } from '../orders/orders.dto';
import { OrdersModule } from '../orders/orders.module';
import { OrdersService } from '../orders/orders.service';

class DeliveryOrderDto {
  @IsIn([OrderSource.GRABFOOD, OrderSource.SHOPEEFOOD])
  source: 'GRABFOOD' | 'SHOPEEFOOD';

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  externalRef: string;

  @ValidateNested()
  @Type(() => CreateOrderDto)
  order: CreateOrderDto;
}

/**
 * UC07 Nhận đơn GrabFood / ShopeeFood.
 * Đối tác xác thực bằng header X-Partner-Key thay cho JWT nhân viên.
 */
@ApiTags('Integrations')
@ApiSecurity('partner-key')
@Controller('integrations')
class IntegrationsController {
  constructor(private readonly orders: OrdersService) {}

  @Public()
  @Post('delivery-orders')
  receive(@Headers('x-partner-key') key: string | undefined, @Body() dto: DeliveryOrderDto) {
    const expected = process.env.PARTNER_API_KEY;
    if (!expected || key !== expected) {
      throw new UnauthorizedException('Partner key không hợp lệ');
    }
    return this.orders.create(dto.order.items, {
      source: dto.source as OrderSource,
      externalRef: dto.externalRef,
    });
  }
}

@Module({
  imports: [OrdersModule],
  controllers: [IntegrationsController],
})
export class IntegrationsModule {}
