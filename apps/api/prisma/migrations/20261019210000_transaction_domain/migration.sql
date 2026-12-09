-- AlterTable
ALTER TABLE "catalog"."photographers" ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;

-- CreateTable
CREATE TABLE "deal"."contracts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "contract_no" VARCHAR(32) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending_sign',
    "title" VARCHAR(120) NOT NULL,
    "snapshot" JSONB NOT NULL,
    "amount_cent" INTEGER NOT NULL,
    "customer_signed_at" TIMESTAMPTZ(6),
    "customer_signed_name" VARCHAR(64),
    "photographer_signed_at" TIMESTAMPTZ(6),
    "photographer_signed_name" VARCHAR(64),
    "file_url" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "channel" VARCHAR(16) NOT NULL,
    "method" VARCHAR(16) NOT NULL,
    "amount_cent" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "escrow_status" VARCHAR(16) NOT NULL DEFAULT 'none',
    "trade_no" VARCHAR(64),
    "voucher_url" TEXT,
    "paid_at" TIMESTAMPTZ(6),
    "released_at" TIMESTAMPTZ(6),
    "remark" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "invoice_type" VARCHAR(16) NOT NULL,
    "title_type" VARCHAR(16) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "tax_no" VARCHAR(32),
    "bank_name" VARCHAR(120),
    "bank_account" VARCHAR(64),
    "address" VARCHAR(200),
    "phone" VARCHAR(32),
    "amount_cent" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'requested',
    "file_url" TEXT,
    "remark" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issued_at" TIMESTAMPTZ(6),

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."settlements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "amount_cent" INTEGER NOT NULL,
    "fee_cent" INTEGER NOT NULL DEFAULT 0,
    "net_cent" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "settled_at" TIMESTAMPTZ(6),
    "remark" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "settlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."settlement_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "photographer_id" UUID NOT NULL,
    "account_type" VARCHAR(16) NOT NULL,
    "account_name" VARCHAR(120) NOT NULL,
    "bank_name" VARCHAR(120) NOT NULL,
    "account_no_enc" VARCHAR(255) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "settlement_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contracts_order_id_key" ON "deal"."contracts"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_contract_no_key" ON "deal"."contracts"("contract_no");

-- CreateIndex
CREATE INDEX "payments_order_id_idx" ON "deal"."payments"("order_id");

-- CreateIndex
CREATE INDEX "invoices_order_id_idx" ON "deal"."invoices"("order_id");

-- CreateIndex
CREATE INDEX "invoices_status_created_at_idx" ON "deal"."invoices"("status", "created_at");

-- CreateIndex
CREATE INDEX "settlements_photographer_id_status_idx" ON "deal"."settlements"("photographer_id", "status");

-- CreateIndex
CREATE INDEX "settlements_order_id_idx" ON "deal"."settlements"("order_id");

-- CreateIndex
CREATE UNIQUE INDEX "settlement_accounts_photographer_id_key" ON "deal"."settlement_accounts"("photographer_id");

-- AddForeignKey
ALTER TABLE "deal"."contracts" ADD CONSTRAINT "contracts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "deal"."service_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "deal"."service_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."invoices" ADD CONSTRAINT "invoices_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "deal"."service_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
