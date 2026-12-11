# 0019 — Molinetes y control de acceso por sede

Fecha: 2026-12-11 · Estado: propuesta

## Contexto

Un centro de calistenia y boxeo con sedes en Bolivia y Paraguay tiene molinetes ZKTeco (trípode con lector RFID) que no están conectados a nada: cualquiera entra y no queda registro de entradas ni salidas. Otros boxes tienen un molinete o una puerta con botón de apertura y nada más. GuaraniX ya decide quién puede entrar (check-in con QR, 0014; modos de asistencia, 0016; sedes, 0013); faltaba que esa decisión mueva el molinete.

## Decisiones

- **Una "puerta" por molinete, con dos formas de conectarse.** `access_doors` vive en el box y pertenece a una sede. `kind` es `zkteco` (por red) o `relay` (relé wifi). Lo común a las dos: abrir (`releaseDoor`), registrar cada pasada (`access_events`) y "dejar entrar sin clase".
- **ZKTeco por red (ADMS / "servidor en la nube").** El controlador se conecta solo a GuaraniX por internet (`/iclock/...`), sin abrir puertos en el local. Solo se carga en su menú la dirección de GuaraniX. El gateway pasa `/iclock/*` a la API tal cual, porque esas rutas están fijas en el firmware.
  - El equipo se identifica **solo por su número de serie**. La API busca la puerta por serie (único entre todos los boxes) y después trabaja dentro del box. Una serie desconocida no recibe nada y suma al límite por IP (`unknown-device:ip`) para que no se puedan probar series. El riesgo que queda: alguien que conoce la serie podría hacerse pasar por el equipo. Por eso el equipo solo recibe nombre corto (nombre + inicial), PIN y número de tarjeta, nunca datos de cobro ni documentos.
  - **El equipo decide solo y GuaraniX le mantiene la lista.** Cada pocos minutos (en el sondeo del equipo, sin cron) se compara quién debería pasar con lo que el equipo ya sabe (`access_door_members`) y se encolan solo las diferencias (`access_door_commands`). Pasa quien está activo, tiene la cuota al día (lo mismo que la entrada, 0014) y un plan vigente hoy, válido en esa sede y con clases disponibles (`allowedMembersAt`). Si deja de cumplir, se lo borra del equipo.
  - Firmware de control de acceso (`acc`): usuario con `Group=1`, autorización de la puerta y **fecha de fin = fin del plan**, así el equipo lo rechaza solo aunque se corte internet. Firmware de asistencia (`att`): no respeta fechas, así que bloquear es borrar al usuario. El dialecto se aprende del primer saludo del equipo.
  - Cada pasada que sube el equipo (`rtlog` o `ATTLOG`) se guarda una vez (clave de la línea), con sentido entrada/salida si el equipo lo informa. Si la persona tenía lugar reservado en una clase de esa sede abierta para check-in, queda como "asistió" (nunca reserva por su cuenta). Las tarjetas que nadie tiene se guardan para asignarlas desde la ficha del alumno.
  - "Abrir" desde GuaraniX es un comando urgente (`CONTROL DEVICE`) que el equipo toma en su próximo sondeo (unos 3 segundos).
- **Relé wifi.** Un relé (Shelly u otro) en la entrada de "botón de apertura" del molinete. Cuando la tablet de la entrada aprueba un QR, GuaraniX lo pulsa. Shelly se maneja por su nube (Cloud Control API v2, `toggle_after` cierra solo); cualquier otro relé o un puente propio, por webhook con token. La clave se guarda cifrada (AES-GCM con una clave derivada de `AUTH_SECRET`, atada al box y a la puerta) y la API nunca la devuelve. Si se rota `AUTH_SECRET`, hay que volver a cargar las claves de los relés.
- **La tablet de la entrada elige su molinete** (se recuerda en el aparato). Con molinete elegido, las clases se buscan solo en esa sede, un "sí" abre y cada respuesta queda como entrada o rechazo. Si el relé no responde, el check-in vale igual y la pantalla avisa que hay que abrir a mano.
- **"Dejar entrar sin clase"** (por puerta) para musculación o entrenamiento libre: si el único "no" es de la clase (no hay clase, llena, lista de espera, el plan no incluye esa disciplina) y el plan vale en la sede, entra igual (`outcome: "entered"`). Cuota vencida o plan vencido siguen frenando.
- **Credenciales del alumno** (`access_credentials`): un PIN por box (desde 1001, nunca cambia) y, opcional, el número de la tarjeta RFID. Solo recepción, dueño y administradores lo cambian; queda en la auditoría sin el número de tarjeta.
- **Accesos** (`/panel/accesos`): entradas, salidas, rechazados y "adentro ahora" (última pasada de hoy de cada alumno), por sede, con actualización automática. Las pasadas no se editan ni se borran.

## Rutas

- Panel: `GET/POST /box/access/doors`, `PATCH /box/access/doors/:id`, `POST /box/access/doors/:id/open` (staff), `POST /box/access/doors/:id/resync` (gestión), `GET /box/access/events?date=&locationId=` (recepción y gestión), `GET /box/access/unknown-cards`, `GET/PUT /box/access/members/:memberId`.
- Entrada: `POST /box/check-ins { pass, doorId? }` devuelve `{ result, door }`.
- Equipos: `GET|POST /iclock/{cdata,getrequest,devicecmd,registry,push,ping,querydata,rtdata}` (con o sin `.aspx`), sin sesión.

## Pendiente

- Probar con el equipo real del cliente: confirmar que su controlador tiene ADMS, el dialecto y los códigos de evento de su firmware. El formato salió de los documentos de ZKTeco y de instalaciones reales, pero cada firmware cambia detalles.
- Staff en el molinete (hoy entra con "Abrir" o con su QR de llegada en la tablet).
- Antirretorno y aforo por sede.
- Que la función sea parte del plan de GuaraniX (`access_control` en `platform_plan_features`).
