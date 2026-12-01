import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser, CurrentUser, Public, Roles } from '../auth/decorators';
import { ListSepayQuery, OrderPaymentDto, SepayWebhookDto } from './payments.dto';
import { PaymentsService } from './payments.service';
import { SepaySignatureGuard } from './sepay-signature.guard';

@ApiTags('Payments')
@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /**
   * SePay webhook (HMAC-SHA256). Public route: authenticated by signature instead of JWT.
   * Must answer 200 + {"success": true} within 30s, also for duplicates and unmatched transfers,
   * otherwise SePay keeps retrying.
   */
  @Public()
  @UseGuards(SepaySignatureGuard)
  @Post('webhooks/sepay')
  @HttpCode(200)
  @ApiHeader({ name: 'X-SePay-Signature', description: 'sha256=<hex HMAC-SHA256(secret, "{timestamp}.{rawBody}")>' })
  @ApiHeader({ name: 'X-SePay-Timestamp', description: 'Unix timestamp (giây), lệch tối đa 300 giây' })
  @ApiOkResponse({ schema: { example: { success: true } } })
  @ApiUnauthorizedResponse({ description: 'Thiếu hoặc sai chữ ký' })
  async sepayWebhook(@Body() dto: SepayWebhookDto) {
    await this.payments.handleSepay(dto);
    return { success: true };
  }

  /** Mã VietQR cho số tiền còn phải trả của đơn (nội dung = mã đơn không gạch, vd CP000123). */
  @ApiBearerAuth()
  @Roles(Role.CASHIER, Role.ADMIN)
  @Get('payments/qr/:code')
  paymentQr(@Param('code') code: string) {
    return this.payments.paymentQr(code);
  }

  /** Trang Giao dịch SePay - chỉ chủ quán. ?result=NO_ORDER */
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @Get('payments/sepay')
  listSepay(@Query() q: ListSepayQuery) {
    return this.payments.listSepay(q.result);
  }

  /** Thu tiền mặt (thu ngân) hoặc xác nhận đã xử lý thanh toán lệch (chủ quán). */
  @ApiBearerAuth()
  @Roles(Role.CASHIER, Role.ADMIN)
  @Patch('orders/:id/payment')
  updateOrderPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OrderPaymentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.payments.updateOrderPayment(id, dto.action, user);
  }
}
