-- AlterTable
ALTER TABLE "snapshot_configs" ALTER COLUMN "disk_name" DROP NOT NULL,
                                ALTER COLUMN "disk_name" DROP DEFAULT;
