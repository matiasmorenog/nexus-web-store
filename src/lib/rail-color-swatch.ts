/** Map storefront variant color labels → swatch hex (Spanish Goat demo + common). */
const COLOR_HEX: Record<string, string> = {
  Negro: "#171717",
  Gris: "#9ca3af",
  "Gris oscuro": "#4b5563",
  "Gris jaspeado": "#a8a29e",
  Blanco: "#f5f5f4",
  "Blanco roto": "#fafaf9",
  Crema: "#e7e0d4",
  Rosa: "#f9a8d4",
  "Rosa palo": "#e8b4b8",
  Coral: "#fb7185",
  Lavanda: "#c4b5fd",
  Lila: "#c084fc",
  Verde: "#166534",
  "Verde oliva": "#556b2f",
  "Verde militar": "#3f6212",
  Azul: "#1d4ed8",
  "Azul marino": "#1e3a5f",
  Borgoña: "#7f1d1d",
  Rojo: "#b91c1c",
  Terracota: "#c2410c",
  Arena: "#d6c3a5",
  Nude: "#e8d5c4",
};

export type RailColorOption = {
  label: string;
  hex: string;
  /** First variant image for this color (catalog fallback in detail). */
  imageUrl: string | null;
};

export function railColorHex(label: string): string {
  const direct = COLOR_HEX[label];
  if (direct) return direct;
  const lower = label.trim().toLowerCase();
  const match = Object.entries(COLOR_HEX).find(
    ([key]) => key.toLowerCase() === lower,
  );
  return match?.[1] ?? "#a3a3a3";
}

export function buildRailColorOptions(
  variants: { color: string; imageUrl: string | null; stock: number }[],
): RailColorOption[] {
  const byColor = new Map<string, RailColorOption>();
  for (const variant of variants) {
    const label = variant.color.trim();
    if (!label) continue;
    const existing = byColor.get(label);
    if (!existing) {
      byColor.set(label, {
        label,
        hex: railColorHex(label),
        imageUrl: variant.imageUrl || null,
      });
      continue;
    }
    if (!existing.imageUrl && variant.imageUrl) {
      existing.imageUrl = variant.imageUrl;
    }
  }
  return [...byColor.values()];
}
