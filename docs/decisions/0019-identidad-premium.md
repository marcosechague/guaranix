# 0019 — Identidad premium: logo vectorial, tipografía y efectos

Fecha: 2026-12-11 · Estado: aceptada

## Contexto

El dueño de GuaraniX sentía la interfaz "demasiado sencilla" y el logo de acero cromado, "viejo". Quería algo premium y llamativo, sin dejar de ser profesional, en las tres apps.

## Decisiones

- **Logo nuevo, vectorial.** "GUARANI" en Archivo a su ancho máximo (800, `font-stretch: 125%`) más una X de dos trazos: uno lima con degradé arriba de otro del color del texto. Se dibuja con texto y SVG (`GuaranixLogo`), así se ve nítido en cualquier tamaño y en los dos modos sin la pastilla oscura que necesitaba el cromado. En modo claro el lima de la X es más profundo para que no se pierda sobre blanco. El ícono de la app es la X sobre la baldosa oscura. La X vive en `docs/brand/guaranix-x.svg`; los PNG se dibujan con `scripts/brand/render-brand-originals.mjs` y los íconos se generan como antes.
- **Tipografía.** Archivo expandida (112 %) para títulos y números: forma atlética, más de marca que Space Grotesk. Geist para el texto: más fina y moderna que Inter. El `₲` sale de Inter con `unicode-range` porque Geist no lo tiene y el de Archivo se lee como una G.
- **Color.** Mismo lima de marca; el modo oscuro baja a un negro más profundo (`#0A0B0D`) con superficies más separadas, y el claro pasa a fondo papel con tarjetas blancas con sombra. Los pares de contraste siguen probados en `colors.test.ts`.
- **Efectos**, todos en `theme.css` con clases `gx-*` y armados sobre `--gx-color-accent`, así un box con otro acento los hereda: brillo del acento detrás de la pantalla, tarjetas con reflejo y sombra, botón principal iluminado, barras esmeriladas y menú activo con tinte lima.
- **Animación.** Las tarjetas entran subiendo 8 px (250 ms) una tras otra, con un retraso máximo de 150 ms: toda la entrada queda debajo de 400 ms y solo usa `transform` y `opacity`. `prefers-reduced-motion` la apaga como al resto.

## Pendiente

- Las pantallas de referencia de `docs/design/` siguen con la tipografía anterior.
- El slogan ("Gestión para boxes y entrenamiento") lo está cambiando el trabajo del modo gimnasio; este cambio solo toca su estilo.
