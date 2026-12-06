import { revalidateTag, unstable_cache } from "next/cache";
import { STOREFRONT_CATALOG_REVALIDATE_SECONDS } from "@/lib/cache-ttl";
import { db } from "@/lib/db";
import {
  railImageIncludesHanger,
  resolveRailBackImageUrl,
  resolveRailImageUrl,
} from "@/lib/rail-assets";
import {
  getProductCardImages,
  partitionVariantsForCard,
} from "@/lib/variant-images";

export const RAIL_PRODUCTS_CACHE_TAG = "rail-products";

/** Not garments — keep off the clothing rail. */
const RAIL_EXCLUDED_SLUGS = new Set(["cinturon-de-levantamiento"]);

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
  };
}

const getCachedRailProducts = (storeId: string, limit: number) =>
  unstable_cache(
    async (): Promise<RailProduct[]> => {
      const products = await db.product.findMany({
        where: {
          storeId,
          active: true,
          featured: true,
          slug: { notIn: [...RAIL_EXCLUDED_SLUGS] },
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

      const mapped = products
        .map(mapRailProduct)
        .filter((item) => !RAIL_EXCLUDED_SLUGS.has(item.slug));
      const withImages = mapped.filter((item) => Boolean(item.imageUrl));
      if (withImages.length >= 5) {
        return withImages.slice(0, limit);
      }

      const extra = await db.product.findMany({
        where: {
          storeId,
          active: true,
          featured: false,
          slug: { notIn: [...RAIL_EXCLUDED_SLUGS] },
          id: { notIn: withImages.map((item) => item.id) },
        },
        include: {
          variants: {
            orderBy: { price: "asc" },
            select: { imageUrl: true, price: true, stock: true, color: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit - withImages.length,
      });

      return [...withImages, ...extra.map(mapRailProduct)]
        .filter(
          (item) =>
            Boolean(item.imageUrl) && !RAIL_EXCLUDED_SLUGS.has(item.slug),
        )
        .slice(0, limit);
    },
    ["rail-products", storeId, String(limit), "cutouts-v2-no-belt"],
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
