# Arquitectura

> El agente lo lee antes de implementar. Mantén aquí el contexto que no cabe en una feature concreta.

## Visión general

Producto/proyecto:

Usuarios principales:

Objetivo no negociable:

## Componentes

- (rellenar) Componente:
  - Responsabilidad:
  - Entradas/salidas:
  - Dueño/riesgo:

## Flujo de datos

1. (rellenar)

## Integraciones externas

- (rellenar) Servicio/API:
  - Contrato:
  - Credenciales/config:
  - Entorno local/CI:

## Restricciones conocidas

- (rellenar) Rendimiento, seguridad, compatibilidad, despliegue, coste, etc.

## Decisiones abiertas

- (rellenar) Preguntas que bloquean diseño futuro.

<!-- Los specs aprobados se anexan debajo con marcadores harness:<id>. -->

<!-- harness:S1 -->
## S1 · Sprint 1 · Scaffold y modelo de dominio

Proyecto TypeScript con pnpm y gates reales (typecheck, lint, test) en .harness/gates.config.json. Tipos de dominio: Email (asunto, cuerpo, adjuntos/imágenes), Taxonomy (bandejas/departamentos cargados desde un fichero de configuración, no hardcodeados) y Decision (destino, confianza, justificación, abstención). Rellenar docs/ARCHITECTURE.md y docs/CONVENTIONS.md.

### Scope aprobado

  - `package.json`
  - `pnpm-lock.yaml`
  - `tsconfig.json`
  - `eslint.config.mjs`
  - `src/**`
  - `config/**`
  - `tests/**`

### Contexto técnico

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

