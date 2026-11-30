# S2 · Sprint 2 · Dataset de correos (texto + imágenes) — Requisitos

- name: `dataset` · priority: 1 · sdd: true
- aprobado por: pepe · 2026-11-30T23:29:38.204Z

## Contexto

Explorar y elegir datasets públicos con texto y, si existen, imágenes válidas (registrar licencia, tamaño y razones en docs/DECISIONS.md). Definir un formato normalizado de ejemplo etiquetado, un loader/script de descarga reproducible y un mapeo etiqueta→taxonomía. Fallback: generador de correos sintéticos etiquetados si ningún dataset encaja. Reservar un split de evaluación fijo.

## Requisitos funcionales

R1. Descargar o verificar ambos corpus contra revisión y SHA-256 documentados. Registrar licencia, tamaño y limitaciones. Mantener los originales y los datos derivados en data/, excluidos de Git.
R2. El CSV multilingüe normaliza a ejemplos Email y genera una taxonomía que el cargador de S1 acepta. Solo asunto y cuerpo forman la entrada del clasificador. Enron se conserva para inspección local, con etiquetas temáticas. La primera evaluación es de texto.
R3. Guardar un manifiesto reproducible con 5 lotes de ajuste del 2 %, 5 de validación del 2 %, 1 final del 20 % y 6 de reserva del 10 %. Los porcentajes son objetivos tras deduplicación. Cada grupo aparece en un solo lote y se publican recuentos reales por bandeja e idioma.
R4. La preparación inicial exporta solo el primer lote de ajuste. Cada apertura posterior se registra con lote, fecha y propósito. Si un lote de validación o final se usa para ajustes, queda marcado como retirado de esa función sin reescribir el manifiesto.
R5. Pasan los gates del harness y una preparación local completa dos veces genera el mismo manifiesto.

## Restricciones

- **error_states:** cubierta
- **auth_secrets:** cubierta
- **rollback_compat:** cubierta

