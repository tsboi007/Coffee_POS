import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { SepaySignatureGuard } from './sepay-signature.guard';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, SepaySignatureGuard],
})
export class PaymentsModule {}
