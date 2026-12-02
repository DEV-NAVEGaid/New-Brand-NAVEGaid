// Shared section decoration: the scattered dot field and the corner squares used by the
// CTA and the themes banner.

// Dot-field accent layers. Two offset grids of different
// pitch read as scattered noise once masked into soft patches.
const DOT_FINE =
  "radial-gradient(circle, rgba(20,20,20,0.45) 1px, transparent 1.4px)";
const DOT_COARSE =
  "radial-gradient(circle, rgba(20,20,20,0.3) 1.2px, transparent 1.6px)";
const DOT_MASK_FINE = [
  "radial-gradient(ellipse 55% 38% at 50% 100%, #000 25%, transparent 72%)",
  "radial-gradient(ellipse 14% 30% at 82% 62%, #000 10%, transparent 70%)",
  "radial-gradient(ellipse 8% 6% at 52% 12%, #000 20%, transparent 80%)",
].join(", ");
const DOT_MASK_COARSE = [
  "radial-gradient(ellipse 70% 30% at 45% 105%, #000 20%, transparent 70%)",
  "radial-gradient(ellipse 10% 22% at 18% 78%, #000 10%, transparent 75%)",
  "radial-gradient(ellipse 12% 35% at 86% 45%, #000 5%, transparent 70%)",
].join(", ");

export function CornerSquares({ className }: { className: string }) {
  return (
    <>
      <span aria-hidden className={`absolute top-0 left-0 ${className}`} />
      <span aria-hidden className={`absolute top-0 right-0 ${className}`} />
      <span aria-hidden className={`absolute bottom-0 left-0 ${className}`} />
      <span aria-hidden className={`absolute bottom-0 right-0 ${className}`} />
    </>
  );
}

/** Dot accents plus small squares in the section's corners. Place inside a `relative overflow-hidden` section. */
export function SectionDotField() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: DOT_FINE,
          backgroundSize: "13px 13px",
          maskImage: DOT_MASK_FINE,
          WebkitMaskImage: DOT_MASK_FINE,
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: DOT_COARSE,
          backgroundSize: "21px 21px",
          backgroundPosition: "7px 5px",
          maskImage: DOT_MASK_COARSE,
          WebkitMaskImage: DOT_MASK_COARSE,
        }}
      />
      <div className="absolute inset-3 sm:inset-4">
        <CornerSquares className="size-2 bg-black/15" />
      </div>
    </div>
  );
}

/** Small black squares on a card's corners, sitting just outside its edge. Place inside a `relative` wrapper. */
export function CardCornerSquares() {
  return (
    <div aria-hidden className="pointer-events-none absolute -inset-[3px] z-20">
      <CornerSquares className="size-1.5 bg-black" />
    </div>
  );
}
