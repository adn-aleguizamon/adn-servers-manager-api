---
description: Workflow completo para desarrollar y finalizar un issue de GitHub de forma autónoma
auto_execution_mode: 3
---

# Workflow: Resolver Issue Completo

Este workflow desarrolla un issue de GitHub de principio a fin sin intervención manual. Es genérico y se adapta a cualquier tipo de proyecto: API, frontend, full-stack, mobile, etc.

## Uso

```
/resolver-issue [OWNER/REPO] [NUMERO_ISSUE]
```

Ejemplos:
- `/resolver-issue adn-software/adn-sso-api 10`
- `/resolver-issue facebook/react 12345`
- `/resolver-issue vercel/next.js 789`

---

## FASE 1: Análisis del Issue y Contexto del Proyecto

1. **Conectar al repositorio de GitHub**:
   - Usa el MCP de GitHub para conectarte al repositorio especificado: `[OWNER/REPO]`
   - Ejemplo: Si el parámetro es `adn-software/adn-sso-api`, conéctate a `https://github.com/adn-software/adn-sso-api`

2. **Leer y analizar el issue #[NUMERO_ISSUE]**:
   - Lee el issue completo incluyendo descripción, comentarios y etiquetas
   - Identifica el tipo de issue: feature, bug, refactor, docs, etc.

3. **Analizar el contexto del proyecto**:
   - Revisa @docs para entender la arquitectura y convenciones del proyecto
   - Identifica el tipo de proyecto examinando `package.json`, `requirements.txt`, `pom.xml`, etc.
   - Detecta el stack tecnológico: Node.js, Python, Java, React, Vue, Angular, etc.
   - Identifica el gestor de paquetes: npm, yarn, pnpm, pip, maven, gradle, etc.

4. **Definir el alcance de la implementación**:
   - Qué se debe implementar (componentes, servicios, endpoints, vistas, etc.)
   - Criterios de aceptación del issue
   - Tests requeridos según el tipo de proyecto
   - Dependencias o configuraciones necesarias

---

## FASE 2: Preparación del Entorno GitFlow

// turbo
5. Asegúrate de estar en la rama `develop` y que esté actualizada:
```bash
git checkout develop
git pull origin develop
```

// turbo
6. Crea la rama feature correspondiente al issue:
```bash
git checkout -b feature/issue-[NUMERO_ISSUE]-[slug-descriptivo]
```

---

## FASE 3: Desarrollo del Issue

7. **Implementa TODO lo que pide el issue** siguiendo las mejores prácticas del stack:

   **Para proyectos Backend/API**:
   - Implementa endpoints, controladores, servicios, repositorios
   - Agrega validaciones y manejo de errores
   - Implementa DTOs, modelos y mappers según corresponda
   - Configura middleware, guards o interceptores si es necesario

   **Para proyectos Frontend**:
   - Implementa componentes, páginas, layouts
   - Agrega estilos siguiendo el sistema de diseño del proyecto
   - Implementa hooks, composables o servicios según el framework
   - Configura rutas, navegación y estado global si es necesario
   - Asegura responsive design y accesibilidad

   **Para proyectos Full-stack**:
   - Implementa tanto backend como frontend según el alcance
   - Asegura la integración correcta entre ambas capas
   - Implementa la comunicación API (REST, GraphQL, tRPC, etc.)

   **Principios generales**:
   - No omitas ningún requisito del issue
   - No simplifiques la implementación
   - Sigue los patrones y convenciones existentes en el código
   - Usa la documentación en @docs como guía
   - Mantén consistencia con el estilo del proyecto

---

## FASE 4: Verificación de Calidad Pre-Tests

8. **Detener procesos en ejecución** (si aplica):

// turbo
```bash
# Para proyectos Node.js (API o frontend)
lsof -ti:3000 | xargs kill -9 2>/dev/null || true
lsof -ti:5173 | xargs kill -9 2>/dev/null || true
lsof -ti:8080 | xargs kill -9 2>/dev/null || true
```

9. **Ejecutar el servidor de desarrollo** (si aplica):

