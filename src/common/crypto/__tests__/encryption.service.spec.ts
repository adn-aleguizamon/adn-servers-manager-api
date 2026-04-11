import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EncryptionService } from '../encryption.service';

describe('EncryptionService', () => {
  let service: EncryptionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EncryptionService,
        {
          provide: ConfigService,
          useValue: {
            get: jest
              .fn()
              .mockReturnValue(
                'test-secret-key-for-encryption-minimum-32-chars',
              ),
          },
        },
      ],
    }).compile();

    service = module.get<EncryptionService>(EncryptionService);
  });

  describe('encrypt and decrypt', () => {
    it('should encrypt and decrypt a password correctly', () => {
      const password = 'MySecurePassword123!';

      const encrypted = service.encrypt(password);
      expect(encrypted).toBeDefined();
      expect(encrypted).not.toBe(password);
      expect(encrypted.split(':')).toHaveLength(3);

      const decrypted = service.decrypt(encrypted);
      expect(decrypted).toBe(password);
    });

    it('should produce different encrypted values for same input', () => {
      const password = 'SamePassword';

      const encrypted1 = service.encrypt(password);
      const encrypted2 = service.encrypt(password);

      expect(encrypted1).not.toBe(encrypted2);
      expect(service.decrypt(encrypted1)).toBe(password);
      expect(service.decrypt(encrypted2)).toBe(password);
    });

    it('should handle special characters', () => {
      const password = 'P@ssw0rd!#$%^&*()_+{}[]|:;<>?,./~`';

      const encrypted = service.encrypt(password);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(password);
    });

    it('should handle unicode characters', () => {
      const password = 'Contraseña123!中文密码🔒';

      const encrypted = service.encrypt(password);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(password);
    });

    it('should throw error on invalid encrypted data', () => {
      expect(() => service.decrypt('invalid-data')).toThrow(
        'Invalid encrypted data format',
      );
      expect(() => service.decrypt('abc:def')).toThrow(
        'Invalid encrypted data format',
      );
    });

    it('should throw error on tampered data', () => {
      const password = 'SecurePassword';
      const encrypted = service.encrypt(password);

      const parts = encrypted.split(':');
      parts[1] = parts[1].slice(0, -2) + 'ff';
      const tampered = parts.join(':');

      expect(() => service.decrypt(tampered)).toThrow('Decryption failed');
    });
  });

  describe('hash and compareHash', () => {
    it('should hash a string', () => {
      const text = 'test-string';
      const hash = service.hash(text);

      expect(hash).toBeDefined();
      expect(hash).toHaveLength(64);
    });

    it('should produce same hash for same input', () => {
      const text = 'consistent-string';

      const hash1 = service.hash(text);
      const hash2 = service.hash(text);

      expect(hash1).toBe(hash2);
    });

    it('should compare hash correctly', () => {
      const text = 'my-text';
      const hash = service.hash(text);

      expect(service.compareHash(text, hash)).toBe(true);
      expect(service.compareHash('wrong-text', hash)).toBe(false);
    });
  });
});
