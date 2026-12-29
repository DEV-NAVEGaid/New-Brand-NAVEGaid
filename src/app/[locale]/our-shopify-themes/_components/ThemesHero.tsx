import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ShopifyTheme, ThemeScreenshot } from "@/lib/schemas/shopifyTheme";

// Tiles are 391 × 220 (the Figma frame). A tall full-page screenshot yields several
// tiles, each cropped at a different scroll position.
const TILE_RATIO = 391 / 220;
const MAX_CROPS_PER_IMAGE = 3;
// Each column needs enough tiles to stay taller than the 683px frame while it scrolls.
const MIN_TILES_PER_COLUMN = 5;

interface Tile {
  image: ThemeScreenshot;
  /** Vertical position of the crop, in % of the tile height (0 = top of the page). */
  offset: number;
}

/** Spreads up to MAX_CROPS_PER_IMAGE crops evenly from the top to the bottom of the screenshot. */
function cropsOf(image: ThemeScreenshot): Tile[] {
  // How many tile heights the image is tall at tile width.
  const heightInTiles = (image.height / image.width) * TILE_RATIO;
  const room = Math.max(0, heightInTiles - 1);
  const count = room < 0.5 ? 1 : Math.min(MAX_CROPS_PER_IMAGE, Math.floor(heightInTiles));
  return Array.from({ length: count }, (_, i) => ({
    image,
    offset: count === 1 ? 0 : -((room * i) / (count - 1)) * 100,
  }));
}

/** Two columns of tiles from the published themes' homepage and product page screenshots. */
function buildColumns(themes: ShopifyTheme[]): [Tile[], Tile[]] {
  const tiles = themes.flatMap((theme) => [...cropsOf(theme.homeImage), ...cropsOf(theme.productImage)]);
  const columns: [Tile[], Tile[]] = [[], []];
  tiles.forEach((tile, i) => columns[i % 2].push(tile));
  // A small catalog repeats its tiles so both columns still fill the frame.
  return columns.map((column, c) => {
    const source = column.length ? column : columns[1 - c];
    if (!source.length) return [];
    const filled = [...source];
    while (filled.length < MIN_TILES_PER_COLUMN) filled.push(source[filled.length % source.length]);
    return filled;
  }) as [Tile[], Tile[]];
}

function CollageTile({ image, offset }: Tile) {
  return (
    <div className="relative aspect-[391/220] w-full shrink-0 overflow-hidden rounded-xs transition-[transform,box-shadow] duration-300 ease-out hover:z-10 hover:scale-[1.04] hover:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.35)] motion-reduce:transition-none motion-reduce:hover:scale-100">
      <Image
        src={image.src}
        alt=""
        width={image.width}
        height={image.height}
        sizes="(min-width: 1024px) 400px, 50vw"
        className="absolute left-0 h-auto w-full max-w-none"
        style={{ top: `${offset}%` }}
      />
    </div>
  );
}

// The track renders its tiles twice and loops at -50%, so the seam never shows.
// Spacing is bottom padding (not gap) so both halves are exactly the same height.
// No overflow clip here: a hovered tile grows a few px past the column edge (the collage frame still clips).
function CollageColumn({ tiles, className }: { tiles: Tile[]; className: string }) {
  return (
    <div className="min-w-0 flex-1">
      <div
        className={`flex flex-col will-change-transform group-hover:[animation-play-state:paused] motion-reduce:animate-none ${className}`}
      >
        {[...tiles, ...tiles].map((tile, i) => (
          <div key={i} className="pb-2 lg:pb-3">
            <CollageTile {...tile} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ThemesHero({ themes }: { themes: ShopifyTheme[] }) {
  const t = useTranslations("OurShopifyThemes.hero");
  const [left, right] = buildColumns(themes);
  // Without themes there is no collage: the text takes the full width instead of leaving half the hero empty.
  const hasCollage = left.length > 0;

  return (
    <section className="relative overflow-hidden bg-white px-3 sm:px-5 pb-12 pt-28 lg:px-0 lg:pb-0 lg:pt-24">
      <div className={`flex flex-col gap-7 lg:relative lg:mx-auto lg:block lg:max-w-[1440px] ${hasCollage ? "lg:h-[683px]" : "lg:px-16 lg:py-20"}`}>
        {/* Introduction */}
        <div className={`flex flex-col items-start gap-4 lg:gap-3 ${hasCollage ? "lg:absolute lg:left-16 lg:top-1/2 lg:z-10 lg:w-[calc(44.6%-88px)] lg:max-w-[541px] lg:-translate-y-1/2" : "lg:max-w-3xl"}`}>
          <div className="flex items-center gap-1 rounded-xs bg-[#f4ffdf] px-3 py-1.5 font-geist text-[10px] font-bold text-[#5e8e3e] lg:tracking-[0.1px]">
            <span>{t("badgeBefore")}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/our-shopify-themes/shopify.svg" alt="Shopify" width={16} height={16} />
            <span>{t("badgeAfter")}</span>
          </div>
          <div className="flex flex-col gap-4 lg:gap-2">
            <h1 className="font-outfit text-[34px] font-light leading-[1.2] tracking-[-0.68px] text-[#111] lg:text-[48px] lg:leading-[1.26] lg:tracking-[0.48px] lg:text-black">
              {t("title")}
            </h1>
            <p className="section-desc font-geist text-[#636262] lg:tracking-[0.16px]">
              {t("subtitle")}
            </p>
          </div>
        </div>

        {/* Theme collage — columns scroll forever in opposite directions; hover pauses them.
            Hidden until at least one theme is published. */}
        {hasCollage && (
        <div
          aria-hidden
          className="group relative flex h-[500px] gap-2 overflow-hidden lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[55.4%] lg:gap-3"
        >
          <CollageColumn tiles={left} className="animate-scroll-up [animation-duration:55s]" />
          <CollageColumn tiles={right} className="animate-scroll-down [animation-duration:70s]" />

          {/* Fade the collage into the page at the top and bottom */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-t from-white/0 to-white to-70% lg:h-[200px]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-white/0 to-white to-70% lg:h-[200px]" />
        </div>
        )}
      </div>
    </section>
  );
}
