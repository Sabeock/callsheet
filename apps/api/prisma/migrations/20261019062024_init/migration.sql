-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "catalog";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "comm";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "deal";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "gov";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "iam";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "ops";

-- CreateTable
CREATE TABLE "iam"."users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "nickname" VARCHAR(64),
    "avatar_url" TEXT,
    "phone_enc" TEXT,
    "phone_hash" VARCHAR(64),
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iam"."user_identities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "provider" VARCHAR(16) NOT NULL,
    "external_id" VARCHAR(128) NOT NULL,
    "union_id" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "iam"."user_roles" (
    "user_id" UUID NOT NULL,
    "role" VARCHAR(16) NOT NULL,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role")
);

-- CreateTable
CREATE TABLE "catalog"."cities" (
    "code" VARCHAR(16) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "parent_code" VARCHAR(16),
    "is_hot" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "catalog"."categories" (
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "icon" VARCHAR(255),
    "sort" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',

    CONSTRAINT "categories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "catalog"."photographers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "display_name" VARCHAR(64) NOT NULL,
    "real_name_enc" TEXT,
    "city_code" VARCHAR(16) NOT NULL,
    "styles" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "experience_years" INTEGER,
    "bio" VARCHAR(1000),
    "equipment" VARCHAR(500),
    "accepting_orders" BOOLEAN NOT NULL DEFAULT true,
    "rating_avg" DECIMAL(2,1) NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "favorite_count" INTEGER NOT NULL DEFAULT 0,
    "invite_code_id" UUID,
    "audited_by" UUID,
    "audited_at" TIMESTAMPTZ(6),
    "reject_reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "photographers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."photographer_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "photographer_id" UUID NOT NULL,
    "action" VARCHAR(32) NOT NULL,
    "operator_id" UUID,
    "reason" VARCHAR(500),
    "snapshot" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photographer_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."portfolio_albums" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "photographer_id" UUID NOT NULL,
    "title" VARCHAR(64) NOT NULL,
    "cover_media_id" UUID,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "portfolio_albums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."media" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_user_id" UUID NOT NULL,
    "album_id" UUID,
    "type" VARCHAR(8) NOT NULL DEFAULT 'image',
    "storage_key" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "size_bytes" INTEGER,
    "mime" VARCHAR(64),
    "status" VARCHAR(16) NOT NULL DEFAULT 'uploading',
    "audit_result" JSONB,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."media_consents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "media_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "terms_version" VARCHAR(16) NOT NULL,
    "ip" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog"."service_packages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "photographer_id" UUID NOT NULL,
    "title" VARCHAR(64) NOT NULL,
    "category_code" VARCHAR(32) NOT NULL,
    "city_code" VARCHAR(16) NOT NULL,
    "price_min_cent" INTEGER NOT NULL,
    "price_max_cent" INTEGER NOT NULL,
    "duration_minutes" INTEGER,
    "deliverables" JSONB,
    "cover_media_id" UUID,
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ops"."invitation_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(32) NOT NULL,
    "inviter_user_id" UUID,
    "channel" VARCHAR(32),
    "max_uses" INTEGER NOT NULL DEFAULT 1,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6),
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "note" VARCHAR(200),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitation_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ops"."invitation_usages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code_id" UUID NOT NULL,
    "user_id" UUID,
    "photographer_id" UUID,
    "used_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitation_usages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ops"."admin_users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "username" VARCHAR(64) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "role" VARCHAR(16) NOT NULL DEFAULT 'operator',
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ops"."operation_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "operator_id" UUID NOT NULL,
    "operator_type" VARCHAR(16) NOT NULL,
    "action" VARCHAR(64) NOT NULL,
    "target_type" VARCHAR(32),
    "target_id" UUID,
    "before" JSONB,
    "after" JSONB,
    "ip" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ops"."feature_flags" (
    "key" VARCHAR(64) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "platforms" JSONB,
    "user_whitelist" JSONB,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "ops"."app_configs" (
    "key" VARCHAR(64) NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "app_configs_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "deal"."favorites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."inquiries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "customer_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'submitted',
    "category_code" VARCHAR(32) NOT NULL,
    "city_code" VARCHAR(16) NOT NULL,
    "preferred_date_from" DATE,
    "preferred_date_to" DATE,
    "budget_min_cent" INTEGER,
    "budget_max_cent" INTEGER,
    "description" VARCHAR(500) NOT NULL,
    "reference_media_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "contact_phone_enc" TEXT,
    "allow_contact" BOOLEAN NOT NULL DEFAULT false,
    "expire_at" TIMESTAMPTZ(6) NOT NULL,
    "responded_at" TIMESTAMPTZ(6),
    "converted_order_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."inquiry_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "inquiry_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "event_type" VARCHAR(32) NOT NULL,
    "payload" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inquiry_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."service_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "inquiry_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "package_id" UUID,
    "status" VARCHAR(16) NOT NULL DEFAULT 'confirmed',
    "service_date" DATE,
    "amount_cent" INTEGER,
    "currency" VARCHAR(8) NOT NULL DEFAULT 'CNY',
    "payment_status" VARCHAR(16) NOT NULL DEFAULT 'none',
    "completed_at" TIMESTAMPTZ(6),
    "completed_by" VARCHAR(16),
    "cancel_reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "service_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal"."reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "score_overall" INTEGER NOT NULL,
    "score_professional" INTEGER,
    "score_communication" INTEGER,
    "score_quality" INTEGER,
    "score_delivery" INTEGER,
    "content" VARCHAR(500),
    "media_ids" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "status" VARCHAR(16) NOT NULL DEFAULT 'visible',
    "reply_content" VARCHAR(500),
    "replied_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comm"."conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "type" VARCHAR(16) NOT NULL DEFAULT 'inquiry',
    "inquiry_id" UUID,
    "customer_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "last_message_at" TIMESTAMPTZ(6),
    "unread_customer" INTEGER NOT NULL DEFAULT 0,
    "unread_photographer" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comm"."messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "sender_user_id" UUID,
    "sender_role" VARCHAR(16) NOT NULL,
    "type" VARCHAR(16) NOT NULL DEFAULT 'text',
    "content" JSONB NOT NULL,
    "audit_status" VARCHAR(16) NOT NULL DEFAULT 'passed',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comm"."notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "type" VARCHAR(32) NOT NULL,
    "title" VARCHAR(64) NOT NULL,
    "body" VARCHAR(500),
    "payload" JSONB,
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gov"."reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reporter_user_id" UUID NOT NULL,
    "target_type" VARCHAR(16) NOT NULL,
    "target_id" UUID NOT NULL,
    "reason_code" VARCHAR(32) NOT NULL,
    "description" VARCHAR(500),
    "status" VARCHAR(16) NOT NULL DEFAULT 'pending',
    "handled_by" UUID,
    "handled_at" TIMESTAMPTZ(6),
    "result" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gov"."content_audit_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "platform" VARCHAR(16) NOT NULL,
    "target_type" VARCHAR(16) NOT NULL,
    "target_id" UUID NOT NULL,
    "scene" VARCHAR(32),
    "result" VARCHAR(16) NOT NULL,
    "raw_response" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_audit_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gov"."moderation_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "target_type" VARCHAR(16) NOT NULL,
    "target_id" UUID NOT NULL,
    "action" VARCHAR(16) NOT NULL,
    "operator_id" UUID,
    "reason" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_hash_key" ON "iam"."users"("phone_hash");

-- CreateIndex
CREATE INDEX "user_identities_user_id_idx" ON "iam"."user_identities"("user_id");

-- CreateIndex
CREATE INDEX "user_identities_union_id_idx" ON "iam"."user_identities"("union_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_identities_provider_external_id_key" ON "iam"."user_identities"("provider", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "photographers_user_id_key" ON "catalog"."photographers"("user_id");

-- CreateIndex
CREATE INDEX "photographers_status_city_code_idx" ON "catalog"."photographers"("status", "city_code");

-- CreateIndex
CREATE INDEX "photographers_status_rating_avg_idx" ON "catalog"."photographers"("status", "rating_avg" DESC);

-- CreateIndex
CREATE INDEX "photographers_display_name_idx" ON "catalog"."photographers"("display_name");

-- CreateIndex
CREATE INDEX "photographer_audit_logs_photographer_id_created_at_idx" ON "catalog"."photographer_audit_logs"("photographer_id", "created_at");

-- CreateIndex
CREATE INDEX "portfolio_albums_photographer_id_sort_idx" ON "catalog"."portfolio_albums"("photographer_id", "sort");

-- CreateIndex
CREATE INDEX "media_album_id_sort_idx" ON "catalog"."media"("album_id", "sort");

-- CreateIndex
CREATE INDEX "media_status_idx" ON "catalog"."media"("status");

-- CreateIndex
CREATE INDEX "media_consents_media_id_idx" ON "catalog"."media_consents"("media_id");

-- CreateIndex
CREATE INDEX "service_packages_photographer_id_status_idx" ON "catalog"."service_packages"("photographer_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_codes_code_key" ON "ops"."invitation_codes"("code");

-- CreateIndex
CREATE INDEX "invitation_codes_status_expires_at_idx" ON "ops"."invitation_codes"("status", "expires_at");

-- CreateIndex
CREATE INDEX "invitation_usages_code_id_idx" ON "ops"."invitation_usages"("code_id");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_username_key" ON "ops"."admin_users"("username");

-- CreateIndex
CREATE INDEX "operation_logs_operator_id_created_at_idx" ON "ops"."operation_logs"("operator_id", "created_at");

-- CreateIndex
CREATE INDEX "operation_logs_target_type_target_id_idx" ON "ops"."operation_logs"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "favorites_photographer_id_idx" ON "deal"."favorites"("photographer_id");

-- CreateIndex
CREATE UNIQUE INDEX "favorites_user_id_photographer_id_key" ON "deal"."favorites"("user_id", "photographer_id");

-- CreateIndex
CREATE INDEX "inquiries_photographer_id_status_created_at_idx" ON "deal"."inquiries"("photographer_id", "status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "inquiries_customer_id_created_at_idx" ON "deal"."inquiries"("customer_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "inquiries_status_expire_at_idx" ON "deal"."inquiries"("status", "expire_at");

-- CreateIndex
CREATE INDEX "inquiry_events_inquiry_id_created_at_idx" ON "deal"."inquiry_events"("inquiry_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "service_orders_inquiry_id_key" ON "deal"."service_orders"("inquiry_id");

-- CreateIndex
CREATE INDEX "service_orders_customer_id_status_idx" ON "deal"."service_orders"("customer_id", "status");

-- CreateIndex
CREATE INDEX "service_orders_photographer_id_status_idx" ON "deal"."service_orders"("photographer_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_order_id_key" ON "deal"."reviews"("order_id");

-- CreateIndex
CREATE INDEX "reviews_photographer_id_created_at_idx" ON "deal"."reviews"("photographer_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "conversations_inquiry_id_key" ON "comm"."conversations"("inquiry_id");

-- CreateIndex
CREATE INDEX "conversations_customer_id_last_message_at_idx" ON "comm"."conversations"("customer_id", "last_message_at" DESC);

-- CreateIndex
CREATE INDEX "conversations_photographer_id_last_message_at_idx" ON "comm"."conversations"("photographer_id", "last_message_at" DESC);

-- CreateIndex
CREATE INDEX "messages_conversation_id_created_at_idx" ON "comm"."messages"("conversation_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "comm"."notifications"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "reports_status_created_at_idx" ON "gov"."reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "content_audit_records_target_type_target_id_idx" ON "gov"."content_audit_records"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "moderation_actions_target_type_target_id_idx" ON "gov"."moderation_actions"("target_type", "target_id");

-- AddForeignKey
ALTER TABLE "iam"."user_identities" ADD CONSTRAINT "user_identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "iam"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "iam"."user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "iam"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."photographers" ADD CONSTRAINT "photographers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "iam"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."photographer_audit_logs" ADD CONSTRAINT "photographer_audit_logs_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."portfolio_albums" ADD CONSTRAINT "portfolio_albums_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."media" ADD CONSTRAINT "media_album_id_fkey" FOREIGN KEY ("album_id") REFERENCES "catalog"."portfolio_albums"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."media_consents" ADD CONSTRAINT "media_consents_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "catalog"."media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog"."service_packages" ADD CONSTRAINT "service_packages_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ops"."invitation_usages" ADD CONSTRAINT "invitation_usages_code_id_fkey" FOREIGN KEY ("code_id") REFERENCES "ops"."invitation_codes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."favorites" ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "iam"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."favorites" ADD CONSTRAINT "favorites_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."inquiries" ADD CONSTRAINT "inquiries_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "iam"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."inquiries" ADD CONSTRAINT "inquiries_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."inquiry_events" ADD CONSTRAINT "inquiry_events_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "deal"."inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."service_orders" ADD CONSTRAINT "service_orders_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "deal"."inquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."reviews" ADD CONSTRAINT "reviews_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "deal"."service_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal"."reviews" ADD CONSTRAINT "reviews_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "catalog"."photographers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comm"."conversations" ADD CONSTRAINT "conversations_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "deal"."inquiries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comm"."messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "comm"."conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comm"."notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "iam"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
