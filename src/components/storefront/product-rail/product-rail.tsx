"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { WheelGesturesPlugin } from "embla-carousel-wheel-gestures";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RailHanger } from "@/components/storefront/product-rail/rail-hanger";
import {
  railTintHex,
  type RailColorOption,
} from "@/lib/rail-color-swatch";
import type { RailProduct } from "@/lib/rail-products-query";
import { cn, formatPrice } from "@/lib/utils";

const SPRING = { type: "spring" as const, stiffness: 300, damping: 28, mass: 0.9 };
const FLIP_SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 26,
  mass: 0.95,
};
const FADE = { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const };
/** Hangar-like edge-on idle. Hover/center springs to face. */
const SIDE_TILT_DEG = 86;
/** Soft pack toward center (density) without crushing into the hero. */
const PACK_X_PCT = 7;
/** Neighbor pendulum after travel/select. */
const SWING_Z_DEG = 3.2;

type FaceView = "front" | "side" | "back";

function loopOffset(index: number, selected: number, length: number) {
  if (length <= 0) return 0;
  let delta = index - selected;
  const half = Math.floor(length / 2);
  if (delta > half) delta -= length;
  if (delta < -half) delta += length;
  return delta;
}

function sideTiltDeg(offset: number, faceFront: boolean) {
  if (faceFront || offset === 0) return 0;
  return offset < 0 ? SIDE_TILT_DEG : -SIDE_TILT_DEG;
}

function neighborSwing(offset: number, faceFront: boolean) {
  if (faceFront || offset === 0) return 0;
  // Slight pendulum: left hangers tip clockwise, right counter-clockwise
  return offset < 0 ? SWING_Z_DEG : -SWING_Z_DEG;
}

type ProductRailProps = {
  products: RailProduct[];
  eyebrow?: string;
  ctaLabel?: string;
  ctaHref?: string;
};

