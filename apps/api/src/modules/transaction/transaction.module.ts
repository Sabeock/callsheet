import { Module } from '@nestjs/common';
import {
  AdminInvoiceController,
  AdminPaymentController,
  ContractController,
  OrderTransactionController,
  SettlementAccountController,
  SettlementController,
} from './transaction.controller';
import { TransactionService } from './transaction.service';

@Module({
  controllers: [
    OrderTransactionController,
    ContractController,
    AdminPaymentController,
    AdminInvoiceController,
    SettlementController,
    SettlementAccountController,
  ],
  providers: [TransactionService],
  exports: [TransactionService],
})
export class TransactionModule {}
