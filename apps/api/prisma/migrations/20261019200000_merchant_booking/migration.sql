-- AlterTable
ALTER TABLE "catalog"."photographers" ADD COLUMN     "level" VARCHAR(8) NOT NULL DEFAULT 'B',
ADD COLUMN     "level_updated_at" TIMESTAMPTZ(6),
ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "catalog"."service_packages" ADD COLUMN     "duration_hours" INTEGER,
ADD COLUMN     "price_cent" INTEGER;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;

-- CreateTable
CREATE TABLE "catalog"."photographer_availability" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "photographer_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "half_day" VARCHAR(8) NOT NULL DEFAULT 'full',
    "status" VARCHAR(16) NOT NULL DEFAULT 'available',
    "note" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "photographer_availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."photographer_cases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "photographer_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "client_type" VARCHAR(16) NOT NULL,
    "client_name" VARCHAR(120),
    "client_visible" BOOLEAN NOT NULL DEFAULT true,
    "cover_media_id" UUID,
    "year" INTEGER,
    "description" VARCHAR(300),
    "sort" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photographer_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."style_tags" (
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(32) NOT NULL,
    "group" VARCHAR(16) NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "style_tags_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "photographer_availability_date_status_idx" ON "catalog"."photographer_availability"("date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "photographer_availability_photographer_id_date_key" ON "catalog"."photographer_availability"("photographer_id", "date");

-- CreateIndex
CREATE INDEX "photographer_cases_photographer_id_sort_idx" ON "catalog"."photographer_cases"("photographer_id", "sort");

-- CreateIndex
CREATE INDEX "style_tags_group_sort_idx" ON "catalog"."style_tags"("group", "sort");

-- AddForeignKey
ALTER TABLE "catalog"."photographer_availability" ADD CONSTRAINT "photographer_availability_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."photographer_cases" ADD CONSTRAINT "photographer_cases_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
