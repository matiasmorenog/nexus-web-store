# Rail cutouts (perchero)

La sección Rail del home (app1) es un **Hangar WebGL** (Three.js / R3F): habitación + barra + prendas texturizadas con cutouts transparentes.

## Requisitos de imagen

| Requisito | Detalle |
|---|---|
| Formato | PNG o WebP con canal alpha |
| Contenido | Prenda + hanger (gancho visible arriba) |
| Fondo | Transparente (sin plate, sin estudio opaco) |
| Encuadre | Gancho alineable a la línea horizontal del rail |
| Front/Back | Opcional: segundo cutout para el toggle Back |
| Side | Si no hay asset side, se reusa front + yaw morph en Three.js |

Fotos de modelo / Unsplash **no** alcanzan: se ven como tarjeta de catálogo.

## Campos Prisma

- `Product.railImageUrl` — cutout frente
- `Product.railBackImageUrl` — cutout espalda (opcional)
- Fallback demo: `public/demo/rail/{slug}.webp` y `{slug}-back.webp` si el archivo existe

## Demo Goat

Assets seed en `public/demo/rail/`. `seedRailMeta` apunta `railImageUrl` / `railBackImageUrl` a esas rutas.

El rail **excluye** accesorios tipo cinturón (`cinturon-de-levantamiento`): solo prendas colgables.

## Motion (Hangar / Three.js)

- Gap denso (~0.36), laterales yaw casi de canto; spring `damp` a frente en select/hover.
- Camera pan + snap por índice; open: prenda adelante, resto opacity ~0.1.
- Panel HTML: kind, precio, talles, swatches, Front/Side/Back, add-to-cart Nexus.
- `prefers-reduced-motion`: poses estáticas.
