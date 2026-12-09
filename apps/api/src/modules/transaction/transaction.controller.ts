import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import {
  ConfirmPaymentDto,
  CreateContractDto,
  CreateInvoiceDto,
  CreatePaymentDto,
  IssueInvoiceDto,
  SaveSettlementAccountDto,
  SignContractDto,
} from './dto/transaction.dto';
import { TransactionService } from './transaction.service';

@ApiTags('交易-订单合同/支付/发票')
@ApiBearerAuth()
@Controller('service-orders')
export class OrderTransactionController {
  constructor(private readonly tx: TransactionService) {}

  @Post(':id/contract')
  @ApiOperation({ summary: '生成服务确认单（合同）' })
  createContract(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateContractDto) {
    return this.tx.createContract(user.id, id, dto);
  }

  @Get(':id/contract')
  @ApiOperation({ summary: '查看确认单' })
  getContract(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tx.getContract(user.id, id);
  }

  @Post(':id/payments')
  @ApiOperation({ summary: '发起付款（在线托管 / 对公转账登记）' })
  createPayment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreatePaymentDto) {
    return this.tx.createPayment(user.id, id, dto);
  }

  @Get(':id/payments')
  @ApiOperation({ summary: '支付记录' })
  listPayments(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tx.listPayments(user.id, id);
  }

  @Post(':id/invoices')
  @ApiOperation({ summary: '申请开票（普票/专票）' })
  requestInvoice(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateInvoiceDto) {
    return this.tx.requestInvoice(user.id, id, dto);
  }

  @Get(':id/invoices')
  @ApiOperation({ summary: '发票记录' })
  listInvoices(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tx.listInvoices(user.id, id);
  }
}

@ApiTags('交易-合同签署')
@ApiBearerAuth()
@Controller('contracts')
export class ContractController {
  constructor(private readonly tx: TransactionService) {}

  @Post(':id/sign')
  @ApiOperation({ summary: '确认签署（双方各签一次）' })
  sign(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: SignContractDto) {
    return this.tx.signContract(user.id, id, dto);
  }
}

@ApiTags('运营后台-支付确认')
@ApiBearerAuth()
@Controller('admin/payments')
export class AdminPaymentController {
  constructor(private readonly tx: TransactionService) {}

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '支付单列表（待核对队列）' })
  list(@Query('status') status?: string) {
    return this.tx.listAllPayments(status);
  }

  @Roles('admin')
  @Post(':id/confirm')
  @ApiOperation({ summary: '确认到账（对公转账核对 / 在线支付回调）' })
  confirm(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ConfirmPaymentDto) {
    return this.tx.confirmPayment(user.id, id, dto);
  }
}

@ApiTags('运营后台-发票')
@ApiBearerAuth()
@Controller('admin/invoices')
export class AdminInvoiceController {
  constructor(private readonly tx: TransactionService) {}

  @Roles('admin')
  @Get()
  @ApiOperation({ summary: '开票申请列表' })
  list(@Query('status') status?: string) {
    return this.tx.listAllInvoices(status);
  }

  @Roles('admin')
  @Post(':id/issue')
  @ApiOperation({ summary: '开具发票' })
  issue(@Param('id') id: string, @Body() dto: IssueInvoiceDto) {
    return this.tx.issueInvoice(id, dto);
  }

  @Roles('admin')
  @Post(':id/reject')
  @ApiOperation({ summary: '驳回开票申请' })
  reject(@Param('id') id: string, @Body() body: { reason: string }) {
    return this.tx.rejectInvoice(id, body?.reason ?? '资料不全');
  }
}

@ApiTags('交易-结算')
@ApiBearerAuth()
@Controller('settlements')
export class SettlementController {
  constructor(private readonly tx: TransactionService) {}

  @Get()
  @ApiOperation({ summary: '我的结算单（摄影师）' })
  list(@CurrentUser() user: AuthUser) {
    return this.tx.listSettlements(user.id);
  }

  @Roles('admin')
  @Post(':id/settled')
  @ApiOperation({ summary: '标记已结算（运营）' })
  settle(@Param('id') id: string) {
    return this.tx.markSettled(id);
  }
}

@ApiTags('交易-收款账户')
@ApiBearerAuth()
@Controller('photographers/me/settlement-account')
export class SettlementAccountController {
  constructor(private readonly tx: TransactionService) {}

  @Get()
  @ApiOperation({ summary: '我的收款账户' })
  get(@CurrentUser() user: AuthUser) {
    return this.tx.getSettlementAccount(user.id);
  }

  @Put()
  @ApiOperation({ summary: '保存收款账户（对公/个人）' })
  save(@CurrentUser() user: AuthUser, @Body() dto: SaveSettlementAccountDto) {
    return this.tx.saveSettlementAccount(user.id, dto);
  }
}
