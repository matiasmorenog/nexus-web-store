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
