import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { decryptField, encryptField } from '../../common/crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ConfirmPaymentDto,
  CreateContractDto,
  CreateInvoiceDto,
  CreatePaymentDto,
  IssueInvoiceDto,
  SaveSettlementAccountDto,
  SignContractDto,
} from './dto/transaction.dto';

/** 平台佣金率：早期建议 0（先跑量），后期按等级调整 */
function platformFeeRate(): number {
  const raw = Number(process.env.PLATFORM_FEE_RATE ?? '0');
  return Number.isFinite(raw) && raw >= 0 && raw < 1 ? raw : 0;
}

@Injectable()
export class TransactionService {
  constructor(private readonly prisma: PrismaService) {}

  // ================= 合同 =================

  async createContract(userId: string, orderId: string, dto: CreateContractDto) {
    const { order } = await this.authorizeOrder(userId, orderId);
    if (order.contract) throw AppException.conflict('该订单已生成确认单');

    const amountCent = dto.amountCent ?? order.amountCent ?? 0;
    const contractNo = this.generateContractNo();

    return this.prisma.$transaction(async (tx) => {
      if (amountCent !== order.amountCent) {
        await tx.serviceOrder.update({ where: { id: order.id }, data: { amountCent } });
      }
      return tx.contract.create({
        data: {
          orderId: order.id,
          contractNo,
          title: dto.title ?? '拍摄服务确认单',
          amountCent,
          snapshot: {
            orderId: order.id,
            serviceDate: order.serviceDate,
            categoryCode: order.inquiry.categoryCode,
            cityCode: order.inquiry.cityCode,
            description: order.inquiry.description,
            amountCent,
          },
        },
      });
    });
  }

  async getContract(userId: string, orderId: string) {
    const { order } = await this.authorizeOrder(userId, orderId);
    if (!order.contract) throw AppException.notFound('确认单尚未生成');
    return this.serializeContract(order.contract);
  }

  /** 双方各自确认；两人都签完才生效 */
  async signContract(userId: string, contractId: string, dto: SignContractDto) {
    const contract = await this.prisma.contract.findUnique({
      where: { id: contractId },
      include: {
        order: { include: { inquiry: { include: { photographer: { select: { userId: true } } } } } },
      },
    });
    if (!contract) throw AppException.notFound('确认单不存在');
    if (contract.status === 'signed') throw AppException.badRequest('确认单已生效');
    if (contract.status === 'cancelled') throw AppException.badRequest('确认单已作废');

    const isCustomer = contract.order.customerId === userId;
    const isPhotographer = contract.order.inquiry.photographer.userId === userId;
    if (!isCustomer && !isPhotographer) throw AppException.forbidden();

    const now = new Date();
    const data: Record<string, unknown> = {};
    if (isCustomer) {
      if (contract.customerSignedAt) throw AppException.badRequest('你已确认过');
      data.customerSignedAt = now;
      data.customerSignedName = dto.name;
    } else {
      if (contract.photographerSignedAt) throw AppException.badRequest('你已确认过');
      data.photographerSignedAt = now;
      data.photographerSignedName = dto.name;
    }

    const bothSigned =
      (isCustomer ? true : Boolean(contract.customerSignedAt)) &&
      (isPhotographer ? true : Boolean(contract.photographerSignedAt));
    if (bothSigned) data.status = 'signed';

    const updated = await this.prisma.contract.update({ where: { id: contractId }, data });

    // 通知对方
    const peerUserId = isCustomer
      ? contract.order.inquiry.photographer.userId
      : contract.order.customerId;
    await this.prisma.notification.create({
      data: {
        userId: peerUserId,
        type: 'contract_signed',
        title: bothSigned ? '确认单已生效' : '对方已确认',
        body: bothSigned ? '双方都已确认，可以开始付款' : '等待你的确认',
        payload: { contractId, orderId: contract.orderId },
      },
    });

    return this.serializeContract(updated);
  }

