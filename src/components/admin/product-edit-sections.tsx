"use client";

import { useCallback, useState } from "react";
import { ProductEditForm } from "@/components/admin/product-edit-form";
import {
  ProductColorsCard,
  VariantManager,
  type VariantRow,
} from "@/components/admin/variant-manager";
import type { ProductCategoryDef } from "@/lib/store-verticals/types";

export type ProductEditSection = "product" | "colors" | "variants";

type ProductEditSectionsProps = {
  product: {
    id: string;
    name: string;
    description: string;
    category: string;
    audience: string;
    featured: boolean;
    promo2x1: boolean;
    active: boolean;
    hasSize: boolean;
    railSubtitle: string | null;
    railBadgeLabel: string | null;
    railBadgeTone: string | null;
    railImageUrl: string | null;
    railBackImageUrl: string | null;
    railBackDetail: string | null;
  };
  promo2x1Selectable?: boolean;
  canManage?: boolean;
  categories?: readonly ProductCategoryDef[];
  qr?: {
    url: string;
    filename: string;
    brandPrefix: string;
    brandColor?: string;
  };
};

export function ProductEditSections({
  product,
  promo2x1Selectable = false,
  canManage = true,
  categories,
  qr,
}: ProductEditSectionsProps) {
  const [activeSection, setActiveSection] =
    useState<ProductEditSection | null>("product");
  const [colorBusy, setColorBusy] = useState(false);
  const [variantBusy, setVariantBusy] = useState(false);
  const sectionBusy = colorBusy || variantBusy;
  const sectionLocked = sectionBusy || !canManage;
  const [blockedHint, setBlockedHint] = useState(0);
  const [prevSectionBusy, setPrevSectionBusy] = useState(sectionBusy);
  const [hasSize, setHasSize] = useState(product.hasSize);

  if (sectionBusy !== prevSectionBusy) {
    setPrevSectionBusy(sectionBusy);
    if (!sectionBusy) {
      setBlockedHint(0);
    }
  }
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [variantsLoading, setVariantsLoading] = useState(false);
  const [variantsFetched, setVariantsFetched] = useState(false);
  const [variantsError, setVariantsError] = useState<string | null>(null);

  const loadVariants = useCallback(
    async (force = false) => {
      if (!force && (variantsFetched || variantsLoading)) return;

      setVariantsLoading(true);
      setVariantsError(null);

      try {
        const res = await fetch(`/api/admin/products/${product.id}/variants`);
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(data?.error ?? "No se pudieron cargar las variantes");
        }

        const data = (await res.json()) as { variants: VariantRow[] };
        setVariants(data.variants);
        setVariantsFetched(true);
      } catch (err) {
        setVariantsError(
          err instanceof Error ? err.message : "Error al cargar variantes",
        );
      } finally {
        setVariantsLoading(false);
      }
    },
    [product.id, variantsFetched, variantsLoading],
  );

  const reloadVariants = useCallback(async () => {
    await loadVariants(true);
  }, [loadVariants]);

  const ensureVariants = (section: ProductEditSection) => {
    if (section === "colors" || section === "variants") {
      void loadVariants();
    }
  };

  const signalBlockedEdit = useCallback(() => {
    setBlockedHint((count) => count + 1);
  }, []);

  const handleSectionToggle = (section: ProductEditSection) => {
    if (sectionBusy) {
      signalBlockedEdit();
      return;
    }
    const next = activeSection === section ? null : section;
    setActiveSection(next);
    if (next) ensureVariants(next);
  };

  const openSection = (section: ProductEditSection) => {
    if (variantBusy && section !== "variants") {
      signalBlockedEdit();
      return;
    }
    if (colorBusy && section !== "colors") {
      signalBlockedEdit();
      return;
    }
    setActiveSection(section);
    ensureVariants(section);
  };

  return (
    <div className="space-y-6">
      <ProductEditForm
        product={product}
        open={activeSection === "product"}
        onToggle={() => handleSectionToggle("product")}
        disabled={sectionLocked}
        onBlockedToggle={sectionLocked ? signalBlockedEdit : undefined}
        promo2x1Selectable={promo2x1Selectable}
        categories={categories}
        qr={qr}
      />

      <ProductColorsCard
        productId={product.id}
        variants={variants}
        variantsLoading={variantsLoading}
        variantsFetched={variantsFetched}
        variantsError={variantsError}
        onVariantsReload={reloadVariants}
        open={activeSection === "colors"}
        onToggle={() => handleSectionToggle("colors")}
        onOpen={() => openSection("colors")}
        disabled={sectionLocked}
        onBusyChange={setColorBusy}
        onBlockedToggle={sectionLocked ? signalBlockedEdit : undefined}
        blockedHint={colorBusy ? blockedHint : 0}
      />

      <VariantManager
        productId={product.id}
        hasSize={hasSize}
        onHasSizeChange={setHasSize}
        variants={variants}
        variantsLoading={variantsLoading}
        variantsFetched={variantsFetched}
        variantsError={variantsError}
        onVariantsReload={reloadVariants}
        open={activeSection === "variants"}
        onToggle={() => handleSectionToggle("variants")}
        onOpen={() => openSection("variants")}
        accordionLocked={sectionLocked}
        onBusyChange={setVariantBusy}
        onBlockedToggle={sectionLocked ? signalBlockedEdit : undefined}
        blockedHint={variantBusy ? blockedHint : 0}
      />
    </div>
  );
}
