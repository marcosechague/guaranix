# Molinetes: cómo conectarlos

GuaraniX abre los molinetes de cada sede para quien tiene la cuota al día y registra cada entrada y salida. Hay dos formas de conectarlos; se pueden mezclar en un mismo box. Decisión técnica: `docs/decisions/0019-molinetes-y-control-de-acceso.md`.

|                      | ZKTeco por red                                                                          | Relé wifi                                                      |
| -------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Para                 | Molinetes ZKTeco con controlador que tenga "servidor en la nube" (ADMS / PUSH)          | Cualquier molinete o puerta con entrada de "botón de apertura" |
| Cómo entra el alumno | Pasa su tarjeta RFID (o huella/rostro, si el equipo tiene)                              | Muestra su QR en la tablet de la entrada                       |
| Sin internet         | El equipo sigue dejando pasar a los que ya tenía y frena a los que se les vence el plan | No abre (se abre a mano)                                       |
| Salidas              | Si tiene lector de salida, quedan registradas                                           | Solo se registran entradas                                     |
| Costo                | El equipo ya está                                                                       | Un relé Shelly (unos USD 15 a 25) y un electricista            |

## ZKTeco por red

1. En GuaraniX: **Ajustes → Molinetes y puertas → Agregar molinete**, "ZKTeco por red". Cargá el nombre, la sede y el **número de serie** del controlador (está en la etiqueta o en el menú del equipo, "Información del sistema").
2. En el menú del controlador: **Comunicación → Servidor en la nube / ADMS**.
   - Activá **Nombre de dominio** y poné la dirección de GuaraniX (la misma del panel, sin `https://` ni `/panel`). La tarjeta de Ajustes la muestra.
   - Puerto **443** con **HTTPS** si el equipo tiene la opción; si no, **80**.
   - Proxy apagado.
3. En unos segundos la tarjeta del molinete pasa a **Conectado**. GuaraniX aprende solo si el equipo es de control de acceso o de asistencia.
4. Cargá la tarjeta de cada alumno en su ficha (**Alumnos → ficha → Molinete**): escribí el número o pasá la tarjeta por el molinete y elegila de "Tarjetas recién pasadas". El equipo la recibe en su próxima conexión (hasta 5 minutos para la lista completa; un cambio de tarjeta va enseguida).
5. Probá: un alumno con cuota al día pasa; uno con cuota vencida no. Todo queda en **Accesos**.

Antes de conectar un equipo que ya tiene usuarios cargados a mano, hacé una copia (Menú → USB → Descargar usuarios). GuaraniX solo toca los PIN desde 1001 en adelante.

Si algo no anda:

- **Esperando la primera conexión**: revisá la dirección, el puerto y que el equipo tenga internet (y la hora bien puesta). Algunos equipos solo hablan HTTP en el puerto 80: probá desde una compu `curl -i http://<dirección>/iclock/ping`; tiene que responder `OK` y no una redirección.
- **Cambios rechazados**: el firmware no aceptó algún comando. Corregí lo que corresponda en el equipo y tocá **Enviar todo de nuevo** (ícono de flechas).
- **Tarjeta no registrada** en Accesos: esa tarjeta no está asignada a nadie, o el alumno no tiene la cuota al día o un plan válido en esa sede.

## Relé wifi (Shelly)

1. Un electricista conecta la salida del relé (contacto seco, NO/COM) a la entrada de **botón de apertura** del molinete, la misma donde iría un pulsador "abrir". El relé se alimenta aparte.
2. En la app de Shelly: agregá el relé al wifi de la sede y anotá su **ID de dispositivo** (Configuración → Información del dispositivo). En **Configuración de usuario → Clave de autorización** copiá la **clave** y la **dirección del servidor** (por ejemplo `https://shelly-103-eu.shelly.cloud`).
3. En GuaraniX: **Ajustes → Molinetes y puertas → Agregar molinete**, "Relé wifi", Shelly, y cargá servidor, ID, canal (0 si tiene uno solo) y clave. La clave no se vuelve a mostrar.
4. En la tablet de la entrada (**Entrada**), elegí el molinete en "Molinete de esta entrada". Desde ahí cada QR válido lo abre, y el botón **Abrir** sirve para dejar pasar a alguien a mano.

Otro relé o un puente propio: elegí "Otro (webhook)". GuaraniX manda `POST` a esa dirección con `Authorization: Bearer <clave>` y `{"action":"open","channel":0,"seconds":3}`, y espera una respuesta 2xx en menos de 6 segundos.

## Dejar entrar sin clase

Para musculación o entrenamiento libre, activá **Dejar entrar sin clase** en el molinete: con la cuota al día y un plan vigente en esa sede, la tablet deja entrar aunque no haya una clase por empezar. Con ZKTeco por tarjeta esto ya pasa siempre, porque el equipo decide por el plan y la cuota.