  // ================= 支付 =================

  async createPayment(userId: string, orderId: string, dto: CreatePaymentDto) {
    const { order, isCustomer } = await this.authorizeOrder(userId, orderId);
    if (!isCustomer) throw AppException.forbidden('只有客户可以发起付款');

    // 在线托管：真实支付通道未接入前，只创建待支付单
    const amountCent = dto.amountCent ?? order.amountCent ?? 0;
    if (amountCent <= 0) throw AppException.badRequest('订单金额未确认，无法发起付款');

    const payment = await this.prisma.payment.create({
      data: {
        orderId: order.id,
        channel: dto.channel,
        method: dto.method,
        amountCent,
        status: 'pending',
        escrowStatus: dto.method === 'escrow' ? 'pending' : 'none',
        voucherUrl: dto.voucherUrl,
      },
    });

    // 对公转账：进入运营待核对队列（后台按 status=pending + method=offline_transfer 查询）
    return this.serializePayment(payment);
  }

  /** 运营确认到账（在线支付回调走同一入口） */
  async confirmPayment(adminId: string, paymentId: string, dto: ConfirmPaymentDto) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw AppException.notFound('支付单不存在');
    if (payment.status !== 'pending') throw AppException.badRequest('该支付单状态不可确认');

    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'paid',
          paidAt: now,
          tradeNo: dto.tradeNo ?? payment.tradeNo,
          escrowStatus: payment.method === 'escrow' ? 'held' : 'none',
          remark: dto.remark,
        },
      });
      const order = await tx.serviceOrder.findUnique({ where: { id: payment.orderId } });
      if (order) {
        await tx.serviceOrder.update({
          where: { id: order.id },
          data: {
            paymentStatus: p.escrowStatus === 'held' ? 'paid' : 'paid',
          },
        });
        await tx.notification.create({
          data: {
            userId: order.customerId,
            type: 'payment_confirmed',
            title: '付款已确认',
            body: p.escrowStatus === 'held' ? '款项已由平台托管，服务完成后结算给摄影师' : '款项已到账',
            payload: { orderId: order.id, paymentId: p.id },
          },
        });
        const photographer = await tx.photographer.findUnique({
          where: { id: order.photographerId },
          select: { userId: true },
        });
        if (photographer?.userId) {
          await tx.notification.create({
            data: {
              userId: photographer.userId,
              type: 'payment_confirmed',
              title: '客户已付款',
              body: '请按约定时间到场',
              payload: { orderId: order.id, paymentId: p.id },
            },
          });
        }
      }
      return p;
    });

    return this.serializePayment(updated);
  }

  async listPayments(userId: string, orderId: string) {
    const { order } = await this.authorizeOrder(userId, orderId);
    return this.prisma.payment.findMany({ where: { orderId: order.id }, orderBy: { createdAt: 'desc' } });
  }

  /** 运营后台：待核对的支付（对公转账为主） */
  async listAllPayments(status?: string) {
    const rows = await this.prisma.payment.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const orderIds = [...new Set(rows.map((r) => r.orderId))];
    const orders = await this.prisma.serviceOrder.findMany({
      where: { id: { in: orderIds } },
      select: { id: true, amountCent: true, customerId: true, photographerId: true },
    });
    const photographerIds = [...new Set(orders.map((o) => o.photographerId))];
    const photographers = await this.prisma.photographer.findMany({
      where: { id: { in: photographerIds } },
      select: { id: true, displayName: true, userId: true },
    });
    const customers = await this.prisma.user.findMany({
      where: { id: { in: orders.map((o) => o.customerId) } },
      select: { id: true, nickname: true },
    });
    const orderMap = new Map(orders.map((o) => [o.id, o]));
    const photoMap = new Map(photographers.map((p) => [p.id, p]));
    const customerMap = new Map(customers.map((c) => [c.id, c]));

    return rows.map((r) => {
      const order = orderMap.get(r.orderId);
      return {
        ...r,
        order: order
          ? {
              id: order.id,
              customer: order.customerId ? customerMap.get(order.customerId) ?? null : null,
              photographer: order.photographerId ? photoMap.get(order.photographerId) ?? null : null,
            }
          : null,
      };
    });
  }

  /** 运营后台：待开具的发票 */
  async listAllInvoices(status?: string) {
    const rows = await this.prisma.invoice.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const orderIds = [...new Set(rows.map((r) => r.orderId))];
    const orders = await this.prisma.serviceOrder.findMany({
      where: { id: { in: orderIds } },
      select: { id: true, customerId: true, photographerId: true },
    });
    const photographers = await this.prisma.photographer.findMany({
      where: { id: { in: orders.map((o) => o.photographerId) } },
      select: { id: true, displayName: true },
    });
    const orderMap = new Map(orders.map((o) => [o.id, o]));
    const photoMap = new Map(photographers.map((p) => [p.id, p]));
    return rows.map((r) => {
      const order = orderMap.get(r.orderId);
      return {
        ...r,
        order: order ? { id: order.id, photographer: photoMap.get(order.photographerId) ?? null } : null,
      };
    });
  }

  // ================= 发票 =================

  async requestInvoice(userId: string, orderId: string, dto: CreateInvoiceDto) {
    const { order, isCustomer } = await this.authorizeOrder(userId, orderId);
    if (!isCustomer) throw AppException.forbidden('只有客户可以申请开票');
    if (order.paymentStatus !== 'paid') throw AppException.badRequest('请先完成付款再申请发票');
    if (dto.invoiceType === 'special' && !dto.taxNo) {
      throw AppException.badRequest('增值税专用发票需要填写税号');
    }

    const amountCent = dto.amountCent ?? order.amountCent ?? 0;
    const invoice = await this.prisma.invoice.create({
      data: {
        orderId: order.id,
        invoiceType: dto.invoiceType,
        titleType: dto.titleType,
        title: dto.title,
        taxNo: dto.taxNo,
        bankName: dto.bankName,
        bankAccount: dto.bankAccount,
        address: dto.address,
        phone: dto.phone,
        amountCent,
        remark: dto.remark,
      },
    });

    // 开票申请进入运营待处理队列（后台按 status=requested 查询）
    return invoice;
  }

  async listInvoices(userId: string, orderId: string) {
    const { order } = await this.authorizeOrder(userId, orderId);
    return this.prisma.invoice.findMany({ where: { orderId: order.id }, orderBy: { createdAt: 'desc' } });
  }

  async issueInvoice(invoiceId: string, dto: IssueInvoiceDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw AppException.notFound('开票申请不存在');
    if (invoice.status !== 'requested') throw AppException.badRequest('该申请已处理');

    const updated = await this.prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: 'issued', fileUrl: dto.fileUrl, remark: dto.remark, issuedAt: new Date() },
    });

    const order = await this.prisma.serviceOrder.findUnique({ where: { id: invoice.orderId } });
    if (order) {
      await this.prisma.notification.create({
        data: {
          userId: order.customerId,
          type: 'invoice_issued',
          title: '发票已开具',
          body: '可前往订单详情查看',
          payload: { invoiceId, orderId: order.id },
        },
      });
    }
    return updated;
  }

  async rejectInvoice(invoiceId: string, reason: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw AppException.notFound('开票申请不存在');
    if (invoice.status !== 'requested') throw AppException.badRequest('该申请已处理');
    return this.prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: 'rejected', remark: reason },
    });
  }

  // ================= 结算 =================

  /** 订单完成后生成待结算单 */
  async createSettlementForOrder(orderId: string) {
    const order = await this.prisma.serviceOrder.findUnique({ where: { id: orderId } });
    if (!order) return null;
    if (!order.amountCent || order.amountCent <= 0) return null;

    const existing = await this.prisma.settlement.findFirst({ where: { orderId } });
    if (existing) return existing;

    const fee = Math.round(order.amountCent * platformFeeRate());
    return this.prisma.settlement.create({
      data: {
        orderId,
        photographerId: order.photographerId,
        amountCent: order.amountCent,
        feeCent: fee,
        netCent: order.amountCent - fee,
        status: 'pending',
      },
    });
  }

  async listSettlements(userId: string) {
    const photographer = await this.prisma.photographer.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!photographer) throw AppException.forbidden('你还不是摄影师');
    return this.prisma.settlement.findMany({
      where: { photographerId: photographer.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async markSettled(settlementId: string) {
    const s = await this.prisma.settlement.findUnique({ where: { id: settlementId } });
    if (!s) throw AppException.notFound('结算单不存在');
    if (s.status === 'settled') throw AppException.badRequest('已结算');
    return this.prisma.settlement.update({
      where: { id: settlementId },
      data: { status: 'settled', settledAt: new Date() },
    });
  }

  // ================= 收款账户 =================

  async getSettlementAccount(userId: string) {
    const photographer = await this.prisma.photographer.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!photographer) throw AppException.forbidden('你还不是摄影师');
    const account = await this.prisma.settlementAccount.findUnique({
      where: { photographerId: photographer.id },
    });
    if (!account) return null;
    return {
      id: account.id,
      accountType: account.accountType,
      accountName: account.accountName,
      bankName: account.bankName,
      accountNoMasked: this.maskAccount(decryptField(account.accountNoEnc)),
      status: account.status,
    };
  }

  async saveSettlementAccount(userId: string, dto: SaveSettlementAccountDto) {
    const photographer = await this.prisma.photographer.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!photographer) throw AppException.forbidden('你还不是摄影师');

    return this.prisma.settlementAccount.upsert({
      where: { photographerId: photographer.id },
      create: {
        photographerId: photographer.id,
        accountType: dto.accountType,
        accountName: dto.accountName,
        bankName: dto.bankName,
        accountNoEnc: encryptField(dto.accountNo),
      },
      update: {
        accountType: dto.accountType,
        accountName: dto.accountName,
        bankName: dto.bankName,
        accountNoEnc: encryptField(dto.accountNo),
        status: 'pending',
      },
    });
  }

  // ================= helpers =================

  private maskAccount(accountNo: string): string {
    if (accountNo.length <= 8) return accountNo;
    return `${accountNo.slice(0, 4)} **** **** ${accountNo.slice(-4)}`;
  }

  private generateContractNo(): string {
    const d = new Date();
    const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const rand = Math.floor(100000 + Math.random() * 900000);
    return `SG${date}${rand}`;
  }

  private serializeContract(c: any) {
    return {
      id: c.id,
      contractNo: c.contractNo,
      status: c.status,
      title: c.title,
      amountCent: c.amountCent,
      snapshot: c.snapshot,
      customerSignedAt: c.customerSignedAt,
      customerSignedName: c.customerSignedName,
      photographerSignedAt: c.photographerSignedAt,
      photographerSignedName: c.photographerSignedName,
      createdAt: c.createdAt,
    };
  }

  private serializePayment(p: any) {
    return {
      id: p.id,
      orderId: p.orderId,
      channel: p.channel,
      method: p.method,
      amountCent: p.amountCent,
      status: p.status,
      escrowStatus: p.escrowStatus,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    };
  }

  private async authorizeOrder(userId: string, orderId: string) {
    const order = await this.prisma.serviceOrder.findUnique({
      where: { id: orderId },
      include: {
        inquiry: { include: { photographer: { select: { userId: true, id: true } } } },
        contract: true,
      },
    });
    if (!order) throw AppException.notFound('订单不存在');
    const isCustomer = order.customerId === userId;
    const isPhotographer = order.inquiry.photographer.userId === userId;
    if (!isCustomer && !isPhotographer) throw AppException.forbidden();
    return { order, isCustomer, isPhotographer };
  }
}
