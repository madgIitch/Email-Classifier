# S3 · Sprint 3 · Núcleo del agente de decisión — Tareas

Checklist de implementación. El agente marca [x] al completar; los gates verifican.

- [ ] (T1) Un proveedor inyectado recibe las instrucciones generadas desde la taxonomía, el esquema de respuesta con los destinos permitidos y el asunto y cuerpo como datos separados de las instrucciones.  ↔ R1
- [ ] (T2) El núcleo valida en ejecución cada respuesta. Rechaza destinos ajenos a la taxonomía, confianza fuera de [0,1] o no finita, justificaciones vacías y combinaciones incompatibles de destino y abstención.  ↔ R2
- [ ] (T3) Por defecto, una confianza inferior a 0,70 deriva a revisión manual con destino nulo. Con 0,70 se acepta. Puede configurarse otro umbral finito en [0,1]. El correo en blanco se abstiene sin usar el proveedor.  ↔ R3
- [ ] (T4) Si la primera salida es inválida, hay un segundo intento. Dos salidas inválidas devuelven una abstención con confianza 0. Un error lanzado por el proveedor se propaga sin reintento.  ↔ R4
- [ ] (T5) Las pruebas con proveedor falso determinista cubren estas rutas sin red y pasan los cuatro gates del harness.  ↔ R5
- [ ] Tests que cubran los criterios de aceptación
