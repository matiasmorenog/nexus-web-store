# Rail cutouts (perchero)

La sección Rail del home (app1) espera **prendas sueltas** — PNG/WebP con alpha, colgadas de un gancho — no fotos de catálogo con fondo/rectángulo.

## Requisitos de imagen

| Requisito | Detalle |
|---|---|
| Formato | PNG o WebP con canal alpha |
| Contenido | Prenda + hanger (gancho visible arriba) |
| Fondo | Transparente (sin plate, sin estudio opaco) |
| Encuadre | Gancho alineable a la línea horizontal del rail |
| Front/Back | Opcional: segundo cutout para el toggle |

Fotos de modelo / Unsplash **no** alcanzan: se ven como tarjeta de catálogo.

## Campos Prisma

- `Product.railImageUrl` — cutout frente
- `Product.railBackImageUrl` — cutout espalda (opcional)
- Fallback demo: `public/demo/rail/{slug}.webp` y `{slug}-back.webp` si el archivo existe

## Demo Goat

Assets seed en `public/demo/rail/`. `seedRailMeta` apunta `railImageUrl` / `railBackImageUrl` a esas rutas.

El rail **excluye** accesorios tipo cinturón (`cinturon-de-levantamiento`): solo prendas colgables.

## Motion (storefront) — Hangar feel (CSS/Motion/Embla, no Three.js)

- Laterales densos: bases angostas + pack leve + `rotateY` idle ~86° (spring) + `rotateZ` pendulum vecinos.
- Centro / hover: spring a frente (`rotateY(0)`).
- Detail: rail atenuado (~0.1); panel con kind, precio, talles, swatches, Front/Side/Back.
- Side: reusa cutout front + `rotateY(78°)` (sin asset side dedicado).
- Swatches retinten cutout (`mix-blend-mode: color` + mask), nunca thumbs de catálogo.
- Rail solo cutouts transparentes (`includesHanger`).
- Teclado: Esc cierra; flechas next/prev también con detail abierto.

## Variedad demo (Goat)

Preferidos en rail: hoodies/buzos (`hoodie-oversize-post-wod`, `buzo-french-terry`, `buzo-crop-mujer`, `buzo-full-zip-tech`, `buzo-half-zip-performance`) + remera/top existentes. Cutouts en `public/demo/rail/{slug}.webp`.
