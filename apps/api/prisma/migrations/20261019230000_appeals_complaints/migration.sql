-- AlterTable
ALTER TABLE "catalog"."photographers" ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "gov"."reports" ADD COLUMN     "handled_action" VARCHAR(32),
ADD COLUMN     "notify_target" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "gov"."appeals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "photographer_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "target_status" VARCHAR(16) NOT NULL,
    "reason" VARCHAR(1000) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "handled_by" UUID,
    "handle_reason" VARCHAR(500),
    "handled_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appeals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appeals_status_created_at_idx" ON "gov"."appeals"("status", "created_at");

-- CreateIndex
CREATE INDEX "appeals_photographer_id_created_at_idx" ON "gov"."appeals"("photographer_id", "created_at");

-- CreateIndex
CREATE INDEX "reports_target_type_target_id_idx" ON "gov"."reports"("target_type", "target_id");
