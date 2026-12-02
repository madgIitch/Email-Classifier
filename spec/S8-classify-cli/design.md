# S8 · Sprint 8 · CLI para clasificar un .eml (demo) — Diseño

## Scope (archivos que puede tocar)

- `src/classify/**`
- `config/classify.example.json`
- `package.json`
- `tests/**`

## Enfoque

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

## Decisiones de la entrevista

- **data_model:** Entrada: uno o más ficheros `.eml` (o `-` para stdin). Se extraen **solo asunto y cuerpo de texto** a un `Email` de S1; los adjuntos e imágenes se ignoran y se avisa de cuántos hubo (imágenes = S7, pospuesto). Parser propio sin dependencias nuevas en `src/classify/eml.ts`: desdoblado de cabeceras, asunto con palabras codificadas RFC 2047 (`=?utf-8?B?…?=` y `Q`), `Content-Transfer-Encoding` `7bit`/`8bit`/`quoted-printable`/`base64`, charsets `utf-8`, `iso-8859-1` y `us-ascii` vía `TextDecoder`, multipart (primera parte `text/plain`; si solo hay `text/html`, se quitan las etiquetas de forma sencilla). Configuración en `config/classify.example.json`: `{ provider: {kind, config}, taxonomy: "config/taxonomy.gold.json", threshold: 0.4 }`, con Kev (S9) por defecto, que fue el mejor en S10. Salida por correo: destino, confianza, abstención, justificación y latencia; texto legible por defecto y `--json` para máquina.
- **error_states:** Fichero ilegible o inexistente, `.eml` sin cuerpo ni asunto, charset desconocido (se cae a `utf-8` con aviso) o un MIME roto producen un error claro **por fichero** y no impiden procesar el resto. Servidor de inferencia caído o modelo ausente: mensaje accionable («arranca `ollama serve`» / «falta el modelo») y código de salida 2. Correo en blanco: abstención por S3, no error. Código de salida 0 si todos se procesaron (con o sin abstención), 1 por uso incorrecto, 2 si algún fichero o la inferencia falló.
- **edge_cases:** Cabeceras repetidas o plegadas, asunto vacío, cuerpo vacío con adjuntos, multipart anidado, `text/plain` ausente, líneas con `\r\n`, firmas y citas se pasan tal cual (no se limpian). El cuerpo se recorta a `maxBodyChars` por el adaptador. Varios ficheros se procesan en secuencia. Un `.eml` con varias partes `text/plain` usa la primera.
- **auth_secrets:** Ninguno por defecto: inferencia local. Si el proveedor usa `apiKeyEnv`, la clave sigue en el entorno y el adaptador no la filtra. El CLI **no registra ni imprime el cuerpo del correo**: solo asunto recortado a 80 caracteres, destino y métricas.
- **external_contracts:** Consume `createClassifier` (S3), `createSystemOneProvider`/`createLocalProvider` (S9/S5) mediante el registro de proveedores de S6 (`defaultRegistry`) y `loadTaxonomy` (S1). No modifica S1 a S3, S5, S6, S9 ni S10. CLI: `corepack pnpm classify -- --eml <fichero|-> [más ficheros] [--config config/classify.example.json] [--threshold 0.4] [--json true]`. Sin dependencias nuevas.
- **ui_states:** Solo terminal. Por correo: línea `fichero → destino (confianza 0.xx, N ms)` o `fichero → ABSTENCIÓN (motivo)`, y la justificación del modelo en una segunda línea. Al final, resumen con totales (clasificados, abstenciones, errores). Aviso de adjuntos ignorados. Con `--json`, un objeto por correo (una línea cada uno).
- **rollback_compat:** Todo vive en `src/classify/`, un script en `package.json`, `config/classify.example.json` y `docs/CLASIFICAR.md`; revertir es `git revert`. Aditivo. La sustitución de la taxonomía por la de la empresa y el ajuste con correos reales quedan **fuera** y se hacen cambiando `taxonomy` y `threshold` en la configuración, sin tocar código.
- **tests:** Tests deterministas sin red ni modelos: parser con `.eml` pequeños escritos en el test (texto plano, quoted-printable con acentos, base64, asunto RFC 2047 en `B` y `Q`, multipart con adjunto, solo HTML, `\r\n`, charset latin-1); CLI con proveedor falso (acierto, abstención, correo en blanco, fichero inexistente sin parar el resto, servidor caído → código 2, `--json` válido, el cuerpo no aparece en la salida). Humo manual con Kev real sobre 3 o 4 `.eml` de ejemplo, registrado en `docs/DECISIONS.md`.

