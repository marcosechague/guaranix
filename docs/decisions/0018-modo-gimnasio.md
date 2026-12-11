# 0018 — Modo gimnasio: WOD opcional y textos según el rubro

Fecha: 2026-12-06 · Estado: aceptada

## Contexto

Gimnasios con calistenia, boxeo u otras clases quieren GuaraniX para reservas, cuotas y asistencia, pero no programan un WOD. Hasta ahora veían el WOD, el timer, la pizarra y los PRs, y todas las pantallas decían "box".

## Decisiones

- **Nuevo rubro `gym` ("Gimnasio")** en `BUSINESS_TYPES`, con su plantilla de alta: Funcional, Calistenia y Boxeo, y planes de una sola disciplina ("Solo boxeo, 2 veces por semana"). La migración `0028` suma el valor al enum.
- **WOD y marcas es un interruptor por box** (`boxes.workouts_enabled`), no algo fijo del rubro: un gimnasio con una clase de CrossFit lo puede prender. Al crear el box se elige según el rubro (`workoutsEnabledByDefault`: solo `functional_box` arranca prendido). Los boxes de pilates o artes marciales que ya existían y nunca publicaron un WOD quedan apagados (`0029`); los demás no cambian.
- El dueño o un admin lo cambia en Ajustes ("WOD y marcas", `PATCH /box/settings/features`), con auditoría `box.features_updated`. Apagarlo **no borra nada**: solo esconde. `/box/current` devuelve `businessType` y `workoutsEnabled`.
- **Qué se esconde** con el interruptor apagado: en el panel, WOD en el menú, el botón "Programar WOD" y la tarjeta del WOD de hoy; en la app del alumno, las pestañas WOD y Progreso, la tarjeta del WOD, el botón "Ver WOD" y el contador de PRs. Las rutas del WOD, timer, WOD guiado y progreso vuelven al inicio (`WorkoutsRoute`). La API de WOD no se bloquea: los datos son del box y no hay riesgo en leerlos.
- **Textos según el rubro.** Los textos que nombran al centro tienen una versión en `packages/shared/i18n/es-PY.gym.json` con las mismas claves. `t()` busca primero ahí cuando el vocabulario activo es `gym` (`setVocabulary`, que llama `useCurrentBox` al cargar el box). `functional_box` usa "box"; los demás rubros, "gimnasio". Un test exige que cada clave exista en `es-PY.json`, con los mismos `{placeholders}` y sin la palabra "box".
- **Planes por disciplina** ya existían en datos (`plan_programs`) y en las reservas; ahora el formulario del plan deja elegir las clases que incluye, y la tarjeta del plan dice "Solo Boxeo". El límite semanal cuenta solo las reservas de ese plan, así que un alumno puede tener "Solo boxeo 3×" y "Solo calistenia 2×" a la vez.

## Clases sin reserva (por tipo de clase)

- `programs.booking_required` (migración `0030`, por defecto `true`). El dueño o un admin lo cambia en Ajustes > "Tipos de clase"; queda auditado como `program.updated`.
- Un alumno no puede reservar una clase sin reserva (`walk_in_only`); en la app aparece como "Sin reserva · Vení directo". El staff sí puede anotar a alguien.
- En la entrada (tablet o QR de la pared) el alumno que llega sin reserva entra a esa clase aunque ya haya empezado, hasta que termina, con las mismas reglas: cuota al día, plan que cubra la clase y lugar libre. Para las clases con reserva no cambia nada: sin reserva solo entra a una que todavía no empezó.



- Las notificaciones (push, WhatsApp) usan el nombre del box, no la palabra, así que no cambian; si algún texto nuevo del servidor dice "box", hay que sumar su versión para gimnasios.
- Platform sigue diciendo "box" (es la pantalla del equipo de GuaraniX).
- Un texto nuevo del panel o la app que diga "box" tiene que sumar su versión en `es-PY.gym.json`.
