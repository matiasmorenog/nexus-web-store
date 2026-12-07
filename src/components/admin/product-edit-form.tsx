"use client";

import {
  adminActionErrorMessage,
  throwIfAdminActionError,
} from "@/lib/admin-action-result";
import { readAdminProductErrors } from "@/lib/admin-product-errors";
import { useState } from "react";
import { updateProduct } from "@/lib/admin-actions";
import { AdminCollapsibleCard } from "@/components/admin/admin-collapsible-card";
import {
  AdminForm,
  AdminFormActions,
  AdminFormAlert,
  AdminFormGrid,
  AdminTextarea,
  adminSelectClass,
} from "@/components/admin/admin-form";
import { AdminStoreQrPreview } from "@/components/admin/admin-store-qr-card";
import { ProductTaxonomyFields } from "@/components/admin/product-taxonomy-fields";
import { getProductTaxonomyLabel } from "@/lib/categories";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProductCategoryDef } from "@/lib/store-verticals/types";

type ProductEditFormProps = {
  product: {
    id: string;
    name: string;
    description: string;
    category: string;
    audience: string;
    featured: boolean;
    promo2x1: boolean;
    active: boolean;
    railSubtitle: string | null;
    railBadgeLabel: string | null;
    railBadgeTone: string | null;
    railImageUrl: string | null;
    railBackImageUrl: string | null;
    railBackDetail: string | null;
  };
  open: boolean;
  onToggle: () => void;
  disabled?: boolean;
  onBlockedToggle?: () => void;
  /** 2x1 disponible: vertical con promo + módulo coupons activo. */
  promo2x1Selectable?: boolean;
  categories?: readonly ProductCategoryDef[];
  qr?: {
    url: string;
    filename: string;
    brandPrefix: string;
    brandColor?: string;
  };
};

export function ProductEditForm({
  product,
  open,
  onToggle,
  disabled = false,
  onBlockedToggle,
  promo2x1Selectable = false,
  categories,
  qr,
}: ProductEditFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const collapsedDescription = [
    product.active ? null : "Desactivado",
    getProductTaxonomyLabel(product.category, product.audience, categories),
    product.featured ? "Destacado" : null,
    product.promo2x1 ? "2x1" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);

    try {
      const formData = new FormData(e.currentTarget);
      throwIfAdminActionError(await updateProduct(product.id, formData));
      setSaved(true);
    } catch (err) {
      setError(adminActionErrorMessage(err, readAdminProductErrors()));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminCollapsibleCard
      open={open}
      onToggle={onToggle}
      disabled={disabled}
      onBlockedToggle={onBlockedToggle}
      contentId="product-details"
      title="Datos del producto"
      description={
        open
          ? "Nombre, género, categoría, descripción y visibilidad en la tienda."
          : `${product.name} · ${collapsedDescription}`
      }
      contentClassName="p-4 sm:p-6"
    >
      <div
        className={
          qr
            ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]"
            : undefined
        }
      >
        <AdminForm onSubmit={handleSubmit}>
          {error ? <AdminFormAlert variant="error">{error}</AdminFormAlert> : null}
          {saved ? (
            <AdminFormAlert variant="success">Cambios guardados</AdminFormAlert>
          ) : null}

          <AdminFormGrid>
            <div className="sm:col-span-2">
              <Label htmlFor="name">Nombre</Label>
              <Input id="name" name="name" defaultValue={product.name} required />
            </div>
            <ProductTaxonomyFields
              defaultAudience={product.audience}
              defaultCategory={product.category}
              categories={categories}
            />
            <div className="sm:col-span-2">
              <Label htmlFor="description">Descripción</Label>
              <AdminTextarea
                id="description"
                name="description"
                rows={4}
                defaultValue={product.description}
                required
              />
            </div>
            <div className="flex items-start gap-2.5 sm:col-span-2">
              <Switch
                id="active"
                name="active"
                defaultChecked={product.active}
              />
              <div>
                <Label htmlFor="active" className="cursor-pointer">
                  Activo
                </Label>
                <p className="text-xs text-neutral-500">
                  Si lo desactivás, deja de verse en la tienda y no se puede comprar.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 sm:col-span-2">
              <Switch
                id="featured"
                name="featured"
                defaultChecked={product.featured}
              />
              <Label htmlFor="featured" className="cursor-pointer">
                Destacado en home
              </Label>
            </div>
            {promo2x1Selectable ? (
              <div className="flex items-center gap-2.5 sm:col-span-2">
                <Switch
                  id="promo2x1"
                  name="promo2x1"
                  defaultChecked={product.promo2x1}
                />
                <Label htmlFor="promo2x1" className="cursor-pointer">
                  Promoción 2x1
                </Label>
              </div>
            ) : product.promo2x1 ? (
              <input type="hidden" name="promo2x1" value="on" />
            ) : null}

            <div className="sm:col-span-2 border-t border-neutral-200 pt-4">
              <p className="text-sm font-medium text-neutral-800">Rail (perchero)</p>
              <p className="mt-1 text-xs text-neutral-500">
                Cutout PNG/WebP transparente con gancho (sin fondo de catálogo).
                Badge vacío puede autocompletarse (NEW / stock bajo).
              </p>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="railSubtitle">Subtítulo Rail</Label>
              <Input
                id="railSubtitle"
                name="railSubtitle"
                defaultValue={product.railSubtitle ?? ""}
                placeholder="Premium fleece hoodie"
              />
            </div>
            <div>
              <Label htmlFor="railBadgeLabel">Badge</Label>
              <Input
                id="railBadgeLabel"
                name="railBadgeLabel"
                defaultValue={product.railBadgeLabel ?? ""}
                placeholder="NEW / -20% / ONLY 2 LEFT"
              />
            </div>
            <div>
              <Label htmlFor="railBadgeTone">Tono badge</Label>
              <select
                id="railBadgeTone"
                name="railBadgeTone"
                className={adminSelectClass}
                defaultValue={product.railBadgeTone ?? "dark"}
              >
                <option value="dark">Oscuro</option>
                <option value="light">Claro</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="railImageUrl">Cutout frente (URL PNG/WebP)</Label>
              <Input
                id="railImageUrl"
                name="railImageUrl"
                defaultValue={product.railImageUrl ?? ""}
                placeholder="/demo/rail/slug.webp"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="railBackImageUrl">Cutout espalda (URL)</Label>
              <Input
                id="railBackImageUrl"
                name="railBackImageUrl"
                defaultValue={product.railBackImageUrl ?? ""}
                placeholder="/demo/rail/slug-back.webp"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="railBackDetail">Detalle vista espalda</Label>
              <AdminTextarea
                id="railBackDetail"
                name="railBackDetail"
                rows={2}
                defaultValue={product.railBackDetail ?? ""}
              />
            </div>
          </AdminFormGrid>

          <AdminFormActions>
            <Button type="submit" size="sm" disabled={loading}>
              {loading ? "Guardando..." : "Guardar producto"}
            </Button>
          </AdminFormActions>
        </AdminForm>

        {qr ? (
          <AdminStoreQrPreview
            layout="aside"
            url={qr.url}
            filename={qr.filename}
            brandPrefix={qr.brandPrefix}
            brandColor={qr.brandColor}
            className="lg:sticky lg:top-4"
          />
        ) : null}
      </div>
    </AdminCollapsibleCard>
  );
}
