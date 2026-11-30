# Decisiones (ADR)

Formato por entrada: **fecha · título** — contexto, decisión y consecuencias.
El harness añade entradas cuando se aprueba un spec; el agente también debe añadir entradas cuando toma
una decisión de arquitectura relevante durante implementación.

## Pendientes de decisión

- (rellenar) Decisiones que aún no deben asumirse automáticamente.

<!-- Nuevas entradas debajo -->

**2026-11-30 · S4 (adaptador Jev) pospuesto** — No hay acceso/API key de TypeSafe. Se pospone S4 hasta obtenerla; S6 (evaluación) ya no depende de S4 y compara modelos locales, con un registro de proveedores extensible para añadir Jev después. Jev solo admite texto (las imágenes irían vía OCR/captioning, ver S7).

**2026-12-01 · Corpus descargados y propuesta de reparto para S2** — Los originales están en `data/raw/`, excluidos localmente de Git. La descarga ocupa unos 56 MiB.

- [Tickets de soporte de Tobi Bueck](https://huggingface.co/datasets/Tobi-Bueck/customer-support-tickets/tree/ddf1c81a5475992c4fa6752bf1e8b4e31f07bbeb), licencia CC BY-NC 4.0. Se descargaron las tres variantes (28.587, 13.178 y 20.000 filas). Usar inicialmente solo el CSV multilingüe de 28.587 filas para evitar solapamientos entre variantes. El modelo recibe `subject` y `body`. `queue` se usa como etiqueta esperada.
- [Enron anotado de UC Berkeley](https://bebop.berkeley.edu/enron_email.html), archivo con 1.702 ficheros de anotaciones. La página de descarga no especifica una licencia. Mantener el corpus local y usarlo inicialmente para comprobar casos reales. Antes de calcular métricas de enrutamiento, asignar destinos esperados a partir de las anotaciones temáticas y revisar los casos ambiguos.

Reparto propuesto por corpus tras eliminar duplicados y agrupar variantes del mismo mensaje o hilo:

| Parte | Proporción | Uso |
| --- | ---: | --- |
| Ajuste | 10 % | Abrir primero el 2 % del corpus. Liberar el resto de esta parte en tandas del 2 % conforme aparezcan problemas nuevos. |
| Validación | 10 % | Medir al cerrar cada ronda de cambios. Rotar cinco lotes del 2 % y retirar de validación cualquier lote cuyos casos se usen para ajustar. |
| Prueba final | 20 % | Comparar candidatos con el prompt, la taxonomía y los umbrales ya fijados. Si sus resultados motivan cambios, retirar el lote como prueba final. |
| Reserva | 60 % | Conservar seis lotes del 10 % para futuras rondas. Abrir como máximo uno por ronda que requiera evaluación nueva. |

Al fijar el reparto en S2, guardar identificadores de grupo y una semilla reproducible. Mantener un grupo completo en la misma parte y equilibrar por bandeja e idioma cuando el volumen lo permita. Los porcentajes son objetivos y los tamaños efectivos dependen de los grupos y de la cobertura de clases. Registrar qué lotes se han abierto y para qué se usaron.

<!-- harness:S1 -->
## 2026-11-30 · S1 aprobado

Contexto: se aprobó el spec `S1` (Sprint 1 · Scaffold y modelo de dominio).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.

<!-- harness:S2 -->
## 2026-11-30 · S2 aprobado

Contexto: se aprobó el spec `S2` (Sprint 2 · Dataset de correos (texto + imágenes)).

Decisiones registradas:

- **auth_secrets:** cubierta
- **rollback_compat:** cubierta
- **tests:** cubierta

Consecuencia: futuras features deben respetar este contrato salvo nuevo ADR.
