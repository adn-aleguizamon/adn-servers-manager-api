import { PrismaClient } from '@prisma/client';
import * as crypto from 'crypto';
import * as dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

const ENCRYPTION_SECRET = process.env.ENCRYPTION_SECRET;

if (!ENCRYPTION_SECRET) {
  console.error('❌ ENCRYPTION_SECRET must be defined in environment variables');
  process.exit(1);
}

const algorithm = 'aes-256-gcm';
const keyLength = 32;
const ivLength = 16;

function deriveKey(secret: string): Buffer {
  return crypto.pbkdf2Sync(
    secret,
    'adn-servers-manager-salt',
    100000,
    keyLength,
    'sha512',
  );
}

function encrypt(plaintext: string, key: Buffer): string {
  const iv = crypto.randomBytes(ivLength);
  const cipher = crypto.createCipheriv(algorithm, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const tag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${encrypted}:${tag.toString('hex')}`;
}

function isBase64(str: string): boolean {
  try {
    return Buffer.from(str, 'base64').toString('base64') === str;
  } catch {
    return false;
  }
}

function isAlreadyEncrypted(password: string): boolean {
  const parts = password.split(':');
  return parts.length === 3 && parts[0].length === 32 && parts[2].length === 32;
}

async function migratePasswords() {
  console.log('🔄 Starting password migration...\n');

  const encryptionKey = deriveKey(ENCRYPTION_SECRET);

  const servers = await prisma.databaseServer.findMany({
    where: {
      deletedAt: null,
    },
  });

  console.log(`📊 Found ${servers.length} database servers\n`);

  let migratedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  for (const server of servers) {
    try {
      if (isAlreadyEncrypted(server.password)) {
        console.log(`⏭️  Skipping ${server.name} - Already encrypted`);
        skippedCount++;
        continue;
      }

      let plainPassword = server.password;

      if (isBase64(server.password)) {
        plainPassword = Buffer.from(server.password, 'base64').toString('utf8');
        console.log(`🔓 Decoding base64 password for ${server.name}`);
      }

      const encryptedPassword = encrypt(plainPassword, encryptionKey);

      await prisma.databaseServer.update({
        where: { id: server.id },
        data: { password: encryptedPassword },
      });

      console.log(`✅ Migrated ${server.name} (${server.engine})`);
      migratedCount++;
    } catch (error) {
      console.error(`❌ Error migrating ${server.name}: ${error.message}`);
      errorCount++;
    }
  }

  console.log('\n📈 Migration Summary:');
  console.log(`   ✅ Migrated: ${migratedCount}`);
  console.log(`   ⏭️  Skipped: ${skippedCount}`);
  console.log(`   ❌ Errors: ${errorCount}`);
  console.log(`   📊 Total: ${servers.length}`);

  await prisma.$disconnect();
}

migratePasswords()
  .then(() => {
    console.log('\n✨ Migration completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Migration failed:', error);
    process.exit(1);
  });
