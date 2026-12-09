-- AlterTable
ALTER TABLE "catalog"."photographers" ADD COLUMN     "douyin_followers" INTEGER,
ADD COLUMN     "douyin_homepage_url" TEXT,
ADD COLUMN     "douyin_nickname" VARCHAR(64),
ADD COLUMN     "douyin_sec_uid" VARCHAR(96),
ADD COLUMN     "douyin_unique_id" VARCHAR(64),
ADD COLUMN     "douyin_verified_at" TIMESTAMPTZ(6),
ALTER COLUMN "styles" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."inquiries" ALTER COLUMN "reference_media_ids" SET DEFAULT '[]'::jsonb;

-- AlterTable
ALTER TABLE "deal"."reviews" ALTER COLUMN "media_ids" SET DEFAULT '[]'::jsonb;

-- CreateIndex
CREATE UNIQUE INDEX "photographers_douyin_sec_uid_key" ON "catalog"."photographers"("douyin_sec_uid");
