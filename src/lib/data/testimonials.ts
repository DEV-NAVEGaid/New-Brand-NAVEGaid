// Testimonial data types and utilities

export interface Testimonial {
  id: number | string;
  quote: string;
  authorName: string;
  authorRole: string;
  authorInitials: string;
  avatarImage?: string;
  logo?: string;
  logoBg?: string;
  websiteScreenshot?: string;
  rating: number;
}

// All testimonials data - Real client testimonials
export const testimonials: Testimonial[] = [
  {
    id: 1,
    quote:
      "NAVEGaid implemented our WIX website, including the CMS architecture, in a highly structured manner with a strong focus on quality. The clear and clean setup allows us to implement changes and extensions efficiently and independently without technical hurdles. Additional adjustments and feature enhancements were always implemented flexibly, solution-oriented, and smoothly. The collaboration was professional, timely, transparent, and pleasantly pragmatic throughout—characterized by quick response times, high reliability, and an excellent understanding of our requirements.",
    authorName: "Marjan",
    authorRole: "Premlist",
    authorInitials: "M",
    avatarImage: "/avatars/premlist-client-testimonial-avatar-1.webp",
    logo: "/website-logo/premlist-ecommerce-client-logo.webp",
    rating: 5,
  },
  {
    id: 2,
    quote:
      "Working with Henry was outstanding in every respect. He delivered the websites for both of my companies at a level you rarely come across. For him, a project is never finished until every single detail is right. Quality is not a promise for Henry—it is the standard. His precision, high standards, and consistency are evident throughout the entire project. What truly sets him apart is how he actively and strategically applies his years of expertise. He thinks ahead, anticipates challenges, and delivers solutions before problems even arise. This combination of technical expertise, design sensibility, and entrepreneurial thinking makes all the difference. In short: anyone looking for a partner who takes ownership, thinks proactively, and delivers real results is in the right place with Henry. A clear recommendation.",
    authorName: "Semir",
    authorRole: "Atelier Of Faith & MR. ZEITARBEIT",
    authorInitials: "S",
    avatarImage: "/avatars/atelier-of-faith-client-testimonial-avatar-1.webp",
    logo: "/website-logo/atelier-of-faith-ecommerce-client-logo.webp",
    rating: 5,
  },
  {
    id: 3,
    quote:
      "Henry and his team are a pleasure to work with. Henry quickly understands needs, offers great suggestions and consistently delivers above expectations. They can execute basic to more complex webapps. We would highly recommend Henry and his team for web development.",
    authorName: "Ajintha",
    authorRole: "Galeri",
    authorInitials: "A",
    avatarImage: "/avatars/galeri-labs-client-testimonial-avatar-1.webp",
    logo: "/website-logo/galeri-labs-ecommerce-client-logo.webp",
    websiteScreenshot: "/website-screenshot-for-testimonial-page/galeri-labs-ecommerce-case-study.webp",
    rating: 5,
  },
  {
    id: 5,
    quote:
      "Working with Henry has been an amazing experience. As a new e-commerce business owner, he not only executed my vision but brought creative ideas to the table that truly elevated our website, all while delivering incredibly fast. He's reliable, talented, and an absolute pleasure to work with! I can't recommend him enough.",
    authorName: "Danielle",
    authorRole: "SOL Eyewear",
    authorInitials: "D",
    avatarImage: "/avatars/sol-eyewear-client-testimonial-avatar-1.webp",
    logo: "/website-logo/sol-eyewear-shopify-client-logo.avif",
    logoBg: "white",
    websiteScreenshot: "/website-screenshot-for-testimonial-page/sol-eyewear-ecommerce-case-study.webp",
    rating: 5,
  },
  {
    id: 6,
    quote:
      "Working with NAVEGaid on the development of my online store was an outstanding experience. The collaboration with CEO Henry is straightforward, professional, and built on a true partnership. If you are looking for an expert in e-commerce development and web shop solutions, NAVEGaid is the perfect choice. Great team, top-tier service, and communication that truly makes a difference!",
    authorName: "Volker",
    authorRole: "Lieferbiene",
    authorInitials: "V",
    avatarImage: "/avatars/lieferbiene-client-testimonial-avatar-1.webp",
    logo: "/website-logo/lieferbiene-ecommerce-client-logo.avif",
    rating: 5,
  },
  {
    id: 7,
    quote:
      "NAVEGaid implemented our WIX website, including the CMS architecture, in a highly structured manner with a strong focus on quality. The clear and clean setup allows us to implement changes and extensions efficiently and independently without technical hurdles. Additional adjustments and feature enhancements were always implemented flexibly, solution-oriented, and smoothly. The collaboration was professional, timely, transparent, and pleasantly pragmatic throughout—characterized by quick response times, high reliability, and an excellent understanding of our requirements.",
    authorName: "Marjan",
    authorRole: "Premlist",
    authorInitials: "M",
    avatarImage: "/avatars/premlist-client-testimonial-avatar-2.webp",
    logo: "/website-logo/premlist-ecommerce-client-logo.webp",
    rating: 5,
  },
  {
    id: 8,
    quote:
      "Working with Henry was outstanding in every respect. He delivered the websites for both of my companies at a level you rarely come across. For him, a project is never finished until every single detail is right. Quality is not a promise for Henry—it is the standard. His precision, high standards, and consistency are evident throughout the entire project. What truly sets him apart is how he actively and strategically applies his years of expertise. He thinks ahead, anticipates challenges, and delivers solutions before problems even arise. This combination of technical expertise, design sensibility, and entrepreneurial thinking makes all the difference.",
    authorName: "Semir",
    authorRole: "Atelier Of Faith & MR. ZEITARBEIT",
    authorInitials: "S",
    avatarImage: "/avatars/atelier-of-faith-client-testimonial-avatar-2.webp",
    logo: "/website-logo/atelier-of-faith-ecommerce-client-logo.webp",
    rating: 5,
  },
  {
    id: 9,
    quote:
      "Henry and his team are a pleasure to work with. Henry quickly understands needs, offers great suggestions and consistently delivers above expectations. They can execute basic to more complex webapps. We would highly recommend Henry and his team for web development.",
    authorName: "Ajintha",
    authorRole: "Galeri",
    authorInitials: "A",
    avatarImage: "/avatars/galeri-labs-client-testimonial-avatar-2.webp",
    logo: "/website-logo/galeri-labs-ecommerce-client-logo.webp",
    rating: 5,
  },
  {
    id: 11,
    quote:
      "Working with Henry has been an amazing experience. As a new e-commerce business owner, he not only executed my vision but brought creative ideas to the table that truly elevated our website, all while delivering incredibly fast. He's reliable, talented, and an absolute pleasure to work with! I can't recommend him enough.",
    authorName: "Danielle",
    authorRole: "SOL Eyewear",
    authorInitials: "D",
    avatarImage: "/avatars/sol-eyewear-client-testimonial-avatar-2.webp",
    logo: "/website-logo/sol-eyewear-shopify-client-logo.avif",
    logoBg: "white",
    rating: 5,
  },
  {
    id: 12,
    quote:
      "Working with NAVEGaid on the development of my online store was an outstanding experience. The collaboration with CEO Henry is straightforward, professional, and built on a true partnership. If you are looking for an expert in e-commerce development and web shop solutions, NAVEGaid is the perfect choice. Great team, top-tier service, and communication that truly makes a difference!",
    authorName: "Volker",
    authorRole: "Lieferbiene",
    authorInitials: "V",
    avatarImage: "/avatars/lieferbiene-client-testimonial-avatar-2.webp",
    logo: "/website-logo/lieferbiene-ecommerce-client-logo.avif",
    rating: 5,
  },
];

