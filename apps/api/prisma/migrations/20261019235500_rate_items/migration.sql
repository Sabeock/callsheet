-- AlterTable
ALTER TABLE "catalog"."photographers" ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "catalog"."service_packages" ADD COLUMN     "sort" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "catalog"."studios" ALTER COLUMN "categories" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "service_cities" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "invoice_types" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "partners" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;
