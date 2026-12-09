-- AlterTable
ALTER TABLE "catalog"."photographers" ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "catalog"."studios" ADD COLUMN     "show_bulk_discount" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "show_group_surcharge" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "show_rush_surcharge" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "categories" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "service_cities" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "invoice_types" SET DEFAULT '[]'::jsonb,
ALTER COLUMN "partners" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;
