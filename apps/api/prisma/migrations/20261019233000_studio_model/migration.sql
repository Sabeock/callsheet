-- AlterTable
ALTER TABLE "catalog"."photographers" ADD COLUMN     "price_updated_at" TIMESTAMPTZ(6),
ADD COLUMN     "studio_id" UUID,
ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "catalog"."service_packages" ADD COLUMN     "studio_id" UUID,
ALTER COLUMN "photographer_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "deal"."inquiries" ADD COLUMN     "preferred_photographer_id" UUID,
ADD COLUMN     "studio_id" UUID,
ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."service_orders" ADD COLUMN     "assigned_photographer_id" UUID,
ADD COLUMN     "studio_id" UUID;

-- CreateTable
CREATE TABLE "catalog"."studios" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" VARCHAR(64) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "name_en" VARCHAR(64),
    "logo_url" TEXT,
    "cover_url" TEXT,
    "city_code" VARCHAR(16) NOT NULL,
    "founded_year" INTEGER,
    "tagline" VARCHAR(60),
    "intro" VARCHAR(2000),
    "headcount" INTEGER,
    "business_count" INTEGER,
    "execution_count" INTEGER,
    "photographer_count" INTEGER,
    "post_count" INTEGER,
    "categories" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "styles" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "service_cities" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "accepts_travel" BOOLEAN NOT NULL DEFAULT true,
    "legal_name" VARCHAR(120),
    "license_no" VARCHAR(64),
    "license_image_url" TEXT,
    "invoice_types" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "bank_name" VARCHAR(120),
    "bank_account_enc" TEXT,
    "bank_account_name" VARCHAR(120),
    "partners" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "level" VARCHAR(16) NOT NULL DEFAULT 'onboarding',
    "level_rank" INTEGER NOT NULL DEFAULT 3,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "price_public" BOOLEAN NOT NULL DEFAULT true,
    "owner_user_id" UUID NOT NULL,
    "rating_avg" DECIMAL(2,1) NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "favorite_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "studios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."studio_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "studio_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "role" VARCHAR(16) NOT NULL DEFAULT 'photographer',
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studio_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."studio_availability" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "studio_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'available',
    "note" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "studio_availability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "studios_slug_key" ON "catalog"."studios"("slug");

-- CreateIndex
CREATE INDEX "studios_status_city_code_idx" ON "catalog"."studios"("status", "city_code");

-- CreateIndex
CREATE INDEX "studios_status_level_rank_idx" ON "catalog"."studios"("status", "level_rank");

-- CreateIndex
CREATE UNIQUE INDEX "studio_members_photographer_id_key" ON "catalog"."studio_members"("photographer_id");

-- CreateIndex
CREATE INDEX "studio_members_studio_id_idx" ON "catalog"."studio_members"("studio_id");

-- CreateIndex
CREATE INDEX "studio_availability_date_status_idx" ON "catalog"."studio_availability"("date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "studio_availability_studio_id_date_key" ON "catalog"."studio_availability"("studio_id", "date");

-- CreateIndex
CREATE INDEX "service_packages_studio_id_status_idx" ON "catalog"."service_packages"("studio_id", "status");

-- AddForeignKey
ALTER TABLE "catalog"."service_packages" ADD CONSTRAINT "service_packages_studio_id_fkey" FOREIGN KEY ("studio_id") REFERENCES "catalog"."studios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."studio_members" ADD CONSTRAINT "studio_members_studio_id_fkey" FOREIGN KEY ("studio_id") REFERENCES "catalog"."studios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."studio_availability" ADD CONSTRAINT "studio_availability_studio_id_fkey" FOREIGN KEY ("studio_id") REFERENCES "catalog"."studios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