// turbo
```bash
# Detecta automáticamente el comando según package.json o proyecto
npm run dev 2>/dev/null || npm start 2>/dev/null || yarn dev 2>/dev/null || pnpm dev 2>/dev/null || echo "Servidor no configurado"
```

10. **Ejecutar linter y corregir errores**:

// turbo
```bash
# Detecta el linter del proyecto
npm run lint 2>/dev/null || yarn lint 2>/dev/null || pnpm lint 2>/dev/null || npx eslint . 2>/dev/null || echo "Linter no configurado"
```

11. **Ejecutar build y corregir errores**:

// turbo
```bash
# Detecta el comando de build
npm run build 2>/dev/null || yarn build 2>/dev/null || pnpm build 2>/dev/null || mvn package 2>/dev/null || gradle build 2>/dev/null || echo "Build no configurado"
```

---

## FASE 5: Ejecución de Tests (OBLIGATORIO)

12. **SIEMPRE ejecuta la suite de tests completa**, sin excepciones:

// turbo
```bash
# Tests unitarios
npm run test 2>/dev/null || yarn test 2>/dev/null || pnpm test 2>/dev/null || pytest 2>/dev/null || mvn test 2>/dev/null || echo "Tests unitarios no configurados"
```

// turbo
13. **Tests de integración y E2E** (si están configurados):
```bash
# Tests E2E
npm run test:e2e 2>/dev/null || yarn test:e2e 2>/dev/null || pnpm test:e2e 2>/dev/null || npx playwright test 2>/dev/null || npx cypress run 2>/dev/null || echo "Tests E2E no configurados"
```

// turbo
14. **Tests de componentes** (para proyectos frontend):
```bash
# Tests de componentes
npm run test:unit 2>/dev/null || npm run test:component 2>/dev/null || echo "Tests de componentes no configurados"
```

15. **Checklist de Tests** (completa TODOS antes de continuar):
   - [ ] ¿Ejecuté tests unitarios? Resultado: ____
   - [ ] ¿Ejecuté tests de integración? Resultado: ____
   - [ ] ¿Ejecuté tests E2E? Resultado: ____
   - [ ] Si algún test falló, ¿es por mi código o por el entorno?

16. **Qué hacer según el resultado de los tests**:
   - **Tests pasan**: Continúa al siguiente paso
   - **Tests fallan por tu código**: Corrige el código y vuelve a ejecutar
   - **Tests fallan por entorno** (DB no disponible, servicios externos, credenciales, etc.):
     - Documenta el error exacto
     - Indica qué tests fallaron y por qué
     - Continúa, pero incluye esta información en el reporte final

17. **IMPORTANTE - Política de errores**:
    - NO ignores errores de lint, build o tests
    - NO simplifiques el código solo para que pasen las verificaciones
    - Corrige los errores manteniendo la funcionalidad completa
    - Vuelve a ejecutar las verificaciones hasta que todo pase
    - Si un error es del entorno (no de tu código), documéntalo claramente

---

## FASE 6: Commit y Push

// turbo
18. Agrega todos los cambios:
```bash
git add .
```

// turbo
19. Haz commit siguiendo Conventional Commits:
```bash
git commit -m "[type](scope): descripción del issue #[NUMERO_ISSUE]"
```

**Tipos de commit según el issue**:
- `feat`: Nueva funcionalidad
- `fix`: Corrección de bug
- `refactor`: Refactorización de código
- `style`: Cambios de estilos/UI
- `docs`: Documentación
- `test`: Agregar o modificar tests
- `perf`: Mejoras de performance
- `chore`: Tareas de mantenimiento

// turbo
20. Push de la rama feature:
```bash
git push origin feature/issue-[NUMERO_ISSUE]-[slug-descriptivo]
```

---

## FASE 7: Merge a Develop (sin PR)

// turbo
21. Cambia a develop:
```bash
git checkout develop
```

// turbo
22. Haz merge de la feature:
```bash
git merge feature/issue-[NUMERO_ISSUE]-[slug-descriptivo]
```

// turbo
23. Push de develop:
```bash
git push origin develop
```

---

## FASE 8: Limpieza de Ramas

