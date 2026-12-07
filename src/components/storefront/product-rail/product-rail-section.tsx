import { Suspense } from "react";
import { ProductRail } from "@/components/storefront/product-rail/product-rail";
import { StorefrontSkeletonProductRail } from "@/components/storefront/storefront-skeleton";
import { getRailProducts } from "@/lib/rail-products-query";
import { getStoreId } from "@/lib/store-context";

export type ProductRailSectionContent = {
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
  limit?: number;
};

async function ProductRailSectionInner({
  content,
}: {
  content: ProductRailSectionContent;
}) {
  const storeId = await getStoreId();
  const products = await getRailProducts(storeId, content.limit ?? 8);
  if (products.length < 3) return null;

  return (
    <ProductRail
      products={products}
      eyebrow={content.eyebrow}
      ctaLabel={content.ctaLabel}
      ctaHref={content.ctaHref}
    />
  );
}

export function ProductRailSection({
  content,
}: {
  content: ProductRailSectionContent;
}) {
  return (
    <Suspense fallback={<StorefrontSkeletonProductRail />}>
      <ProductRailSectionInner content={content} />
    </Suspense>
  );
}
