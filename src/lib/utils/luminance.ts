const COLOR = /\b(rgba?|lab|lch|oklab|oklch|color)\(([^()]+)\)/;

/**
 * Relative luminance (0–1) of the first colour in a computed style, or null if there is none or
 * it is see-through. Browsers report Tailwind's colours as lab() or oklch(), not only rgb().
 */
export function parseLuminance(css: string): number | null {
  const match = css.match(COLOR);
  if (!match) return null;
  const [, format, body] = match;
  const parts = body.split(/[\s,/]+/).filter((part) => part && !/^[a-z]/i.test(part));
  const number = (part: string) => (part.endsWith("%") ? parseFloat(part) / 100 : parseFloat(part));
  if (parts[3] !== undefined && number(parts[3]) < 0.5) return null;

  // Lightness alone gives the luminance in the Lab spaces.
  if (format === "lab" || format === "lch") return ((parseFloat(parts[0]) + 16) / 116) ** 3;
  if (format === "oklab" || format === "oklch") return number(parts[0]) ** 3;

  const [r, g, b] = parts.slice(0, 3).map((part) => {
    const channel = format === "color" || part.endsWith("%") ? number(part) : number(part) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
