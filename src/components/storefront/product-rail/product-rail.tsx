"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  railTintHex,
  type RailColorOption,
} from "@/lib/rail-color-swatch";
import type { RailProduct } from "@/lib/rail-products-query";
import { SIZELESS_SIZE_VALUE } from "@/lib/product-size";
import { cn, formatPrice } from "@/lib/utils";
import { useCartStore } from "@/stores/cart-store";
import type { HangarFace } from "@/components/storefront/product-rail/hangar-constants";

const HangarRailCanvas = dynamic(
  () =>
    import("@/components/storefront/product-rail/hangar-rail-canvas").then(
      (mod) => mod.HangarRailCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#f3f2ef] text-sm text-neutral-500">
        Cargando perchero…
      </div>
    ),
  },
);

const FADE = { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const };

type ProductRailProps = {
  products: RailProduct[];
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
};

function formatCounter(index: number, total: number) {
  return `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
}

function ColorSwatches({
  colors,
  selected,
  onSelect,
}: {
  colors: RailColorOption[];
  selected: string;
  onSelect: (label: string) => void;
}) {
  if (colors.length < 2) return null;
  return (
    <div
      role="radiogroup"
      aria-label="Color"
      className="mt-4 flex flex-wrap items-center justify-center gap-2.5 md:justify-start"
    >
      {colors.map((color) => {
        const isActive = color.label === selected;
        return (
          <button
            key={color.label}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={color.label}
            title={color.label}
            onClick={() => onSelect(color.label)}
            className={cn(
              "h-7 w-7 rounded-full border transition-[box-shadow,transform] duration-200",
              isActive
                ? "scale-110 ring-2 ring-neutral-900 ring-offset-2 ring-offset-[#f3f2ef]"
                : "border-black/15 hover:scale-105",
            )}
            style={{ backgroundColor: color.hex }}
          />
        );
      })}
    </div>
  );
}

function SizeOptions({
  sizes,
  selected,
  onSelect,
}: {
  sizes: string[];
  selected: string | null;
  onSelect: (size: string) => void;
}) {
  if (sizes.length === 0) return null;
  return (
    <div
      role="radiogroup"
      aria-label="Talle"
      className="mt-4 flex flex-wrap items-center justify-center gap-2 md:justify-start"
    >
      {sizes.map((size) => {
        const isActive = size === selected;
        return (
          <button
            key={size}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onSelect(size)}
            className={cn(
              "min-w-9 rounded-md border px-2.5 py-1.5 text-xs font-medium tracking-wide transition-colors",
              isActive
                ? "border-neutral-900 bg-neutral-900 text-white"
                : "border-neutral-300/90 bg-transparent text-neutral-700 hover:border-neutral-500",
            )}
          >
            {size}
          </button>
        );
      })}
    </div>
  );
}

export function ProductRail({
  products,
  eyebrow = "NEW COLLECTION | PREMIUM STREETWEAR",
  ctaLabel = "Shop the Collection",
  ctaHref = "/productos?destacados=1",
}: ProductRailProps) {
  const labelId = useId();
  const reduceMotion = useReducedMotion();
  const addItem = useCartStore((state) => state.addItem);
  const rootRef = useRef<HTMLElement>(null);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [viewFace, setViewFace] = useState<HangarFace>("front");
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [addedFlash, setAddedFlash] = useState(false);

  const active = products[selectedIndex] ?? products[0];
  const activeColors = active?.colors ?? [];
  const heroColor = activeColors[0] ?? null;
  const colorLabel =
    selectedColor && activeColors.some((c) => c.label === selectedColor)
      ? selectedColor
      : (heroColor?.label ?? null);
  const colorOption = activeColors.find((c) => c.label === colorLabel) ?? null;
  const detailTint = railTintHex({
    selectedHex: colorOption?.hex,
    heroHex: heroColor?.hex,
  });
  const wearableSizes = useMemo(
    () =>
      (active?.sizes ?? []).filter((size) => size !== SIZELESS_SIZE_VALUE),
    [active?.sizes],
  );
  const sizeLabel =
    selectedSize && wearableSizes.includes(selectedSize)
      ? selectedSize
      : (wearableSizes[0] ?? null);

  const selectedVariant = useMemo(() => {
    if (!active) return null;
    return (
      active.cartVariants.find(
        (variant) =>
          variant.color === colorLabel &&
          (sizeLabel
            ? variant.size === sizeLabel
            : variant.size === SIZELESS_SIZE_VALUE || !wearableSizes.length),
      ) ??
      active.cartVariants.find((variant) => variant.color === colorLabel) ??
      active.cartVariants[0] ??
      null
    );
  }, [active, colorLabel, sizeLabel, wearableSizes.length]);

  const syncDetailOptions = useCallback(
    (index: number) => {
      const product = products[index];
      if (!product) return;
      setViewFace("front");
      setSelectedColor(product.colors[0]?.label ?? null);
      setSelectedSize(
        product.sizes.find((size) => size !== SIZELESS_SIZE_VALUE) ?? null,
      );
    },
    [products],
  );

  const openDetail = useCallback(
    (index: number) => {
      setSelectedIndex(index);
      syncDetailOptions(index);
      setDetailOpen(true);
    },
    [syncDetailOptions],
  );

  const closeDetail = useCallback(() => {
    setDetailOpen(false);
    setViewFace("front");
  }, []);

  const goNeighbor = useCallback(
    (direction: 1 | -1) => {
      if (products.length === 0) return;
      const next =
        (selectedIndex + direction + products.length) % products.length;
      setSelectedIndex(next);
      if (detailOpen) syncDetailOptions(next);
    },
    [detailOpen, products.length, selectedIndex, syncDetailOptions],
  );

  const handleAddToCart = useCallback(() => {
    if (!active || !selectedVariant || selectedVariant.stock <= 0) return;
    addItem({
      variantId: selectedVariant.id,
      productId: active.id,
      productName: active.name,
      productSlug: active.slug,
      size: selectedVariant.size,
      color: selectedVariant.color,
      price: selectedVariant.price,
      imageUrl: active.imageUrl || selectedVariant.imageUrl,
      stock: selectedVariant.stock,
    });
    setAddedFlash(true);
    window.setTimeout(() => setAddedFlash(false), 1600);
  }, [active, addItem, selectedVariant]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "Escape" && detailOpen) {
        event.preventDefault();
        closeDetail();
        return;
      }

      if (!rootRef.current) return;
      const focusedInside = rootRef.current.contains(document.activeElement);
      if (!focusedInside && document.activeElement !== document.body) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNeighbor(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goNeighbor(-1);
      } else if (event.key === "Enter" && !detailOpen) {
        event.preventDefault();
        openDetail(selectedIndex);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    closeDetail,
    detailOpen,
    goNeighbor,
    openDetail,
    selectedIndex,
  ]);

  if (products.length === 0) return null;

  const detailLine =
    viewFace === "back"
      ? active.backDetail || active.subtitle
      : [active.subtitle, colorLabel].filter(Boolean).join(" · ");

  const hasBack = Boolean(active.backImageUrl);
  const faceTabs: HangarFace[] = hasBack
    ? ["front", "side", "back"]
    : ["front", "side"];

  const pdpHref = (() => {
    const params = new URLSearchParams();
    if (colorLabel) params.set("color", colorLabel);
    if (sizeLabel) params.set("size", sizeLabel);
    const query = params.toString();
    return query
      ? `/producto/${active.slug}?${query}`
      : `/producto/${active.slug}`;
  })();

  return (
    <section
      ref={rootRef}
      aria-labelledby={labelId}
      tabIndex={0}
      className="relative isolate overflow-hidden bg-[#f3f2ef] outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/40 focus-visible:ring-offset-2"
    >
      <div className="mx-auto flex min-h-[min(92vh,780px)] max-w-[100vw] flex-col px-0 pb-8 pt-8 sm:pb-10 sm:pt-10">
        <p
          id={labelId}
          className={cn(
            "px-4 text-center text-[11px] font-medium tracking-[0.22em] text-neutral-500 uppercase transition-opacity duration-300 sm:px-6 sm:text-xs",
            detailOpen ? "opacity-30" : "opacity-100",
          )}
        >
          {eyebrow}
        </p>

        {/*
          Detail never overlays the cutout: canvas keeps the garment centered;
          panel docks beside (md+) or below (mobile).
        */}
        <div
          className={cn(
            "mt-4 flex min-h-[min(70vh,620px)] flex-1",
            detailOpen
              ? "flex-col gap-4 md:flex-row md:items-stretch md:gap-0"
              : "flex-col",
          )}
        >
          <div
            className={cn(
              "relative min-h-[min(58vh,520px)] flex-1",
              detailOpen && "md:min-h-[min(70vh,620px)]",
            )}
          >
            <div className="absolute inset-0">
              <HangarRailCanvas
                products={products}
                selectedIndex={selectedIndex}
                hoveredIndex={hoveredIndex}
                open={detailOpen}
                face={viewFace}
                tintHex={detailTint}
                reduceMotion={Boolean(reduceMotion)}
                onSelectIndex={setSelectedIndex}
                onHoverIndex={setHoveredIndex}
                onOpenIndex={openDetail}
              />
            </div>

            {!detailOpen ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex flex-col items-center px-4">
                <p className="text-base font-medium tracking-tight text-neutral-900 sm:text-lg">
                  {active.name}
                </p>
                {active.price > 0 ? (
                  <p className="mt-0.5 text-sm text-neutral-600">
                    {formatPrice(active.price)}
                  </p>
                ) : null}
                <Link
                  href={ctaHref}
                  className="pointer-events-auto mt-4 inline-flex items-center justify-center rounded-full border border-neutral-300/90 bg-[#e8e6e1]/95 px-6 py-2.5 text-sm font-medium text-neutral-900 transition-colors hover:bg-[#dedad3]"
                >
                  {ctaLabel}
                </Link>
              </div>
            ) : null}
          </div>

          <AnimatePresence>
            {detailOpen ? (
              <motion.aside
                key="hangar-panel"
                aria-label="Detalle del producto"
                className="relative z-10 w-full shrink-0 px-4 pb-2 md:flex md:w-[min(22rem,38%)] md:items-center md:px-5 md:pb-0 md:pr-6"
                initial={
                  reduceMotion
                    ? false
                    : { opacity: 0, y: 12, x: 0 }
                }
                animate={{ opacity: 1, y: 0, x: 0 }}
                exit={
                  reduceMotion ? undefined : { opacity: 0, y: 8 }
                }
                transition={FADE}
              >
                <div className="w-full rounded-2xl border border-neutral-200/80 bg-[#f7f5f1]/95 p-5 shadow-[0_12px_36px_rgba(0,0,0,0.08)] backdrop-blur-md md:max-h-[min(70vh,620px)] md:overflow-y-auto">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={closeDetail}
                      className="text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
                    >
                      ← Volver
                    </button>
                    <div className="flex items-center gap-2 text-xs tracking-[0.16em] text-neutral-500 tabular-nums">
                      <button
                        type="button"
                        aria-label="Anterior"
                        onClick={() => goNeighbor(-1)}
                        className="rounded px-1 hover:text-neutral-800"
                      >
                        ←
                      </button>
                      <span>
                        {formatCounter(selectedIndex, products.length)}
                      </span>
                      <button
                        type="button"
                        aria-label="Siguiente"
                        onClick={() => goNeighbor(1)}
                        className="rounded px-1 hover:text-neutral-800"
                      >
                        →
                      </button>
                    </div>
                  </div>

                  <p className="text-center text-[11px] font-medium tracking-[0.2em] text-neutral-500 uppercase md:text-left">
                    {active.kind}
                  </p>
                  <h3 className="mt-1 text-center text-xl font-semibold tracking-tight text-neutral-900 md:text-left">
                    {active.name}
                  </h3>
                  {active.price > 0 ? (
                    <p className="mt-1 text-center text-sm font-medium text-neutral-800 md:text-left">
                      {formatPrice(active.price)}
                    </p>
                  ) : null}
                  <p className="mt-2 text-center text-sm leading-relaxed text-neutral-600 md:text-left">
                    {detailLine}
                  </p>

                  <SizeOptions
                    sizes={wearableSizes}
                    selected={sizeLabel}
                    onSelect={setSelectedSize}
                  />
                  <ColorSwatches
                    colors={activeColors}
                    selected={colorLabel ?? ""}
                    onSelect={setSelectedColor}
                  />

                  <div
                    role="tablist"
                    aria-label="Vista del producto"
                    className="mt-5 flex items-center justify-center gap-5 text-sm tracking-wide text-neutral-500 md:justify-start"
                  >
                    {faceTabs.map((face) => (
                      <button
                        key={face}
                        type="button"
                        role="tab"
                        aria-selected={viewFace === face}
                        onClick={() => setViewFace(face)}
                        className={cn(
                          "pb-0.5 uppercase transition-colors",
                          viewFace === face
                            ? "font-semibold text-neutral-900 underline decoration-neutral-900 underline-offset-6"
                            : "hover:text-neutral-800",
                        )}
                      >
                        {face === "front"
                          ? "Front"
                          : face === "side"
                            ? "Side"
                            : "Back"}
                      </button>
                    ))}
                  </div>

                  <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center md:flex-col md:justify-start lg:flex-row">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={!selectedVariant || selectedVariant.stock <= 0}
                      className="inline-flex items-center justify-center rounded-full border border-neutral-900 bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {addedFlash
                        ? "Agregado"
                        : selectedVariant && selectedVariant.stock <= 0
                          ? "Sin stock"
                          : "Agregar al carrito"}
                    </button>
                    <Link
                      href={pdpHref}
                      className="inline-flex items-center justify-center rounded-full border border-neutral-300/90 bg-[#e8e6e1] px-5 py-2.5 text-sm font-medium text-neutral-900 transition-colors hover:bg-[#dedad3]"
                    >
                      Ver producto
                    </Link>
                  </div>
                </div>
              </motion.aside>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
