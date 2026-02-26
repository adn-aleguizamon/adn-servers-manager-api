# Cambios Requeridos en el Backend - OAuth Device Flow

## Problema Actual

El método `completeDeviceFlow` en el backend hace **polling interno** esperando hasta 10 minutos (120 intentos × 5 segundos), lo cual bloquea la petición HTTP. Esto no es el patrón correcto para OAuth Device Flow.

## Solución Requerida

El backend debe hacer **UNA sola verificación** y responder inmediatamente. El polling debe hacerse en el **frontend**.

---

## Archivo a Modificar

**Ruta:** `/home/aleguizamon/ADN/adn-servers-manager/adn-servers-manager-api/src/modules/netcup/netcup-auth.service.ts`

**Método:** `completeDeviceFlow` (líneas 118-201)

---

## Cambio Necesario

### ANTES (Incorrecto - Polling interno):

```typescript
async completeDeviceFlow(
  deviceCode: string,
  createdBy: string,
): Promise<void> {
  try {
    this.logger.log('Iniciando polling para completar Device Flow');

    const pollInterval = 5000;
    const maxAttempts = 120;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const params = new URLSearchParams();
        params.append('grant_type', 'urn:ietf:params:oauth:grant-type:device_code');
        params.append('device_code', deviceCode);
        params.append('client_id', this.CLIENT_ID);

        const response = await this.httpService.axiosRef.post<
          TokenResponse | TokenErrorResponse
        >(this.oauthTokenUrl, params.toString(), {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        });

        if ('access_token' in response.data) {
          await this.saveTokens(response.data, createdBy);
          this.logger.log('Device Flow completado exitosamente');
          return;
        }
      } catch (error) {
        const axiosError = error as {
          response?: { data?: TokenErrorResponse };
        };
        const errorData = axiosError?.response?.data;

        if (errorData?.error === 'authorization_pending') {
          this.logger.debug(
            `Intento ${attempt}/${maxAttempts}: Usuario aún no ha autorizado`,
          );
          await new Promise((resolve) => setTimeout(resolve, pollInterval));
          continue;
        }

        if (errorData?.error === 'slow_down') {
          this.logger.warn('Rate limit alcanzado, aumentando intervalo');
          await new Promise((resolve) =>
            setTimeout(resolve, pollInterval + 5000),
          );
          continue;
        }

        if (errorData?.error === 'expired_token') {
          throw new BadRequestException(
            'El código de dispositivo ha expirado. Por favor, inicie el flujo nuevamente.',
          );
        }

        if (errorData?.error === 'access_denied') {
          throw new BadRequestException(
            'El usuario rechazó la autorización.',
          );
        }

        throw error;
      }
    }

    throw new BadRequestException(
      'Timeout esperando autorización del usuario. Por favor, intente nuevamente.',
    );
  } catch (error) {
    if (
      error instanceof BadRequestException ||
      error instanceof ServiceUnavailableException
    ) {
      throw error;
    }
    this.logger.error('Error al completar Device Flow', error);
    throw new ServiceUnavailableException(
      'Error al completar el flujo de autenticación con Netcup',
    );
  }
}
```

### DESPUÉS (Correcto - Verificación única):

```typescript
async completeDeviceFlow(
  deviceCode: string,
  createdBy: string,
): Promise<{ status: string; message?: string }> {
  try {
    this.logger.log('Verificando estado de autorización Device Flow');

    const params = new URLSearchParams();
    params.append('grant_type', 'urn:ietf:params:oauth:grant-type:device_code');
    params.append('device_code', deviceCode);
    params.append('client_id', this.CLIENT_ID);

    const response = await this.httpService.axiosRef.post<
      TokenResponse | TokenErrorResponse
    >(this.oauthTokenUrl, params.toString(), {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    // Si tiene access_token, la autorización fue exitosa
    if ('access_token' in response.data) {
      await this.saveTokens(response.data, createdBy);
      this.logger.log('Device Flow completado exitosamente');
      return { 
        status: 'success',
        message: 'Autenticación completada exitosamente'
      };
    }

    // No debería llegar aquí, pero por si acaso
    return { 
      status: 'pending',
      message: 'Autorización pendiente'
    };

  } catch (error) {
    const axiosError = error as {
      response?: { data?: TokenErrorResponse };
    };
    const errorData = axiosError?.response?.data;

    // Usuario aún no ha autorizado - esto es normal durante el polling
    if (errorData?.error === 'authorization_pending') {
      this.logger.debug('Usuario aún no ha autorizado');
      return { 
        status: 'pending',
        message: 'Esperando autorización del usuario'
      };
    }

    // Rate limit - el frontend debe esperar más tiempo
    if (errorData?.error === 'slow_down') {
      this.logger.warn('Rate limit alcanzado');
      return { 
        status: 'slow_down',
        message: 'Demasiadas peticiones, espera un momento'
      };
    }

    // Código expirado
    if (errorData?.error === 'expired_token') {
      this.logger.warn('Código de dispositivo expirado');
      throw new BadRequestException(
        'El código de dispositivo ha expirado. Por favor, inicie el flujo nuevamente.',
      );
    }

    // Usuario rechazó la autorización
    if (errorData?.error === 'access_denied') {
      this.logger.warn('Usuario rechazó la autorización');
      throw new BadRequestException(
        'El usuario rechazó la autorización.',
      );
    }

    // Cualquier otro error
    this.logger.error('Error al verificar Device Flow', error);
    throw new ServiceUnavailableException(
      'Error al verificar el estado de autenticación con Netcup',
    );
  }
}
```

