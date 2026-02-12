-- CreateTable
CREATE TABLE "snapshot_configs" (
    "id" UUID NOT NULL,
    "netcup_server_id" INTEGER NOT NULL,
    "netcup_server_name" VARCHAR(255) NOT NULL,
    "schedule" VARCHAR(100) NOT NULL,
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'America/Caracas',
    "disk_name" VARCHAR(50) NOT NULL DEFAULT 'vda',
    "online_snapshot" BOOLEAN NOT NULL DEFAULT false,
    "shutdown_before" BOOLEAN NOT NULL DEFAULT true,
    "startup_after" BOOLEAN NOT NULL DEFAULT true,
    "retention_days" INTEGER NOT NULL DEFAULT 30,
    "max_snapshots" INTEGER NOT NULL DEFAULT 10,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "created_by" VARCHAR(255) NOT NULL,
    "updated_by" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "snapshot_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "snapshot_executions" (
    "id" UUID NOT NULL,
    "config_id" UUID NOT NULL,
    "netcup_server_id" INTEGER NOT NULL,
    "snapshot_name" VARCHAR(255),
    "netcup_task_uuid" VARCHAR(255),
    "status" VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "snapshot_size" BIGINT,
    "server_was_shutdown" BOOLEAN NOT NULL DEFAULT false,
    "server_was_started" BOOLEAN NOT NULL DEFAULT false,
    "snapshots_cleaned" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "triggered_by" VARCHAR(50) NOT NULL DEFAULT 'scheduler',

    CONSTRAINT "snapshot_executions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "snapshot_logs" (
    "id" UUID NOT NULL,
    "execution_id" UUID NOT NULL,
    "level" VARCHAR(20) NOT NULL DEFAULT 'info',
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "snapshot_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "user_email" VARCHAR(255),
    "user_id" VARCHAR(255),
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(100),
    "entity_id" VARCHAR(255),
    "changes" JSONB NOT NULL DEFAULT '{}',
    "ip_address" VARCHAR(45),
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "netcup_oauth_tokens" (
    "id" UUID NOT NULL,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "token_type" VARCHAR(50) NOT NULL DEFAULT 'Bearer',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "scope" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "netcup_oauth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "snapshot_configs_netcup_server_id_key" ON "snapshot_configs"("netcup_server_id");

-- CreateIndex
CREATE INDEX "idx_snapshot_configs_server" ON "snapshot_configs"("netcup_server_id");

-- CreateIndex
CREATE INDEX "idx_snapshot_configs_enabled" ON "snapshot_configs"("enabled");

-- CreateIndex
CREATE INDEX "idx_snapshot_configs_schedule" ON "snapshot_configs"("schedule");

-- CreateIndex
CREATE INDEX "idx_executions_config" ON "snapshot_executions"("config_id");

-- CreateIndex
CREATE INDEX "idx_executions_server" ON "snapshot_executions"("netcup_server_id");

-- CreateIndex
CREATE INDEX "idx_executions_status" ON "snapshot_executions"("status");

-- CreateIndex
CREATE INDEX "idx_executions_started" ON "snapshot_executions"("started_at" DESC);

-- CreateIndex
CREATE INDEX "idx_executions_config_started" ON "snapshot_executions"("config_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "idx_logs_execution" ON "snapshot_logs"("execution_id");

-- CreateIndex
CREATE INDEX "idx_logs_execution_time" ON "snapshot_logs"("execution_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_logs_level" ON "snapshot_logs"("level");

-- CreateIndex
CREATE INDEX "idx_audit_user" ON "audit_logs"("user_email", "created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_audit_action" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "idx_audit_entity" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idx_audit_created" ON "audit_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "idx_netcup_tokens_active" ON "netcup_oauth_tokens"("is_active");

-- AddForeignKey
ALTER TABLE "snapshot_executions" ADD CONSTRAINT "snapshot_executions_config_id_fkey" FOREIGN KEY ("config_id") REFERENCES "snapshot_configs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "snapshot_logs" ADD CONSTRAINT "snapshot_logs_execution_id_fkey" FOREIGN KEY ("execution_id") REFERENCES "snapshot_executions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
