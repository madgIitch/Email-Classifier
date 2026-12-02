# S8 · Sprint 8 · CLI para clasificar un .eml (demo) — Requisitos

- name: `classify-cli` · priority: 3 · sdd: true
- aprobado por: pepe · 2026-12-02T01:46:23.611Z

## Contexto

Recorte de S8 sin datos reales: CLI mínimo que lee uno o más ficheros .eml (solo texto: asunto y cuerpo), los clasifica con el mejor candidato medido en S10 (Kev con taxonomía reducida y umbral 0,40) y muestra destino, confianza, abstención y latencia, con documentación de uso. La sustitución de taxonomía y el ajuste con correos reales de la empresa quedan fuera hasta recibir esos datos. Ya no depende de S7 (imágenes).

## Requisitos funcionales

R1. `classify` lee uno o más `.eml` (o stdin con `-`) y extrae asunto y cuerpo de texto con el parser propio: asunto RFC 2047 (`B` y `Q`), `quoted-printable`, `base64`, charsets `utf-8`/`iso-8859-1`/`us-ascii`, multipart (primera parte `text/plain`; solo HTML sin etiquetas) y `\r\n`. Los adjuntos se ignoran y se avisa cuántos.
R2. Clasifica con el proveedor, la taxonomía y el umbral de la configuración (Kev, taxonomía reducida de S10 y 0,40 por defecto; `--threshold` lo sustituye) mediante el clasificador de S3 y el registro de S6, y muestra por correo destino, confianza, abstención, justificación y latencia; `--json` da una línea JSON por correo.
R3. Un fichero ilegible, vacío o inexistente produce un error por fichero sin detener el resto; con el servidor caído o el modelo ausente el mensaje es accionable. Códigos de salida: 0 todo procesado, 1 uso incorrecto, 2 algún fichero o la inferencia falló.
R4. La salida no incluye el cuerpo del correo; el asunto se recorta a 80 caracteres.
R5. `docs/CLASIFICAR.md` documenta el uso, la configuración, cómo cambiar taxonomía y umbral y las limitaciones (solo texto, cifras de S10 sin validar con datos reales). `docs/DECISIONS.md` recoge el humo con Kev sobre `.eml` de ejemplo.
R6. No se modifican S1 a S3, S5, S6, S9 ni S10, y `typecheck`, `lint` y `test` pasan sin red ni modelos.

## Restricciones

- **error_states:** cubierta
- **auth_secrets:** cubierta
- **rollback_compat:** cubierta