function formatCounter(index: number, total: number) {
  return `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
}

function RailBadge({
  label,
  tone,
}: {
  label: string;
  tone: RailProduct["badgeTone"];
}) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute right-[8%] top-[18%] z-10 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase",
        tone === "light"
          ? "bg-white/95 text-neutral-900 shadow-sm ring-1 ring-black/5"
          : "bg-neutral-900 text-white",
      )}
    >
      {label}
    </span>
  );
}

function PriceTag({ price }: { price: number }) {
  if (!(price > 0)) return null;
  return (
    <span className="pointer-events-none absolute top-[12%] left-[6%] z-10 rotate-[-8deg] rounded-[2px] bg-[#f7f4ee] px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-neutral-800 shadow-[0_1px_2px_rgba(0,0,0,0.12)] ring-1 ring-neutral-900/10">
      {formatPrice(price)}
    </span>
  );
}

function GarmentVisual({
  product,
  face,
  priority,
  className,
  tintHex,
  showBadge = true,
  showPriceTag = false,
}: {
  product: RailProduct;
  face: FaceView;
  priority?: boolean;
  className?: string;
  tintHex?: string | null;
  showBadge?: boolean;
  showPriceTag?: boolean;
}) {
  const src =
    face === "back" && product.backImageUrl
      ? product.backImageUrl
      : face === "side"
        ? product.sideImageUrl
        : product.imageUrl;
  const usingCutout = product.includesHanger;
  const tint = face === "back" ? null : tintHex?.trim() || null;
  const sideMorph = face === "side";

  return (
    <div className={cn("relative flex w-full flex-col items-center", className)}>
      {!usingCutout ? (
        <RailHanger className="relative z-20 -mb-1 h-7 w-14 text-neutral-500 sm:h-8 sm:w-16" />
      ) : null}
      <div
        className={cn(
          "relative w-full max-w-[12rem] sm:max-w-[14rem] md:max-w-[15.5rem]",
          usingCutout ? "aspect-[3/4.2]" : "aspect-[3/4]",
        )}
        style={{ perspective: sideMorph ? 900 : undefined }}
      >
        {showBadge && product.badgeLabel ? (
          <RailBadge label={product.badgeLabel} tone={product.badgeTone} />
        ) : null}
        {showPriceTag ? <PriceTag price={product.price} /> : null}
        <div
          className="absolute inset-0"
          style={{
            transform: sideMorph ? "rotateY(78deg)" : undefined,
            transformOrigin: "50% 40%",
            transformStyle: "preserve-3d",
          }}
        >
          <Image
            src={src}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 42vw, (max-width: 1024px) 22vw, 248px"
            priority={priority}
            loading={priority ? "eager" : "lazy"}
            className="bg-transparent object-contain object-top drop-shadow-[0_22px_30px_rgba(0,0,0,0.18)]"
            unoptimized={src.startsWith("/demo/")}
          />
          {tint ? (
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundColor: tint,
                mixBlendMode: "color",
                opacity: 0.92,
                WebkitMaskImage: `url(${src})`,
                WebkitMaskSize: "contain",
                WebkitMaskRepeat: "no-repeat",
                WebkitMaskPosition: "top center",
                maskImage: `url(${src})`,
                maskSize: "contain",
                maskRepeat: "no-repeat",
                maskPosition: "top center",
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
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
      className="mt-4 flex flex-wrap items-center justify-center gap-2.5"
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
      className="mt-4 flex flex-wrap items-center justify-center gap-2"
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
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [slideOpacity, setSlideOpacity] = useState<number[]>([]);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [viewFace, setViewFace] = useState<FaceView>("front");
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const detailOpenRef = useRef(false);

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: true,
      align: "center",
      // One snap at a time (Hangar travel / mobile swipe)
      skipSnaps: false,
      containScroll: false,
      dragFree: false,
      slidesToScroll: 1,
      duration: reduceMotion ? 10 : 32,
    },
    [WheelGesturesPlugin()],
  );
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  const syncDetailOptions = useCallback(
    (index: number) => {
      const product = products[index];
      if (!product) return;
      setViewFace("front");
      setSelectedColor(product.colors[0]?.label ?? null);
      setSelectedSize(product.sizes[0] ?? null);
    },
    [products],
  );

  const updateOpacities = useCallback(() => {
    if (!emblaApi) return;
    const engine = emblaApi.internalEngine();
    const scrollProgress = emblaApi.scrollProgress();
    const snaps = emblaApi.scrollSnapList();
    const next = snaps.map((snap) => {
      let distance = Math.abs(snap - scrollProgress);
      if (engine.options.loop) {
        distance = Math.min(distance, 1 - distance);
      }
      const t = Math.min(1, distance * 3.4);
      const opacity = 1 - t * 0.72;
      return Math.max(0.22, Math.min(1, opacity));
    });
    const selected = emblaApi.selectedScrollSnap();
    if (next[selected] != null) next[selected] = 1;
    setSlideOpacity(next);
    setSelectedIndex(selected);
  }, [emblaApi]);

  const onSelect = useEffectEvent(() => {
    if (!emblaApi) return;
    const next = emblaApi.selectedScrollSnap();
    setSelectedIndex(next);
    updateOpacities();
    if (detailOpenRef.current) {
      // Hangar detail: refresh kind/color/size when travel settles
      syncDetailOptions(next);
    }
  });

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    emblaApi.on("scroll", updateOpacities);
    emblaApi.on("settle", updateOpacities);
    const frame = requestAnimationFrame(() => {
      emblaApi.scrollTo(emblaApi.selectedScrollSnap(), true);
      onSelect();
    });
    return () => {
      cancelAnimationFrame(frame);
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
      emblaApi.off("scroll", updateOpacities);
      emblaApi.off("settle", updateOpacities);
    };
  }, [emblaApi, updateOpacities]);

  const active = products[selectedIndex] ?? products[0];
  const hasBack = Boolean(active?.backImageUrl);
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
  const sizeLabel =
    selectedSize && active?.sizes.includes(selectedSize)
      ? selectedSize
      : (active?.sizes[0] ?? null);

  const openDetail = useCallback(() => {
    syncDetailOptions(selectedIndex);
    detailOpenRef.current = true;
    setDetailOpen(true);
  }, [selectedIndex, syncDetailOptions]);

  const closeDetail = useCallback(() => {
    detailOpenRef.current = false;
    setDetailOpen(false);
    setViewFace("front");
    setSelectedColor(null);
    setSelectedSize(null);
  }, []);

  const goDetailNeighbor = useCallback(
    (direction: 1 | -1) => {
      if (!emblaApi || products.length === 0) return;
      if (direction > 0) emblaApi.scrollNext();
      else emblaApi.scrollPrev();
      // Options sync via selectedIndex effect after Embla settles
    },
    [emblaApi, products.length],
  );

  const handleSlideActivate = useCallback(
    (index: number) => {
      if (!emblaApi || detailOpen) return;
      if (index === emblaApi.selectedScrollSnap()) {
        openDetail();
        return;
      }
      emblaApi.scrollTo(index);
    },
    [detailOpen, emblaApi, openDetail],
  );

  const onPointerDownSlide = useCallback((event: ReactPointerEvent) => {
    pointerStart.current = { x: event.clientX, y: event.clientY };
  }, []);

  const onPointerUpSlide = useCallback(
    (index: number, event: ReactPointerEvent) => {
      const start = pointerStart.current;
      pointerStart.current = null;
      if (!start || detailOpen) return;
      const moved =
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8;
      if (moved) return;
      handleSlideActivate(index);
    },
    [detailOpen, handleSlideActivate],
  );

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

      if (detailOpen) {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          goDetailNeighbor(1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          goDetailNeighbor(-1);
        }
        return;
      }

      if (!emblaApi) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        emblaApi.scrollNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        emblaApi.scrollPrev();
      } else if (event.key === "Enter") {
        event.preventDefault();
        openDetail();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    closeDetail,
    detailOpen,
    emblaApi,
    goDetailNeighbor,
    openDetail,
  ]);

  if (products.length === 0) return null;

  const detailLine =
    viewFace === "back"
      ? active.backDetail || active.subtitle
      : [active.subtitle, colorLabel].filter(Boolean).join(" · ");

  const pdpHref = (() => {
    const params = new URLSearchParams();
    if (colorLabel) params.set("color", colorLabel);
    if (sizeLabel) params.set("size", sizeLabel);
    const query = params.toString();
    return query
      ? `/producto/${active.slug}?${query}`
      : `/producto/${active.slug}`;
  })();

  const faceTabs: FaceView[] = hasBack
    ? ["front", "side", "back"]
    : ["front", "side"];

  return (
    <section
      ref={rootRef}
      aria-labelledby={labelId}
      tabIndex={0}
      className="relative isolate overflow-hidden bg-[#f3f2ef] outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/40 focus-visible:ring-offset-2"
    >
      <div className="mx-auto flex min-h-[min(88vh,720px)] max-w-[100vw] flex-col px-4 pb-10 pt-10 sm:px-6 sm:pb-12 sm:pt-12">
        <p
          id={labelId}
          className={cn(
            "text-center text-[11px] font-medium tracking-[0.22em] text-neutral-500 uppercase transition-opacity duration-300 sm:text-xs",
            detailOpen ? "opacity-25" : "opacity-100",
          )}
        >
          {eyebrow}
        </p>

        <div className="relative mt-8 flex flex-1 flex-col sm:mt-10">
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-[1.65rem] right-0 left-0 z-30 h-px bg-neutral-400/80 transition-opacity duration-300 sm:top-[1.85rem]",
              detailOpen ? "opacity-20" : "opacity-100",
            )}
          />

          <div
            className={cn(
              "transition-[opacity,filter] duration-300",
              // Hangar open: dim others ~0.1, keep rail ambient behind focus
              detailOpen
                ? "pointer-events-none opacity-[0.1] blur-[1px]"
                : "opacity-100",
            )}
            aria-hidden={detailOpen}
          >
            <div
              className="overflow-hidden [perspective:1280px]"
              ref={emblaRef}
            >
              <div className="flex touch-pan-y [transform-style:preserve-3d]">
                {products.map((product, index) => {
                  const isSelected = index === selectedIndex;
                  const opacity = slideOpacity[index] ?? (isSelected ? 1 : 0.4);
                  const offset = loopOffset(
                    index,
                    selectedIndex,
                    products.length,
                  );
                  const faceFront =
                    isSelected ||
                    hoveredIndex === index ||
                    Boolean(reduceMotion);
                  const rotateY = sideTiltDeg(offset, faceFront);
                  const rotateZ = reduceMotion
                    ? 0
                    : neighborSwing(offset, faceFront);
                  const packX =
                    faceFront || offset === 0
                      ? 0
                      : offset < 0
                        ? PACK_X_PCT
                        : -PACK_X_PCT;
                  const origin =
                    offset < 0 ? "100% 18%" : offset > 0 ? "0% 18%" : "50% 18%";
                  return (
                    <div
                      key={product.id}
                      className={cn(
                        // Dense Hangar spacing (~0.36m metaphor via narrow basis)
                        "relative min-w-0 shrink-0 grow-0 basis-[48%] px-0 sm:basis-[30%] md:basis-[20%] lg:basis-[14.5%]",
                        isSelected ? "z-20" : "z-0",
                      )}
                      style={{ transformStyle: "preserve-3d" }}
                    >
                      <motion.button
                        type="button"
                        aria-label={
                          isSelected
                            ? `Ver detalle de ${product.name}`
                            : `Centrar ${product.name}`
                        }
                        aria-current={isSelected ? "true" : undefined}
                        onPointerDown={onPointerDownSlide}
                        onPointerUp={(event) => onPointerUpSlide(index, event)}
                        onPointerEnter={() => setHoveredIndex(index)}
                        onPointerLeave={() =>
                          setHoveredIndex((current) =>
                            current === index ? null : current,
                          )
                        }
                        onClick={(event) => {
                          if (event.detail === 0) handleSlideActivate(index);
                        }}
                        className="group w-full cursor-grab border-0 bg-transparent p-0 text-left outline-none focus:outline-none focus-visible:outline-none active:cursor-grabbing"
                        animate={
                          reduceMotion
                            ? {
                                opacity: faceFront
                                  ? Math.max(opacity, 0.92)
                                  : opacity,
                                rotateY: 0,
                                rotateZ: 0,
                                x: "0%",
                              }
                            : {
                                opacity: faceFront
                                  ? Math.max(opacity, 0.92)
                                  : opacity,
                                rotateY,
                                rotateZ,
                                x: `${packX}%`,
                              }
                        }
                        transition={FLIP_SPRING}
                        style={{ transformOrigin: origin }}
                      >
                        {isSelected && !detailOpen ? (
                          <motion.div
                            layoutId={`rail-garment-${product.id}`}
                            transition={reduceMotion ? { duration: 0 } : SPRING}
                          >
                            <GarmentVisual
                              product={product}
                              face="front"
                              priority={index < 3}
                              showPriceTag
                            />
                          </motion.div>
                        ) : (
                          <GarmentVisual
                            product={product}
                            face="front"
                            priority={index < 2}
                            showPriceTag={isSelected}
                          />
                        )}
                      </motion.button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div
            className={cn(
              "mt-auto flex flex-col items-center pt-8 transition-opacity duration-300",
              detailOpen ? "pointer-events-none opacity-0" : "opacity-100",
            )}
          >
            <div className="relative h-8 w-full max-w-md text-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={active.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={FADE}
                  className="absolute inset-0 text-base font-medium tracking-tight text-neutral-900 sm:text-lg"
                >
                  {active.name}
                </motion.p>
              </AnimatePresence>
            </div>
            <Link
              href={ctaHref}
              className="mt-5 inline-flex items-center justify-center rounded-full border border-neutral-300/90 bg-[#e8e6e1] px-6 py-2.5 text-sm font-medium text-neutral-900 transition-colors hover:bg-[#dedad3]"
            >
              {ctaLabel}
            </Link>
          </div>

          <AnimatePresence>
            {detailOpen ? (
              <motion.div
                key="rail-detail"
                className="absolute inset-0 z-50 flex flex-col items-center justify-center px-4"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0 }}
                transition={FADE}
              >
                <button
                  type="button"
                  onClick={closeDetail}
                  className="absolute top-0 left-0 z-10 text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
                >
                  ← Volver
                </button>

                <div className="relative z-10 mb-3 flex items-center gap-3 text-xs tracking-[0.18em] text-neutral-500 tabular-nums">
                  <button
                    type="button"
                    aria-label="Prenda anterior"
                    onClick={() => goDetailNeighbor(-1)}
                    className="rounded px-1 py-0.5 hover:text-neutral-800"
                  >
                    ←
                  </button>
                  <span>{formatCounter(selectedIndex, products.length)}</span>
                  <button
                    type="button"
                    aria-label="Prenda siguiente"
                    onClick={() => goDetailNeighbor(1)}
                    className="rounded px-1 py-0.5 hover:text-neutral-800"
                  >
                    →
                  </button>
                </div>

                <motion.div
                  layoutId={`rail-garment-${active.id}`}
                  transition={reduceMotion ? { duration: 0 } : SPRING}
                  className="relative z-10 w-full max-w-[16rem] sm:max-w-[18rem]"
                >
                  <GarmentVisual
                    product={active}
                    face={viewFace}
                    priority
                    tintHex={viewFace !== "back" ? detailTint : null}
                    showBadge={false}
                  />
                </motion.div>

                <div className="relative z-10 mt-5 w-full max-w-md text-center">
                  <p className="text-[11px] font-medium tracking-[0.2em] text-neutral-500 uppercase">
                    {active.kind}
                  </p>
                  <h3 className="mt-1 text-xl font-semibold tracking-tight text-neutral-900 sm:text-2xl">
                    {active.name}
                  </h3>
                  {active.price > 0 ? (
                    <p className="mt-1 text-sm font-medium text-neutral-800">
                      {formatPrice(active.price)}
                    </p>
                  ) : null}
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={`${active.id}-${viewFace}-${colorLabel ?? ""}`}
                      initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0 }}
                      transition={FADE}
                      className="mt-2 text-sm leading-relaxed text-neutral-600"
                    >
                      {detailLine}
                    </motion.p>
                  </AnimatePresence>

                  <SizeOptions
                    sizes={active.sizes}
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
                    className="mt-5 flex items-center justify-center gap-5 text-sm tracking-wide text-neutral-500"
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

                  <Link
                    href={pdpHref}
                    className="mt-6 inline-flex items-center justify-center rounded-full border border-neutral-300/90 bg-[#e8e6e1] px-6 py-2.5 text-sm font-medium text-neutral-900 transition-colors hover:bg-[#dedad3]"
                  >
                    {ctaLabel}
                  </Link>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
