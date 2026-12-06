import { revalidateTag, unstable_cache } from "next/cache";
import { STOREFRONT_CATALOG_REVALIDATE_SECONDS } from "@/lib/cache-ttl";
import { db } from "@/lib/db";
import {
  railImageIncludesHanger,
  resolveRailBackImageUrl,
  resolveRailImageUrl,
} from "@/lib/rail-assets";
import {
  buildRailColorOptions,
  type RailColorOption,
} from "@/lib/rail-color-swatch";
import {
  getProductCardImages,
  partitionVariantsForCard,
} from "@/lib/variant-images";

export const RAIL_PRODUCTS_CACHE_TAG = "rail-products";

/** Not garments — keep off the clothing rail. */
const RAIL_EXCLUDED_SLUGS = new Set(["cinturon-de-levantamiento"]);

/** Prefer hangable variety (hoodies + tops). Only cutout assets reach the rail. */
const RAIL_PREFERRED_SLUGS = [
  "hoodie-oversize-post-wod",
  "buzo-french-terry",
  "buzo-crop-mujer",
  "buzo-full-zip-tech",
  "buzo-half-zip-performance",
  "remera-dry-fit-wod",
  "top-deportivo-sin-mangas",
  "legging-seamless-cintura-alta",
] as const;

export type RailBadgeTone = "dark" | "light";

export type RailProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  subtitle: string;
  backDetail: string | null;
  imageUrl: string;
  backImageUrl: string | null;
  /** True when image is a transparent hanger cutout (no SVG hanger overlay). */
  includesHanger: boolean;
  badgeLabel: string | null;
  badgeTone: RailBadgeTone;
  stockTotal: number;
  /** Distinct variant colors for detail swatches (existing ProductVariant.color). */
  colors: RailColorOption[];
};

function normalizeBadgeTone(value: string | null | undefined): RailBadgeTone {
  return value === "light" ? "light" : "dark";
}

function firstSentence(text: string, max = 120): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  const match = cleaned.match(/^(.+?[.!?])(?:\s|$)/);
  const sentence = match?.[1] ?? cleaned;
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
}

function deriveBadgeLabel(
  explicit: string | null | undefined,
  stockTotal: number,
  createdAt: Date,
): string | null {
  const trimmed = explicit?.trim();
  if (trimmed) return trimmed;
  if (stockTotal > 0 && stockTotal <= 3) {
    return `ONLY ${stockTotal} LEFT`;
  }
  const ageMs = Date.now() - createdAt.getTime();
  if (ageMs < 1000 * 60 * 60 * 24 * 21) {
    return "NEW";
  }
  return null;
}

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  createdAt: Date;
  railSubtitle: string | null;
  railBadgeLabel: string | null;
  railBadgeTone: string | null;
  railImageUrl: string | null;
  railBackImageUrl: string | null;
  railBackDetail: string | null;
  variants: {
    imageUrl: string;
    price: unknown;
    stock: number;
    color: string;
  }[];
};

function mapRailProduct(product: ProductRow): RailProduct {
  const { displayVariants } = partitionVariantsForCard(product.variants);
  const cardImages = getProductCardImages(displayVariants);
  const stockTotal = product.variants.reduce(
    (sum, variant) => sum + variant.stock,
    0,
  );
  const imageUrl = resolveRailImageUrl({
    slug: product.slug,
    railImageUrl: product.railImageUrl,
    catalogImageUrl: cardImages.imageUrl,
  });
  const backImageUrl = resolveRailBackImageUrl({
    slug: product.slug,
    railBackImageUrl: product.railBackImageUrl,
  });
  const colors = prioritizeHeroColor(
    buildRailColorOptions(
      product.variants.map((variant) => ({
        color: variant.color,
        stock: variant.stock,
      })),
    ),
    HERO_COLOR_BY_SLUG[product.slug],
  );

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    category: product.category,
    subtitle: product.railSubtitle?.trim() || firstSentence(product.description),
    backDetail: product.railBackDetail?.trim() || null,
    imageUrl,
    backImageUrl,
    includesHanger: railImageIncludesHanger(imageUrl),
    badgeLabel: deriveBadgeLabel(
      product.railBadgeLabel,
      stockTotal,
      product.createdAt,
    ),
    badgeTone: normalizeBadgeTone(product.railBadgeTone),
    stockTotal,
    colors,
  };
}

