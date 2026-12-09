-- AlterTable
ALTER TABLE "catalog"."photographers" ADD COLUMN     "level_rank" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "price_public" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;

-- backfill level rank
UPDATE "catalog"."photographers" SET "level_rank" = CASE "level" WHEN 'S' THEN 1 WHEN 'A' THEN 2 WHEN 'B' THEN 3 WHEN 'C' THEN 4 ELSE 9 END;