/**
 * Distributes testimonials into multiple columns for vertical scrolling
 * @param items - Array of testimonials to distribute
 * @param columnCount - Number of columns (1, 2, or 3)
 * @param cloneCount - Number of times to clone for seamless loop (default 3x)
 * @returns Object with column1, column2, column3 arrays (duplicated for seamless loop)
 */
export function distributeTestimonials(
  items: Testimonial[],
  columnCount: 1 | 2 | 3 = 3,
  cloneCount: number = 3,
) {
  // Initialize columns
  const columns: Testimonial[][] = Array.from(
    { length: columnCount },
    () => [],
  );

  // Distribute items round-robin
  items.forEach((item, index) => {
    const columnIndex = index % columnCount;
    columns[columnIndex].push(item);
  });

  // Duplicate each column for seamless infinite loop with unique keys
  const duplicatedColumns = columns.map((col) => {
    const duplicated: Testimonial[] = [];
    for (let i = 1; i <= cloneCount; i++) {
      duplicated.push(
        ...col.map((item) => ({ ...item, id: `${item.id}-${i}` })),
      );
    }
    return duplicated;
  });

  // Return as named columns (fill missing columns with empty arrays)
  return {
    column1: duplicatedColumns[0] || [],
    column2: duplicatedColumns[1] || [],
    column3: duplicatedColumns[2] || [],
  };
}