// turbo
24. Elimina la rama feature en remoto:
```bash
git push origin --delete feature/issue-[NUMERO_ISSUE]-[slug-descriptivo]
```

// turbo
25. Elimina la rama feature en local:
```bash
git branch -d feature/issue-[NUMERO_ISSUE]-[slug-descriptivo]
```

---

## FASE 9: Cierre del Issue en GitHub

26. **Agrega un comentario al issue #[NUMERO_ISSUE]** usando el MCP de GitHub con:
    - **Resumen de lo implementado**: Descripción clara de los cambios
    - **Archivos principales modificados/creados**: Lista de archivos relevantes
    - **Tipo de proyecto**: Backend/Frontend/Full-stack/Mobile/Otro
    - **Stack tecnológico usado**: Framework, librerías, herramientas
    - **Cómo probar los cambios**: Instrucciones paso a paso
    - **Estado de tests**: Pasaron / Fallaron por entorno / No configurados
    - **Comandos para verificar**:
      - Comando para instalar dependencias (si se agregaron)
      - Comando para ejecutar en desarrollo
      - Comando para ejecutar tests

27. **Cierra el issue #[NUMERO_ISSUE]** en GitHub

---

## FASE 10: Reporte Final

28. **Muestra en el chat un resumen ejecutivo**:

```
✅ Issue completado: #[NUMERO_ISSUE]

📋 Tipo de proyecto: [Backend/Frontend/Full-stack/Mobile]
🛠️ Stack tecnológico: [Node.js/React/Vue/Python/Java/etc.]

📝 Descripción de lo implementado:
[Resumen claro de los cambios]

📁 Archivos modificados/creados:
- [Lista de archivos principales]

🔗 Estado del repositorio:
- Rama develop actualizada
- Rama feature eliminada
- Issue cerrado en GitHub
```

29. **Checklist de Verificación Final**:

| Verificación | Estado | Notas |
|--------------|--------|-------|
| Linter | ✅/❌ | |
| Build | ✅/❌ | |
| Tests unitarios | ✅/❌/⚠️ | |
| Tests integración | ✅/❌/⚠️ | |
| Tests E2E | ✅/❌/⚠️ | |
| Servidor dev ejecutado | ✅/❌/N/A | |
| Funcionalidad verificada | ✅/❌ | |

**Leyenda**: 
- ✅ = Pasó correctamente
- ❌ = Falló (fue corregido)
- ⚠️ = Falló por entorno (documentado)
- N/A = No aplica para este tipo de proyecto

---

## Notas Importantes

### Principios Generales
- **Idioma**: Responde siempre en español
- **Calidad**: No hagas atajos ni simplificaciones. Implementa TODO lo que pide el issue
- **GitFlow**: Sigue estrictamente la metodología (feature → develop, sin tocar main)
- **Tests**: SIEMPRE ejecuta los tests aunque esperes que fallen por entorno
- **Errores**: Si algo falla, corrígelo antes de continuar. No avances con errores pendientes
- **Documentación**: Si algo no se puede completar (tests por entorno, etc.), documéntalo explícitamente

### Adaptabilidad por Tipo de Proyecto
- **Backend/API**: Enfócate en endpoints, servicios, validaciones, tests de integración
- **Frontend**: Enfócate en componentes, UI/UX, responsive, accesibilidad, tests de componentes
- **Full-stack**: Asegura integración completa entre frontend y backend
- **Mobile**: Considera plataformas (iOS/Android), navegación, permisos, tests en dispositivos

### Gestores de Paquetes
El workflow detecta automáticamente:
- **Node.js**: npm, yarn, pnpm
- **Python**: pip, poetry, pipenv
- **Java**: maven, gradle
- **PHP**: composer
- **Ruby**: bundler
- **Rust**: cargo
- **Go**: go modules

### Frameworks Soportados
- **Frontend**: React, Vue, Angular, Svelte, Next.js, Nuxt, Astro, etc.
- **Backend**: Express, NestJS, Fastify, Django, Flask, Spring Boot, Laravel, etc.
- **Mobile**: React Native, Flutter, Ionic, etc.
- **Testing**: Jest, Vitest, Playwright, Cypress, Pytest, JUnit, etc.