---

## Cambios en el Controller

**Archivo:** `/home/aleguizamon/ADN/adn-servers-manager/adn-servers-manager-api/src/modules/netcup/netcup-auth.controller.ts`

**Método:** `completeDeviceFlow` (líneas 85-105)

### ANTES:

```typescript
async completeDeviceFlow(
  @Body() dto: DeviceFlowCompleteDto,
  @CurrentUser() user: AuthenticatedUser,
  @Req() req: Request,
): Promise<{ message: string }> {
  try {
    await this.netcupAuthService.completeDeviceFlow(
      dto.deviceCode,
      user.email,
    );

    await this.auditLogService.logNetcupAuthConnected(user.email, req.ip);

    return { message: 'Autenticación con Netcup completada exitosamente' };
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : 'Error desconocido';
    await this.auditLogService.logNetcupAuthFailed(user.email, errorMessage);
    throw err;
  }
}
```

### DESPUÉS:

```typescript
async completeDeviceFlow(
  @Body() dto: DeviceFlowCompleteDto,
  @CurrentUser() user: AuthenticatedUser,
  @Req() req: Request,
): Promise<{ status: string; message?: string }> {
  try {
    const result = await this.netcupAuthService.completeDeviceFlow(
      dto.deviceCode,
      user.email,
    );

    // Solo registrar en audit log si fue exitoso
    if (result.status === 'success') {
      await this.auditLogService.logNetcupAuthConnected(user.email, req.ip);
    }

    return result;
  } catch (err: unknown) {
    const errorMessage =
      err instanceof Error ? err.message : 'Error desconocido';
    await this.auditLogService.logNetcupAuthFailed(user.email, errorMessage);
    throw err;
  }
}
```

---

## Actualizar DTO de Respuesta

**Archivo:** Crear o actualizar el DTO de respuesta

```typescript
// En el archivo de DTOs correspondiente
export class DeviceFlowCompleteResponseDto {
  @ApiProperty({
    description: 'Estado de la verificación',
    enum: ['success', 'pending', 'slow_down'],
  })
  status: 'success' | 'pending' | 'slow_down';

  @ApiProperty({
    description: 'Mensaje descriptivo',
    required: false,
  })
  message?: string;
}
```

---

## Actualizar Documentación Swagger

En el controller, actualizar las respuestas del endpoint:

```typescript
@ApiResponse({
  status: 200,
  description: 'Estado de la autorización verificado',
  type: DeviceFlowCompleteResponseDto,
})
@ApiResponse({
  status: 400,
  description: 'Código de dispositivo inválido o expirado',
})
@ApiResponse({
  status: 503,
  description: 'Error al verificar el estado de autenticación',
})
```

---

## Resumen de Cambios

1. ✅ Eliminar el loop de polling interno (líneas 128-184)
2. ✅ Hacer UNA sola petición a Netcup OAuth
3. ✅ Responder inmediatamente con el estado actual
4. ✅ Devolver `{ status: 'pending' }` si el usuario no ha autorizado
5. ✅ Devolver `{ status: 'success' }` si el usuario autorizó
6. ✅ Lanzar excepción si el código expiró o fue rechazado
7. ✅ Actualizar el tipo de retorno del método
8. ✅ Actualizar el controller para manejar la nueva respuesta

---

## Beneficios

- ✅ Peticiones HTTP no bloqueadas
- ✅ Escalable y eficiente
- ✅ Sigue el patrón estándar de OAuth Device Flow
- ✅ El frontend controla el polling
- ✅ Mejor experiencia de usuario