/** Color that matches the demo cutout look (first swatch = rail garment). */
const HERO_COLOR_BY_SLUG: Record<string, string> = {
  "hoodie-oversize-post-wod": "Verde",
  "buzo-french-terry": "Crema",
  "buzo-crop-mujer": "Rosa palo",
  "buzo-full-zip-tech": "Azul",
  "buzo-half-zip-performance": "Gris oscuro",
};

function prioritizeHeroColor(
  colors: RailColorOption[],
  hero?: string,
): RailColorOption[] {
  if (!hero || colors.length < 2) return colors;
  const index = colors.findIndex((color) => color.label === hero);
  if (index <= 0) return colors;
  return [colors[index], ...colors.filter((_, i) => i !== index)];
}

function preferRailOrder(products: RailProduct[]): RailProduct[] {
  const rank = new Map(
    RAIL_PREFERRED_SLUGS.map((slug, index) => [slug, index]),
  );
  return [...products].sort((a, b) => {
    const aRank = rank.get(a.slug as (typeof RAIL_PREFERRED_SLUGS)[number]);
    const bRank = rank.get(b.slug as (typeof RAIL_PREFERRED_SLUGS)[number]);
    if (aRank != null && bRank != null) return aRank - bRank;
    if (aRank != null) return -1;
    if (bRank != null) return 1;
    return 0;
  });
}

const getCachedRailProducts = (storeId: string, limit: number) =>
  unstable_cache(
    async (): Promise<RailProduct[]> => {
      const preferred = await db.product.findMany({
        where: {
          storeId,
          active: true,
          slug: { in: [...RAIL_PREFERRED_SLUGS] },
        },
        include: {
          variants: {
            orderBy: { price: "asc" },
            select: { imageUrl: true, price: true, stock: true, color: true },
          },
        },
      });

      const featured = await db.product.findMany({
        where: {
          storeId,
          active: true,
          featured: true,
          slug: {
            notIn: [...RAIL_EXCLUDED_SLUGS, ...RAIL_PREFERRED_SLUGS],
          },
        },
        include: {
          variants: {
            orderBy: { price: "asc" },
            select: { imageUrl: true, price: true, stock: true, color: true },
          },
        },
        orderBy: { updatedAt: "desc" },
        take: Math.max(limit, 8),
      });

      const mapped = preferRailOrder(
        [...preferred, ...featured]
          .map(mapRailProduct)
          .filter(
            (item) =>
              !RAIL_EXCLUDED_SLUGS.has(item.slug) && item.includesHanger,
          ),
      );
      // Never put catalog plates (opaque photos) on the rail — cutouts only.
      const withCutouts = mapped.filter((item) => item.includesHanger);
      if (withCutouts.length >= 5) {
        return withCutouts.slice(0, limit);
      }

      const extra = await db.product.findMany({
        where: {
          storeId,
          active: true,
          featured: false,
          slug: {
            notIn: [
              ...RAIL_EXCLUDED_SLUGS,
              ...withCutouts.map((item) => item.slug),
            ],
          },
          id: { notIn: withCutouts.map((item) => item.id) },
        },
        include: {
          variants: {
            orderBy: { price: "asc" },
            select: { imageUrl: true, price: true, stock: true, color: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: Math.max(limit * 2, 12),
      });

      return preferRailOrder(
        [...withCutouts, ...extra.map(mapRailProduct)].filter(
          (item) =>
            item.includesHanger && !RAIL_EXCLUDED_SLUGS.has(item.slug),
        ),
      ).slice(0, limit);
    },
    ["rail-products", storeId, String(limit), "cutouts-v4-no-catalog-plates"],
    {
      revalidate: STOREFRONT_CATALOG_REVALIDATE_SECONDS,
      tags: [RAIL_PRODUCTS_CACHE_TAG, `${RAIL_PRODUCTS_CACHE_TAG}:${storeId}`],
    },
  );

export async function getRailProducts(storeId: string, limit = 8) {
  return getCachedRailProducts(storeId, limit)();
}

export function revalidateRailProductsCache() {
  revalidateTag(RAIL_PRODUCTS_CACHE_TAG, { expire: 0 });
}
