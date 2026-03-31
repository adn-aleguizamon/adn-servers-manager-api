-- AlterTable
ALTER TABLE "qa"."mariadb_containers" ADD COLUMN "mariadb_status" VARCHAR(50) NOT NULL DEFAULT 'unknown';
