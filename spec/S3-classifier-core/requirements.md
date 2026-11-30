# S3 · Sprint 3 · Núcleo del agente de decisión — Requisitos

- name: `classifier-core` · priority: 1 · sdd: true
- aprobado por: pepe · 2026-11-30T23:37:15.596Z

## Contexto

Interfaz Classifier independiente del proveedor: recibe Email + Taxonomy y devuelve Decision con salida estructurada validada por esquema. Construcción del prompt a partir de la taxonomía, umbral de confianza con abstención/bandeja de revisión manual, reintentos ante salida inválida. Probado con un proveedor falso (mock) determinista.

## Requisitos funcionales

R1. Un proveedor inyectado recibe las instrucciones generadas desde la taxonomía, el esquema de respuesta con los destinos permitidos y el asunto y cuerpo como datos separados de las instrucciones.
R2. El núcleo valida en ejecución cada respuesta. Rechaza destinos ajenos a la taxonomía, confianza fuera de [0,1] o no finita, justificaciones vacías y combinaciones incompatibles de destino y abstención.
R3. Por defecto, una confianza inferior a 0,70 deriva a revisión manual con destino nulo. Con 0,70 se acepta. Puede configurarse otro umbral finito en [0,1]. El correo en blanco se abstiene sin usar el proveedor.
R4. Si la primera salida es inválida, hay un segundo intento. Dos salidas inválidas devuelven una abstención con confianza 0. Un error lanzado por el proveedor se propaga sin reintento.
R5. Las pruebas con proveedor falso determinista cubren estas rutas sin red y pasan los cuatro gates del harness.

## Restricciones

- **error_states:** cubierta
- **auth_secrets:** cubierta
- **rollback_compat:** cubierta

