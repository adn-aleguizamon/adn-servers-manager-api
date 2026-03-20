-- CreateTable
CREATE TABLE "qa"."servers" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "type" VARCHAR(50) NOT NULL,
    "ip_address" VARCHAR(45) NOT NULL,
    "agent_port" INTEGER,
    "agent_api_key" VARCHAR(255),
    "ssh_port" INTEGER,
    "ssh_user" VARCHAR(100),
    "docker_data_path" VARCHAR(500),
    "template_path" VARCHAR(500),
    "metadata" JSONB,
    "status" VARCHAR(50) NOT NULL DEFAULT 'active',
    "last_ping_at" TIMESTAMPTZ(6),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_by" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "servers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa"."mariadb_config_templates" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "config_content" TEXT NOT NULL,
    "innodb_buffer_pool_size" VARCHAR(50) NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_by" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "mariadb_config_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa"."mariadb_containers" (
    "id" UUID NOT NULL,
    "server_id" UUID NOT NULL,
    "job_id" UUID,
    "template_id" UUID NOT NULL,
    "client_name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "port" INTEGER NOT NULL,
    "container_name" VARCHAR(255) NOT NULL,
    "volume_name" VARCHAR(255) NOT NULL,
    "network_name" VARCHAR(255) NOT NULL,
    "innodb_buffer_pool_size" VARCHAR(50) NOT NULL,
    "memory_limit" VARCHAR(50) NOT NULL,
    "mysql_root_password" VARCHAR(255) NOT NULL,
    "mysql_database" VARCHAR(255) NOT NULL DEFAULT 'sistemasadn',
    "mysql_user" VARCHAR(255) NOT NULL DEFAULT 'sistemas',
    "mysql_password" VARCHAR(255) NOT NULL DEFAULT 'adn',
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "mariadb_containers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa"."container_creation_jobs" (
    "id" UUID NOT NULL,
    "server_id" UUID NOT NULL,
    "total_containers" INTEGER NOT NULL DEFAULT 0,
    "created_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "skipped_count" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "notify_email" VARCHAR(255),
    "email_sent" BOOLEAN NOT NULL DEFAULT false,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_by" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "container_creation_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa"."container_creation_logs" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "container_id" UUID,
    "level" VARCHAR(20) NOT NULL DEFAULT 'info',
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "container_creation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "servers_type_status_enabled_idx" ON "qa"."servers"("type", "status", "enabled");

-- CreateIndex
CREATE INDEX "servers_ip_address_idx" ON "qa"."servers"("ip_address");

-- CreateIndex
CREATE INDEX "mariadb_config_templates_is_default_idx" ON "qa"."mariadb_config_templates"("is_default");

-- CreateIndex
CREATE UNIQUE INDEX "mariadb_containers_server_id_port_key" ON "qa"."mariadb_containers"("server_id", "port");

-- CreateIndex
CREATE UNIQUE INDEX "mariadb_containers_server_id_slug_key" ON "qa"."mariadb_containers"("server_id", "slug");

-- CreateIndex
CREATE INDEX "mariadb_containers_server_id_status_idx" ON "qa"."mariadb_containers"("server_id", "status");

-- CreateIndex
CREATE INDEX "mariadb_containers_job_id_idx" ON "qa"."mariadb_containers"("job_id");

-- CreateIndex
CREATE INDEX "container_creation_jobs_server_id_status_idx" ON "qa"."container_creation_jobs"("server_id", "status");

-- CreateIndex
CREATE INDEX "container_creation_jobs_created_at_idx" ON "qa"."container_creation_jobs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "container_creation_logs_job_id_created_at_idx" ON "qa"."container_creation_logs"("job_id", "created_at");

-- AddForeignKey
ALTER TABLE "qa"."mariadb_containers" ADD CONSTRAINT "mariadb_containers_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "qa"."servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa"."mariadb_containers" ADD CONSTRAINT "mariadb_containers_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "qa"."container_creation_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa"."mariadb_containers" ADD CONSTRAINT "mariadb_containers_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "qa"."mariadb_config_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa"."container_creation_jobs" ADD CONSTRAINT "container_creation_jobs_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "qa"."servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa"."container_creation_logs" ADD CONSTRAINT "container_creation_logs_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "qa"."container_creation_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
