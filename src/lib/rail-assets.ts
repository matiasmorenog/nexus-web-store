import { existsSync } from "node:fs";
import path from "node:path";

/** Demo cutouts live under public/demo/rail/{slug}.webp (+ optional -back). */
export const RAIL_DEMO_ASSET_DIR = "/demo/rail";

export function railDemoFrontPath(slug: string) {
  return `${RAIL_DEMO_ASSET_DIR}/${slug}.webp`;
}

export function railDemoBackPath(slug: string) {
  return `${RAIL_DEMO_ASSET_DIR}/${slug}-back.webp`;
}

export function railDemoFrontExists(slug: string) {
  return existsSync(
    path.join(process.cwd(), "public", "demo", "rail", `${slug}.webp`),
  );
}

export function railDemoBackExists(slug: string) {
  return existsSync(
    path.join(process.cwd(), "public", "demo", "rail", `${slug}-back.webp`),
  );
}

/**
 * Resolve Rail garment image: DB cutout → demo public cutout → catalog fallback.
 * Cutouts are transparent WebP/PNG with hanger; catalog photos are last resort.
 */
export function resolveRailImageUrl(options: {
  slug: string;
  railImageUrl?: string | null;
  catalogImageUrl: string;
}) {
  const fromDb = options.railImageUrl?.trim();
  if (fromDb) return fromDb;
  if (railDemoFrontExists(options.slug)) {
    return railDemoFrontPath(options.slug);
  }
  return options.catalogImageUrl;
}

export function resolveRailBackImageUrl(options: {
  slug: string;
  railBackImageUrl?: string | null;
}) {
  const fromDb = options.railBackImageUrl?.trim();
  if (fromDb) return fromDb;
  if (railDemoBackExists(options.slug)) {
    return railDemoBackPath(options.slug);
  }
  return null;
}

/** Cutout assets include the hanger; skip the decorative SVG overlay. */
export function railImageIncludesHanger(imageUrl: string) {
  return (
    imageUrl.startsWith(`${RAIL_DEMO_ASSET_DIR}/`) ||
    imageUrl.includes("/demo/rail/") ||
    imageUrl.toLowerCase().includes("rail-cutout")
  );
}
