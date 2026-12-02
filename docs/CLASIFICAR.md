# Clasificar un correo (S8)

CLI mínimo para clasificar uno o varios `.eml` con el mejor candidato medido en S10 (Kev, taxonomía reducida de 7 destinos y umbral 0,40). Es una demo: las cifras de acierto no están validadas con correos reales de la empresa.

## Requisitos

`ollama serve` en marcha y el modelo `kev:4b-q4_K_M` descargado (ver `docs/SYSTEMONE-MODEL.md`). La primera llamada tarda más porque carga el modelo en memoria (≈45 s en CPU); las siguientes, en torno a 5–10 s.

## Uso

```
corepack pnpm classify -- docs/ejemplos-eml/*.eml
corepack pnpm classify -- --eml correo.eml [--config config/classify.example.json] [--threshold 0.4] [--json true]
cat correo.eml | corepack pnpm classify -- --eml -
```

Por correo muestra el destino, la confianza, la latencia, el asunto (recortado a 80 caracteres) y el motivo del modelo; si la confianza queda por debajo del umbral, `ABSTENCIÓN`. **Nunca imprime el cuerpo.** Con `--json true` escribe un objeto JSON por línea.

Códigos de salida: `0` todo procesado (con o sin abstenciones), `1` uso incorrecto, `2` algún fichero o la inferencia falló (el resto se procesa igualmente).

## Configuración

`config/classify.example.json`:

```json
{ "provider": { "kind": "systemone", "config": { "model": "kev:4b-q4_K_M" } }, "taxonomy": "config/taxonomy.gold.json", "threshold": 0.4 }
```

- `provider.kind`: `local` (S5) o `systemone` (S9); más tipos se registran en el registro de S6.
- `taxonomy`: fichero de destinos. **Para usar la taxonomía de la empresa, cambia este fichero** (`{"destinations":[{"id","label"}]}`); no hace falta tocar código. Etiquetas descriptivas ayudan al modelo.
- `threshold`: confianza mínima. Kev tiene una confianza en escala baja: a 0,40 respondió el 80 % con un 96 % de acierto sobre los respondidos en `gold-v1`; subirlo reduce cobertura. `--threshold` lo sustituye por ejecución.

## Qué entiende de un `.eml`

Asunto (incluidas palabras codificadas RFC 2047 en `B` y `Q`) y cuerpo de texto: `7bit`/`8bit`/`quoted-printable`/`base64`, charsets `utf-8`, `iso-8859-1` y `us-ascii`, multipart anidado (primera parte `text/plain`; si solo hay HTML se quitan las etiquetas sin renderizar). Un charset desconocido cae a `utf-8` con aviso.

## Limitaciones

- **Solo texto**: adjuntos e imágenes se ignoran y se avisa de cuántos (imágenes serían S7, pospuesto).
- Firmas, citas e hilos se pasan tal cual, sin limpiar.
- La taxonomía y el umbral de ejemplo salen de un conjunto etiquetado por el agente sobre `ajuste-1` (ver `docs/DECISIONS.md`): sirven para la demo, no son una promesa de acierto. Antes de usarlo en producción hay que medir con correos y taxonomía reales (`eval:run`).
- `docs/ejemplos-eml/` contiene cuatro correos sintéticos para probar.
