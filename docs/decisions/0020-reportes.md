# 0020 · Reportes con gráficos

**Fecha:** 2026-12-12

## Contexto

Los dueños quieren decidir con datos: qué disciplina gusta más, qué horarios se llenan y cuáles quedan flojos, a qué hora entra la gente y cómo vienen los cobros. Los datos ya estaban (clases, reservas, asistencia, pasadas por el molinete, cuotas y pagos); faltaba mostrarlos.

## Decisión

- Una pantalla **Reportes** en el panel (`/reportes`), solo para dueño y administrador (`MANAGER_ROLES`), como el Inicio con plata y Brodi.
- Tres reportes en la API, bajo `/box/reports/*`, que calculan en el servidor y devuelven cifras ya agregadas:
  - `classes`: por disciplina, por horario semanal (programa + día + hora) y una grilla día × hora con la ocupación. Ocupación = lugares tomados / cupo, tope 100% (una clase sin reserva puede pasarse del cupo).
  - `entries`: entradas por día y por hora. Si el centro tiene molinete, cuenta las pasadas (y las rechazadas); si no, los check-ins a clases.
  - `collections`: por mes, lo cobrado y, de las cuotas que vencían ese mes, cuánto se pagó y cuánto falta.
- Rango de hasta 92 días, igual que el dashboard.
- Las **conclusiones en palabras** ("Calistenia es lo que más gusta", "Sábado 09:00 de Boxeo queda flojo") salen de `reportInsights()` en `packages/shared`, con umbrales fijos (90% lleno, 40% flojo, mínimo 2 clases). Las usan la pantalla y Brodi, así dicen lo mismo.
- Gráficos propios en `packages/ui/src/charts` (columnas, grilla de calor, barras ordenadas, leyenda, tabla), sin librería externa: son pocos tipos, pesan poco y usan los tokens del tema (el acento del box en la serie principal, `warning` para lo que necesita atención). Cada gráfico tiene tooltip al pasar el mouse o con el teclado, y "Ver como tabla".
- Brodi recibe un resumen de los reportes de las últimas 4 semanas en su snapshot.
- `pnpm --filter @guaranix/db db:history --box <slug o nombre>` llena un box local con semanas de clases, asistencia, pasadas y cuotas, para demos y capturas. `db:seed` ya lo corre para el box demo (que ahora tiene un molinete).

## Pendiente

- Repartir los reportes por plan de GuaraniX (Básico: cobros; Profesional: clases, entradas, profesores, altas y bajas; Premium: sedes, Excel o PDF, resumen mensual). Va con un feature flag cuando estén los planes nuevos en la plataforma.
- Reportes de profesores, altas y bajas, tienda y comparación entre sedes.
