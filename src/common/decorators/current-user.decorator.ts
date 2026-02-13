import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { AuthUserDto } from '../../modules/auth/dto/auth-user.dto';

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUserDto | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const user = request['user'] as AuthUserDto;

    if (data) {
      return user?.[data];
    }

    return user;
  },
);
