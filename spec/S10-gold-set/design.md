# S10 · Sprint 10 · Conjunto de oro etiquetado a mano — Diseño

## Scope (archivos que puede tocar)

- `src/gold/**`
- `config/taxonomy.gold.json`
- `package.json`
- `tests/**`

## Enfoque

- **data_model:** cubierta
- **external_contracts:** cubierta
- **edge_cases:** cubierta
- **ui_states:** cubierta

## Decisiones de la entrevista

- **data_model:** Entrada: `ajuste-1.jsonl` de S2 (572 correos, ya abierto). Salida local en `data/gold/<nombre>/` (ignorado por git, el corpus es CC BY-NC): `<nombre>.jsonl` con el mismo formato que un lote de S2 (`id`, `groupId`, `language`, `email`, `expectedDestinationId`), `taxonomy.json` reducida y `openings.json` con el lote, para que `eval:run --dataset data/gold/<nombre> --batch <nombre>` lo use **sin modificar S6**. Taxonomía reducida por intención, de 7 destinos en `config/taxonomy.gold.json` (ids de S2 reutilizados, con etiquetas descriptivas): `billing-and-payments`, `technical-support` (incidencias, caídas, errores, rendimiento, red; absorbe `it-support` y `service-outages-and-maintenance`), `product-support` (cómo usar o integrar, buenas prácticas; absorbe `customer-service`), `sales-and-pre-sales`, `returns-and-exchanges`, `human-resources`, `general-inquiry`. Etiquetas humanas en `docs/experimentos/gold-v1-labels.json` (solo `id`, etiqueta y nota opcional, sin texto de correos, versionado). Las propone el agente leyendo cada correo y las revisa el dev; el campo `reviewed` indica quién confirmó cada una. Muestra: exactamente 150 correos de `ajuste-1` (o todos los grupos distintos si hay menos), determinista: se ordena por id, se toma el primer correo de cada `groupId` y se eligen 150 a paso fijo. No se estratifica: las etiquetas nuevas no existen aún, y el recuento por clase sale después.
- **error_states:** `gold:build` rechaza, sin escribir nada: un id de etiqueta que no está en el lote, un destino que no está en la taxonomía reducida, correos duplicados, o un fichero de etiquetas vacío o ilegible. Un correo del lote sin etiqueta no entra (se informa cuántos quedan fuera). Si el directorio de salida ya existe con otra huella de etiquetas, se rechaza salvo `--force`. Un lote de origen no abierto o retirado de evaluación se rechaza como en S6.
- **edge_cases:** Correos con asunto o cuerpo vacío o ambiguo: se etiquetan `general-inquiry` o se descartan con nota, nunca se inventa. Clases con menos de 5 ejemplos en la muestra se indican en el resumen y el informe de S6 ya excluye sus F1. Varios correos del mismo `groupId`: solo entra uno. Reproducibilidad: dos ejecuciones con las mismas etiquetas producen ficheros idénticos byte a byte (orden por id).
- **auth_secrets:** Ninguno. Todo es local y sin red. Los datos derivados viven en `data/gold/` (ignorado por git). En git solo van el código, la taxonomía reducida y las etiquetas (ids y destinos, sin texto).
- **external_contracts:** Consume `loadTaxonomy` de S1 y el formato de lote y `openings.json` de S2; produce un directorio que S6 acepta tal cual. No modifica S1, S2, S3, S5, S6 ni S9. CLI nueva en `src/gold/`: `gold:sample -- --source <dir> --batch ajuste-1 --size 150 --out <dir>` (escribe `candidates.jsonl` local, con texto recortado, para etiquetar) y `gold:build -- --source <dir> --batch ajuste-1 --labels <fichero> --taxonomy <fichero> --name gold-v1`. Sin dependencias nuevas.
- **ui_states:** Solo CLI. `gold:sample` informa de cuántos correos y por qué clase de partida. `gold:build` imprime recuento por destino y por idioma, los descartados y el porcentaje que revisó una persona. Aviso fijo: las etiquetas las propuso un modelo y las revisó una persona, y el conjunto sale de ajuste, así que sirve para ajustar y comparar, no como prueba final.
- **rollback_compat:** Todo vive en `src/gold/`, dos scripts en `package.json`, `config/taxonomy.gold.json` y las etiquetas; revertir es `git revert`. Aditivo: S6 y S2 siguen igual. Como las etiquetas y la taxonomía se afinan sobre `ajuste-1`, **no se puede usar este conjunto como medida final**: para una cifra para la empresa hará falta un lote de validación etiquetado igual, abierto después de fijar prompt y umbral.
- **tests:** Tests deterministas sin red ni modelos con un lote JSONL pequeño en un directorio temporal: muestreo determinista y sin duplicar `groupId`; construcción correcta y reproducible; rechazo de id desconocido, destino fuera de taxonomía, etiquetas vacías, salida existente sin `--force`, lote retirado; el directorio resultante lo acepta `runEvaluation` de S6 con un proveedor falso; las etiquetas versionadas no contienen texto de correos. Humo manual: `eval:run` con Kev y Qwen sobre el conjunto de oro, registrado en `docs/DECISIONS.md`.

