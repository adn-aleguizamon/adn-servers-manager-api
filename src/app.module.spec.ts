import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './app.module';
import { SsoAuthGuard } from './common/guards/sso-auth.guard';

describe('AppModule', () => {
  let module: TestingModule;

  beforeEach(async () => {
    process.env.ENCRYPTION_SECRET =
      'test-secret-key-for-encryption-minimum-32-chars';

    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(SsoAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
  });

  it('should be defined', () => {
    expect(module).toBeDefined();
  });
});
