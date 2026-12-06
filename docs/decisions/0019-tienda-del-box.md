# 0019 — Tienda del box: venta en el mostrador

Fecha: 2026-12-06 · Estado: propuesta

## Contexto

Los boxes y gimnasios venden agua, suplementos y ropa en el mostrador, y hoy lo anotan aparte o "de memoria" en la cuota del alumno. Marcos quiere una versión simple, y poder venderla como parte de un plan más alto de GuaraniX (por ejemplo: básico = asistencia y alumnos; superior = lo anterior + tienda).

## Decisiones

- **Es una función por plan (`store`)**, como `ai_import` o `brodi` (ver `0009`): `platform_plan_features` dice qué planes la incluyen y `box_feature_overrides` permite prenderla o apagarla para un box. Se edita en el superadmin. El seed la prende en el plan fundador solo como ejemplo; en producción arranca apagada en todos los planes.
- **Funciones sin medidor.** `UNMETERED_FEATURES` (hoy solo `store`) lista las funciones que solo se prenden o apagan: no cuentan usos, `assertFeatureAvailable` ignora cualquier límite cargado y el superadmin no muestra el campo "Usos por mes". Sirve también para las próximas funciones de un plan escalonado.
- **Todo endpoint de la tienda revisa el plan** (`assertStoreEnabled`). Apagarla cierra la tienda en el próximo pedido, sin borrar productos ni ventas. `/box/current` devuelve `storeEnabled` y el panel muestra "Tienda" en el menú y la ruta `/tienda` solo con eso en `true` (`StoreRoute`).
- **Tablas** (migraciones `0030` y `0031`): `store_products` (nombre, precio, stock, a la venta), `store_sales` (quién vendió, a quién, cómo se pagó, total, estado) y `store_sale_items` (cada línea con el nombre y el precio congelados). Todas con `box_id`, RLS y claves compuestas. Los productos no se borran (se retiran) y las ventas no se borran ni se editan: solo se anulan, con quién y cuándo; las líneas no se tocan.
- **Fotos de producto** (migración `0032`, `store_products.photo_file_key`): van al mismo bucket privado de R2 que los comprobantes (ver `0010`), con clave `boxes/<box_id>/store-products/<product_id>/<uuid>.<ext>`. El panel achica la foto a 1200 px en JPEG antes de subirla (`shrinkImage` de `packages/ui`); la API decide el tipo por los primeros bytes (JPG, PNG o WebP, hasta 2 MB) y la sirve con la sesión (`GET /box/store/products/<id>/photo`), con `nosniff` y CSP `sandbox`. Al cambiarla o quitarla se borra el archivo anterior y queda en la auditoría. `photoVersion` (el UUID del archivo) cambia con cada foto, así el panel la guarda en caché sin pedirla de nuevo. Sirve para la tienda en línea de más adelante.
- **Stock.** Cada venta descuenta en la misma sentencia que verifica `stock >= cantidad`, y la base tiene `stock >= 0`, así dos mostradores no venden la última unidad dos veces. Si una línea no alcanza, la venta entera se rechaza (`store_out_of_stock`).
- **Cómo se paga** (`store_payment_method`):
  - `cash` y `bank_transfer`: se cobra en el momento. El alumno es opcional (puede comprar alguien de afuera). La transferencia guarda el número de operación.
  - `member_charge` ("A su cuota"): exige alumno y crea un cargo abierto en `charges` ("Tienda: 2 × Agua…"), que el alumno ve en "Mi cuota" y paga como cualquier cuota. Vence junto con su próximo cargo abierto; si no tiene, cuando termina su plan activo; si tampoco, hoy. Así no queda moroso al día siguiente por una botella de agua.
  - Las ventas en efectivo o transferencia **no** crean filas en `payments`: la tienda tiene sus propios totales del día por medio de pago (para cerrar caja) y no se mezclan con las cuotas en Cobros.
- **Anular** (solo dueño o admin): devuelve el stock y anula el cargo si era "a su cuota". Si el alumno ya pagó algo de ese cargo, no se anula (`charge_has_payments`): primero se resuelve el pago en Cobros.
- **Permisos:** dueño y admin cargan y editan productos; recepción también vende y ve el día; los coaches no ven la tienda. Todo cambio queda en la auditoría (`store_product.*`, `store_sale.*`).

## Pendiente

- Tienda online para el alumno (pedir desde la app y retirar), sin envíos.
- Reporte mensual de ventas y producto más vendido.
- Variantes (talles, sabores) y aviso de stock bajo.
