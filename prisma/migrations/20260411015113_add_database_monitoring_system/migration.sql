-- CreateTable
CREATE TABLE "database_servers" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "engine" VARCHAR(50) NOT NULL,
    "host" VARCHAR(255) NOT NULL,
    "port" INTEGER NOT NULL,
    "username" VARCHAR(255) NOT NULL,
    "password" TEXT NOT NULL,
    "ssl_enabled" BOOLEAN NOT NULL DEFAULT false,
    "ssl_cert" TEXT,
    "ssl_key" TEXT,
    "ssl_ca" TEXT,
    "container_id" UUID,
    "monitoring_enabled" BOOLEAN NOT NULL DEFAULT true,
    "backup_enabled" BOOLEAN NOT NULL DEFAULT true,
    "monitoring_method" VARCHAR(50) NOT NULL DEFAULT 'passive',
    "api_key" VARCHAR(255),
    "metadata" JSONB,
    "status" VARCHAR(50) NOT NULL DEFAULT 'active',
    "last_check_at" TIMESTAMPTZ(6),
    "last_check_status" VARCHAR(50),
    "created_by" VARCHAR(255),
    "updated_by" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "database_servers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "databases" (
    "id" UUID NOT NULL,
    "server_id" UUID NOT NULL,
    "database_name" VARCHAR(255) NOT NULL,
    "owner" VARCHAR(255),
    "description" TEXT,
    "charset" VARCHAR(50),
    "collation" VARCHAR(50),
    "size_bytes" BIGINT,
    "table_count" INTEGER,
    "monitoring_enabled" BOOLEAN NOT NULL DEFAULT true,
    "backup_enabled" BOOLEAN NOT NULL DEFAULT true,
    "backup_schedule" VARCHAR(50),
    "backup_retention_days" INTEGER DEFAULT 30,
    "priority" VARCHAR(50) NOT NULL DEFAULT 'normal',
    "tags" TEXT[],
    "metadata" JSONB,
    "status" VARCHAR(50) NOT NULL DEFAULT 'active',
    "health_status" VARCHAR(50),
    "last_backup_at" TIMESTAMPTZ(6),
    "last_health_check_at" TIMESTAMPTZ(6),
    "created_by" VARCHAR(255),
    "updated_by" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "databases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_cycles" (
    "id" UUID NOT NULL,
    "inventory_date" DATE NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "total_databases" INTEGER NOT NULL DEFAULT 0,
    "backups_expected" INTEGER NOT NULL DEFAULT 0,
    "backups_completed" INTEGER NOT NULL DEFAULT 0,
    "backups_failed" INTEGER NOT NULL DEFAULT 0,
    "backups_missing" INTEGER NOT NULL DEFAULT 0,
    "health_checks_expected" INTEGER NOT NULL DEFAULT 0,
    "health_checks_completed" INTEGER NOT NULL DEFAULT 0,
    "health_checks_failed" INTEGER NOT NULL DEFAULT 0,
    "health_checks_missing" INTEGER NOT NULL DEFAULT 0,
    "critical_issues_count" INTEGER NOT NULL DEFAULT 0,
    "warnings_count" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "triggered_by" VARCHAR(50) NOT NULL DEFAULT 'scheduler',
    "triggered_by_user" VARCHAR(255),
    "summary" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "inventory_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_details" (
    "id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "database_id" UUID NOT NULL,
    "backup_status" VARCHAR(50) NOT NULL,
    "backup_log_id" UUID,
    "backup_executed_at" TIMESTAMPTZ(6),
    "backup_size" BIGINT,
    "backup_error" TEXT,
    "health_status" VARCHAR(50) NOT NULL,
    "health_log_id" UUID,
    "health_executed_at" TIMESTAMPTZ(6),
    "health_issues_count" INTEGER,
    "health_issues" JSONB,
    "health_error" TEXT,
    "requires_attention" BOOLEAN NOT NULL DEFAULT false,
    "is_critical" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "inventory_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backup_logs" (
    "id" UUID NOT NULL,
    "database_id" UUID NOT NULL,
    "server_id" UUID NOT NULL,
    "backup_type" VARCHAR(50) NOT NULL,
    "status" VARCHAR(50) NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL,
    "completed_at" TIMESTAMPTZ(6),
    "duration" INTEGER,
    "backup_size" BIGINT,
    "backup_path" TEXT,
    "compression_ratio" DOUBLE PRECISION,
    "error_message" TEXT,
    "error_code" VARCHAR(50),
    "error_details" JSONB,
    "source" VARCHAR(50) NOT NULL,
    "container_id" UUID,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backup_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "health_logs" (
    "id" UUID NOT NULL,
    "database_id" UUID NOT NULL,
    "server_id" UUID NOT NULL,
    "status" VARCHAR(50) NOT NULL,
    "checked_at" TIMESTAMPTZ(6) NOT NULL,
    "duration" INTEGER,
    "tables_checked" INTEGER,
    "tables_ok" INTEGER,
    "tables_with_warnings" INTEGER,
    "tables_with_errors" INTEGER,
    "tables_repaired" INTEGER,
    "issues" JSONB,
    "connection_time" INTEGER,
    "query_time" INTEGER,
    "error_message" TEXT,
    "error_code" VARCHAR(50),
    "error_details" JSONB,
    "source" VARCHAR(50) NOT NULL,
    "container_id" UUID,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "health_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "database_servers_container_id_idx" ON "database_servers"("container_id");

-- CreateIndex
CREATE INDEX "database_servers_status_idx" ON "database_servers"("status");

-- CreateIndex
CREATE INDEX "database_servers_engine_idx" ON "database_servers"("engine");

-- CreateIndex
CREATE INDEX "database_servers_monitoring_enabled_idx" ON "database_servers"("monitoring_enabled");

-- CreateIndex
CREATE INDEX "database_servers_deleted_at_idx" ON "database_servers"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "databases_server_id_database_name_key" ON "databases"("server_id", "database_name");

-- CreateIndex
CREATE INDEX "databases_server_id_idx" ON "databases"("server_id");

-- CreateIndex
CREATE INDEX "databases_server_id_status_idx" ON "databases"("server_id", "status");

-- CreateIndex
CREATE INDEX "databases_monitoring_enabled_backup_enabled_idx" ON "databases"("monitoring_enabled", "backup_enabled");

-- CreateIndex
CREATE INDEX "databases_health_status_idx" ON "databases"("health_status");

-- CreateIndex
CREATE INDEX "databases_deleted_at_idx" ON "databases"("deleted_at");

-- CreateIndex
CREATE INDEX "databases_priority_idx" ON "databases"("priority");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_cycles_inventory_date_key" ON "inventory_cycles"("inventory_date");

-- CreateIndex
CREATE INDEX "inventory_cycles_inventory_date_idx" ON "inventory_cycles"("inventory_date" DESC);

-- CreateIndex
CREATE INDEX "inventory_cycles_status_idx" ON "inventory_cycles"("status");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_details_cycle_id_database_id_key" ON "inventory_details"("cycle_id", "database_id");

-- CreateIndex
CREATE INDEX "inventory_details_cycle_id_idx" ON "inventory_details"("cycle_id");

-- CreateIndex
CREATE INDEX "inventory_details_database_id_idx" ON "inventory_details"("database_id");

-- CreateIndex
CREATE INDEX "inventory_details_backup_status_idx" ON "inventory_details"("backup_status");

-- CreateIndex
CREATE INDEX "inventory_details_health_status_idx" ON "inventory_details"("health_status");

-- CreateIndex
CREATE INDEX "inventory_details_requires_attention_idx" ON "inventory_details"("requires_attention");

-- CreateIndex
CREATE INDEX "inventory_details_is_critical_idx" ON "inventory_details"("is_critical");

-- CreateIndex
CREATE INDEX "backup_logs_database_id_started_at_idx" ON "backup_logs"("database_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "backup_logs_server_id_started_at_idx" ON "backup_logs"("server_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "backup_logs_status_idx" ON "backup_logs"("status");

-- CreateIndex
CREATE INDEX "backup_logs_started_at_idx" ON "backup_logs"("started_at" DESC);

-- CreateIndex
CREATE INDEX "backup_logs_source_idx" ON "backup_logs"("source");

-- CreateIndex
CREATE INDEX "health_logs_database_id_checked_at_idx" ON "health_logs"("database_id", "checked_at" DESC);

-- CreateIndex
CREATE INDEX "health_logs_server_id_checked_at_idx" ON "health_logs"("server_id", "checked_at" DESC);

-- CreateIndex
CREATE INDEX "health_logs_status_idx" ON "health_logs"("status");

-- CreateIndex
CREATE INDEX "health_logs_checked_at_idx" ON "health_logs"("checked_at" DESC);

-- CreateIndex
CREATE INDEX "health_logs_source_idx" ON "health_logs"("source");

-- AddForeignKey
ALTER TABLE "databases" ADD CONSTRAINT "databases_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "database_servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_details" ADD CONSTRAINT "inventory_details_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "inventory_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_details" ADD CONSTRAINT "inventory_details_database_id_fkey" FOREIGN KEY ("database_id") REFERENCES "databases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backup_logs" ADD CONSTRAINT "backup_logs_database_id_fkey" FOREIGN KEY ("database_id") REFERENCES "databases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "health_logs" ADD CONSTRAINT "health_logs_database_id_fkey" FOREIGN KEY ("database_id") REFERENCES "databases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
