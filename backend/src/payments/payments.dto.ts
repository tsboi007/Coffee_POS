import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { SepayMatchResult } from '@prisma/client';

const emptyIfNullish = ({ value }: { value: unknown }) => (value === null || value === undefined ? '' : value);

/** Payload SePay POSTs to the webhook (JSON). See docs.sepay.vn/tich-hop-webhooks.html. */
export class SepayWebhookDto {
  @IsInt()
  @Min(1)
  id: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  gateway: string;

  @Matches(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/, { message: 'transactionDate phải có dạng YYYY-MM-DD HH:mm:ss' })
  transactionDate: string;

  @IsString()
  @MaxLength(50)
  accountNumber: string;

  /** Payment code parsed by SePay; null when no configured rule matched. */
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsString()
  @MaxLength(100)
  code: string | null;

  @Transform(emptyIfNullish)
  @IsString()
  @MaxLength(500)
  content: string;

  @IsIn(['in', 'out'])
  transferType: 'in' | 'out';

  @IsInt()
  @Min(0)
  transferAmount: number;

  @IsOptional()
  @IsInt()
  accumulated?: number;

  @IsOptional()
  @Transform(emptyIfNullish)
  @IsString()
  @MaxLength(250)
  subAccount?: string;

  @IsOptional()
  @Transform(emptyIfNullish)
  @IsString()
  @MaxLength(100)
  referenceCode?: string;

  @IsOptional()
  @Transform(emptyIfNullish)
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class ListSepayQuery {
  @IsOptional()
  @IsEnum(SepayMatchResult)
  result?: SepayMatchResult;
}

export class OrderPaymentDto {
  /** CASH: cashier collected cash for an unpaid order. RESOLVE: admin settled an under/over-payment by hand. */
  @IsIn(['CASH', 'RESOLVE'])
  action: 'CASH' | 'RESOLVE';
}
