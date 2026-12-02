/**
 * Email Configuration
 *
 * Centralized configuration for email templates, links, and assets.
 * This ensures consistency across all email templates and makes updates easier.
 */

// Base URL for email assets (uses production domain when deployed)
const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.navegaid.com";
const EMAIL_ASSETS_PATH = "/email-assets";

/**
 * Email Asset URLs
 * These are publicly accessible URLs served via Vercel's CDN
 * Using hashed filenames for optimized, cache-busted assets
 */
export const EMAIL_ASSETS = {
  // Main Images (using hashed filenames)
  hero: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/737c529462b98aea73b7b9c6b5135a86.png`,
  logoWhite: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/4f867524c09534acc96ed1c75b880958.png`,
  ctaButton: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/01547916f9c417dded2324132e11d382.png`,
  arrow: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/2a04e43f500462ad2b783f4ed27d29c6.png`,
  chartIcon: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/fbed2cdfd6e1018bef2d8aea4b2a2ae6.png`,

  // Service Images
  services: {
    shopify: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/14987f358de2ac08a596d9e804e06936.png`,
    performance: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/4962fffa8f96e8e519e017058e50a873.png`,
    cro: `${BASE_URL}${EMAIL_ASSETS_PATH}/images/c4e5b80ab3d03537aba0e7b41907f849.png`,
  },
} as const;

/**
 * Email Configuration
 */
export const EMAIL_CONFIG = {
  // Sender information (should match Brevo config)
  sender: {
    name: process.env.BREVO_SENDER_NAME || "NAVEGaid",
    email: process.env.BREVO_SENDER_EMAIL || "dev@navegaid.com",
  },

  // Reply-to email
  replyTo: process.env.BREVO_REPLY_TO_EMAIL || "hello@navegaid.com",
} as const;

/**
 * Email Subject Lines
 * Centralized subject lines for consistency
 */
export const EMAIL_SUBJECTS = {
  heroForm: "Let's get your project moving.",
  contactForm: {
    user: "Thanks for reaching out to NAVEGaid!",
    admin: "New Contact Form Submission - NAVEGaid",
  },
  newsletter: "Welcome to NAVEGaid Newsletter",
} as const;
