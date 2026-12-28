/**
 * Content decay: compare each page's Search Console numbers for the latest
 * 28 days with the 28 days before, and flag the pages that are slipping.
 * Feeds the quarterly content refresh (docs/seo/reports/content-refresh-process.md).
 */

export const DECAY_HEADER = [
  "Page", "Clicks Now", "Clicks Before", "Impressions Now", "Impressions Before",
  "Impressions Change %", "Position Now", "Position Before", "Flag",
];

// ponytail: fixed thresholds sized for a site with ~700 impressions a quarter;
// raise MIN_IMPRESSIONS once traffic grows so noise doesn't flag every page.
const MIN_IMPRESSIONS = 20;
const IMPRESSION_DROP = -30;
const POSITION_DROP = 3;
const MIN_CLICKS = 5;

/** Rows are Search Analytics rows for dimensions ["page"]. A page missing from
 * `current` but present in `previous` lost all its impressions, so it is kept. */
export function decayRows(current, previous) {
  const now = new Map(current.map((row) => [row.keys[0], row]));
  const before = new Map(previous.map((row) => [row.keys[0], row]));
  const pages = new Set([...now.keys(), ...before.keys()]);

  return [...pages]
    .map((page) => {
      const a = now.get(page) ?? { clicks: 0, impressions: 0 };
      const b = before.get(page) ?? { clicks: 0, impressions: 0 };
      const change = b.impressions ? Math.round(((a.impressions - b.impressions) / b.impressions) * 100) : null;
      const flags = [];
      if (b.impressions >= MIN_IMPRESSIONS && change !== null && change <= IMPRESSION_DROP) flags.push("impressions down");
      // Average position on a handful of impressions swings wildly, so both windows need real data.
      const enoughData = a.impressions >= MIN_IMPRESSIONS && b.impressions >= MIN_IMPRESSIONS;
      if (enoughData && a.position - b.position >= POSITION_DROP) flags.push("position down");
      if (b.clicks >= MIN_CLICKS && a.clicks <= b.clicks / 2) flags.push("clicks halved");
      return [
        page, a.clicks, b.clicks, a.impressions, b.impressions, change ?? "",
        a.position ? a.position.toFixed(1) : "", b.position ? b.position.toFixed(1) : "",
        flags.join("; "),
      ];
    })
    .sort((x, y) => (y[8] ? 1 : 0) - (x[8] ? 1 : 0) || y[4] - x[4]);
}
