import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateContractDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  /** 合同金额（分）。不传则取订单金额 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  amountCent?: number;
}

export class SignContractDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  name!: string;
}

export class CreatePaymentDto {
  @IsIn(['wechat', 'douyin', 'alipay', 'bank_transfer'])
  channel!: string;

  /** escrow=在线托管；offline_transfer=对公转账 */
  @IsIn(['escrow', 'offline_transfer'])
  method!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  amountCent?: number;

  /** 对公转账凭证图片 */
  @IsOptional()
  @IsString()
  voucherUrl?: string;
}

export class ConfirmPaymentDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tradeNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  remark?: string;
}

export class CreateInvoiceDto {
  @IsIn(['normal', 'special'])
  invoiceType!: string;

  @IsIn(['company', 'personal'])
  titleType!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  taxNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  bankAccount?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  amountCent?: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  remark?: string;
}

export class IssueInvoiceDto {
  @IsOptional()
  @IsString()
  fileUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  remark?: string;
}

export class SaveSettlementAccountDto {
  @IsIn(['personal', 'company'])
  accountType!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  accountName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  bankName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  accountNo!: string;
}
