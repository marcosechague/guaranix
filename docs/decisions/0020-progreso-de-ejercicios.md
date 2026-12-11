# 0020 — Progreso de ejercicios para gimnasios, calistenia y boxeo

Fecha: 2026-12-11 · Estado: aceptada

## Contexto

Los boxes de CrossFit tienen marcas que salen de los resultados del WOD. Un gimnasio sin WOD (decisión 0018) no tenía nada parecido: el alumno no podía ver cuánto alzó antes ni cómo avanza en calistenia. Las apps del rubro (Lever, Statik, CaliFlow, RepStack) miden de cinco formas: peso × repeticiones con 1RM estimado, repeticiones máximas, tiempo sostenido, tiempo de un test y niveles de progresión de una habilidad (front lever: recogido → straddle → completo).

## Decisiones

- **Módulo propio con su interruptor** (`boxes.progress_enabled`, migraciones `0033` y `0034`), separado de "WOD y marcas". Arranca prendido para `gym` y `combat_gym` (`progressEnabledByDefault`); los gimnasios que ya existían se prenden en la migración. Se cambia en Ajustes > Entrenamiento junto al del WOD, con la misma auditoría (`box.features_updated`).
- **Ejercicios por disciplina** (`progress_exercises`): nombre, tipo de clase (`program_id`, null = "General"), forma de medir (`progress_measure`: `load`, `reps`, `duration`, `time`, `level`) y, para `level`, la lista de niveles. La forma de medir no se cambia después (cambiaría el sentido del historial); los niveles se pueden renombrar o sumar, nunca sacar. Quitar un ejercicio lo archiva: el historial queda.
- **Cada intento es una fila** (`progress_entries`); la mejor marca se calcula, no se guarda. `progressScore` (packages/shared) lleva todas las medidas a un número donde más es mejor: Epley para el 1RM estimado (tope 12 reps), el tiempo de un test en negativo y el nivel antes que los segundos.
- **Lista sugerida** (`SUGGESTED_PROGRESS_EXERCISES`) por disciplina, asignada al tipo de clase cuyo nombre coincide (Calistenia, Musculación/Funcional, Boxeo/Kickboxing). Se carga al crear un gimnasio y con un botón en Ajustes.
- **Permisos**: el alumno carga y borra sus propias marcas; coaches, admin y dueño cargan para cualquier alumno y borran cualquiera; recepción solo ve. Lo cargado por el coach el alumno no lo puede borrar.
- **Pantallas**: la pestaña Progreso del alumno se muestra si está prendido el WOD o el progreso; con los dos, muestra "Tus ejercicios" y "Marcas del WOD". Cada ejercicio tiene su pantalla con mejor marca, última, 1RM estimado, gráfico e historial. En el panel, la ficha del alumno muestra su progreso y el coach carga desde ahí.
- La API no bloquea con el módulo apagado (como el WOD en 0018): solo se esconde.
- Las marcas no se guardan offline (igual que las del WOD, decisión 0010).
