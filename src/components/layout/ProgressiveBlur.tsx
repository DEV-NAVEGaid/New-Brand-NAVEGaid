// Progressive blur: content under it softens gradually toward one edge instead of
// being cut off. Six stacked backdrop-blur layers, each twice as strong as the last
// (1px → 32px). Each layer's mask shows only its own 25% band, shifted 12.5% per
// layer, so the bands overlap and the blur ramps up with no visible seams.
// Fills its positioned parent; `edge` is the side where the blur is strongest.
type Edge = "top" | "bottom";

function layers(edge: Edge) {
  const dir = edge === "bottom" ? "to bottom" : "to top";
  return [1, 2, 4, 8, 16, 32].map((blur, i) => {
    const start = 12.5 * (i + 1);
    const stops =
      i === 5
        ? `transparent ${start}%, black ${start + 12.5}%, black 100%`
        : `transparent ${start}%, black ${start + 12.5}%, black ${start + 25}%, transparent ${start + 37.5}%`;
    return { blur, mask: `linear-gradient(${dir}, ${stops})` };
  });
}

const LAYERS: Record<Edge, ReturnType<typeof layers>> = {
  top: layers("top"),
  bottom: layers("bottom"),
};

export default function ProgressiveBlur({
  edge,
  className = "",
}: {
  edge: Edge;
  className?: string;
}) {
  return (
    <div aria-hidden className={`pointer-events-none ${className}`}>
      {LAYERS[edge].map(({ blur, mask }) => (
        <div
          key={blur}
          className="absolute inset-0"
          style={{
            backdropFilter: `blur(${blur}px)`,
            WebkitBackdropFilter: `blur(${blur}px)`,
            maskImage: mask,
            WebkitMaskImage: mask,
          }}
        />
      ))}
    </div>
  );
}
