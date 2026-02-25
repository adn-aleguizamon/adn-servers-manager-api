import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from '../types/authenticated-user.type';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<
      AuthenticatedUser['role'][]
    >(ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<{
      user: AuthenticatedUser;
    }>();

    if (!user) {
      return false;
    }

    return this.hasRequiredRole(user.role, requiredRoles);
  }

  private hasRequiredRole(
    userRole: AuthenticatedUser['role'],
    requiredRoles: AuthenticatedUser['role'][],
  ): boolean {
    // Definir jerarquía de roles (roles superiores incluyen roles inferiores)
    const roleHierarchy: Record<string, number> = {
      viewer: 1,
      operator: 2,
      admin: 3,
      superadmin: 4,
    };

    const userRoleLevel = roleHierarchy[userRole] || 0;

    return requiredRoles.some((requiredRole) => {
      const requiredRoleLevel = roleHierarchy[requiredRole] || 0;
      return userRoleLevel >= requiredRoleLevel;
    });
  }
}
