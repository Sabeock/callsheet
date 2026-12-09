-- AlterTable
ALTER TABLE "catalog"."photographers" ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "catalog"."service_packages" ADD COLUMN     "project_type" VARCHAR(16);

-- AlterTable
ALTER TABLE "catalog"."studios" ADD COLUMN     "bulk_discount_rate" DECIMAL(3,2),
ADD COLUMN     "bulk_min_pieces" INTEGER,
ADD COLUMN     "group_min_persons" INTEGER,
ADD COLUMN     "group_surcharge_rate" DECIMAL(3,2),
ADD COLUMN     "rush_surcharge_rate" DECIMAL(3,2),
ALTER COLUMN "categories" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "service_cities" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "invoice_types" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "partners" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;
