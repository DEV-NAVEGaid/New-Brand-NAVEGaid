import { portfolioProjects } from '@/lib/data/projects';
import { workGalleryProjects } from '@/lib/data/projects';
import { testimonials } from '@/lib/data/testimonials';
import { blogPosts } from '@/lib/data/blog';

const BASE_URL = 'https://www.navegaid.com';
const locales = ['en', 'de'];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface ImageEntry {
  loc: string;
}

interface PageImages {
  pageUrl: string;
  images: ImageEntry[];
}

function imageEntry(path: string): ImageEntry {
  return {
    loc: `${BASE_URL}${path}`,
  };
}

function isSvg(path: string): boolean {
  return path.toLowerCase().endsWith('.svg');
}

function getUniqueImages(images: ImageEntry[]): ImageEntry[] {
  const seen = new Set<string>();
  return images.filter((img) => {
    if (seen.has(img.loc)) return false;
    seen.add(img.loc);
    return true;
  });
}

function getPageImages(): PageImages[] {
  const pages: PageImages[] = [];

  // Home page images
  const homeImages: ImageEntry[] = [
    // Portfolio screenshots
    ...portfolioProjects.filter((p) => p.image).map((p) => imageEntry(p.image!)),
    // Desktop screenshots
    ...workGalleryProjects.filter((p) => p.image).map((p) => imageEntry(p.image!)),
    // Client logos (non-SVG only)
    ...testimonials
      .filter((t) => t.logo && !isSvg(t.logo))
      .map((t) => imageEntry(t.logo!)),
  ];

  for (const locale of locales) {
    pages.push({
      pageUrl: `${BASE_URL}/${locale}`,
      images: getUniqueImages(homeImages),
    });
  }

  // Testimonials page images
  const testimonialImages: ImageEntry[] = [
    // Avatars
    ...testimonials
      .filter((t) => t.avatarImage)
      .map((t) => imageEntry(t.avatarImage!)),
    // Website screenshots
    ...testimonials
      .filter((t) => t.websiteScreenshot)
      .map((t) => imageEntry(t.websiteScreenshot!)),
    // Logos (non-SVG)
    ...testimonials
      .filter((t) => t.logo && !isSvg(t.logo))
      .map((t) => imageEntry(t.logo!)),
    // Stats pictures
    imageEntry('/stats-picture/navegaid-ecommerce-stores-launched-stat.webp'),
    imageEntry('/stats-picture/navegaid-ecommerce-revenue-growth-stat.webp'),
    imageEntry('/stats-picture/navegaid-client-retention-rate-stat.webp'),
    imageEntry('/stats-picture/navegaid-client-satisfaction-score-stat.webp'),
  ];

  for (const locale of locales) {
    pages.push({
      pageUrl: `${BASE_URL}/${locale}/testimonials`,
      images: getUniqueImages(testimonialImages),
    });
  }

  // About page images
  const aboutImages: ImageEntry[] = [
    // Team individual photos
    imageEntry('/Pictures/team-photos/navegaid-ceo-founder-henry-profile.webp'),
    imageEntry(
      '/Pictures/team-photos/navegaid-client-success-manager-sofiyah.webp',
    ),
    imageEntry(
      '/Pictures/team-photos/navegaid-marketing-specialist-serena.webp',
    ),
    imageEntry(
      '/Pictures/team-photos/navegaid-project-app-manager-meidian.webp',
    ),
    imageEntry('/Pictures/team-photos/navegaid-developer-auzan-profile.webp'),
    imageEntry('/Pictures/team-photos/navegaid-ui-ux-designer-alfionina.webp'),
    imageEntry('/Pictures/team-photos/navegaid-developer-anindya-profile.webp'),
    // Team group photos
    imageEntry('/navegaid-shopify-plus-team-meeting.jpg'),
    imageEntry('/Pictures/navegaid-ecommerce-experts-team.webp'),
    imageEntry('/Pictures/navegaid-shopify-partner-team-photo.webp'),
    imageEntry('/Pictures/navegaid-web-development-team-photo.webp'),
    imageEntry('/Pictures/navegaid-shopify-plus-experts.webp'),
    imageEntry('/Pictures/navegaid-ecommerce-web-development-team.webp'),
    imageEntry('/Pictures/navegaid-ecommerce-consultation-team.webp'),
  ];

  for (const locale of locales) {
    pages.push({
      pageUrl: `${BASE_URL}/${locale}/about`,
      images: aboutImages,
    });
  }

  // Blog post cover images
  for (const post of blogPosts) {
    if (!post.coverImage) continue;
    for (const locale of post.locales ?? locales) {
      pages.push({
        pageUrl: `${BASE_URL}/${locale}/blog/${post.slug}`,
        images: [imageEntry(post.coverImage)],
      });
    }
  }

  return pages;
}

export async function GET() {
  const pageImages = getPageImages();

  const urls = pageImages
    .map((page) => {
      const imageEntries = page.images
        .map(
          (img) => `    <image:image>
      <image:loc>${escapeXml(img.loc)}</image:loc>
    </image:image>`,
        )
        .join('\n');

      return `  <url>
    <loc>${escapeXml(page.pageUrl)}</loc>
${imageEntries}
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
}
