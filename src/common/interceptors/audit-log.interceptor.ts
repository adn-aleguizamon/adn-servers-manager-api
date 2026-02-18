import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';
import { AuditLogService } from '../../modules/audit-log/audit-log.service';
import {
  AUDIT_ACTION_KEY,
  AuditActionOptions,
} from '../decorators/audit-action.decorator';
import { AuthenticatedUser } from '../types/authenticated-user.type';

interface RequestWithUser extends Request {
  user?: AuthenticatedUser;
}

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditLogInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly auditLogService: AuditLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const auditOptions = this.reflector.get<AuditActionOptions>(
      AUDIT_ACTION_KEY,
      context.getHandler(),
    );

    if (!auditOptions) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    return next.handle().pipe(
      tap((responseData: unknown) => {
        void (async () => {
          try {
            const { ipAddress, userAgent } =
              this.auditLogService.extractRequestContext(request);

            await this.auditLogService.create({
              userEmail: user?.email,
              userId: user?.id,
              action: auditOptions.action,
              entityType: auditOptions.entityType,
              entityId: this.extractEntityId(request, responseData),
              changes: this.extractChanges(request),
              ipAddress,
              userAgent,
            });
          } catch (error) {
            this.logger.error(
              `Error creating audit log: ${error instanceof Error ? error.message : 'Unknown error'}`,
            );
          }
        })();
      }),
    );
  }

  private extractEntityId(
    request: RequestWithUser,
    responseData: unknown,
  ): string | undefined {
    const params = request.params as Record<string, string> | undefined;
    const response = responseData as { id?: string } | undefined;
    return params?.id || response?.id;
  }

  private extractChanges(request: RequestWithUser): Record<string, unknown> {
    return (request.body as Record<string, unknown>) || {};
  }
}
