import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing-config";
import { blogPosts } from "./lib/data/blog";

const intlMiddleware = createMiddleware(routing);
const BLOG_POSTS = new Map(blogPosts.map((post) => [post.slug, post]));

export default async function proxy(request: NextRequest) {
  // Unknown blog slugs: the page's notFound() runs after [locale]/loading.tsx has started
  // streaming, so they answered 200 (a soft 404 for Google). Rewrite to a path no route
  // matches; Next answers that with the branded app/not-found.tsx and a real 404.
  const blogPost = request.nextUrl.pathname.match(/^\/(de|en)\/blog\/([^/]+)\/?$/);
  const post = blogPost && BLOG_POSTS.get(blogPost[2]);
  if (blogPost && !post) {
    const missing = request.nextUrl.clone();
    missing.pathname = `/${blogPost[1]}/blog/${blogPost[2]}/missing`;
    const headers = new Headers(request.headers);
    headers.set("X-NEXT-INTL-LOCALE", blogPost[1]); // keeps the 404's header/footer in that language
    return NextResponse.rewrite(missing, { request: { headers } });
  }
  // Not translated into this language yet (e.g. the language switcher on an English-only post):
  // a temporary redirect to a version that exists, so the URL is free once the translation ships.
  if (blogPost && post?.locales && !post.locales.includes(blogPost[1])) {
    const translated = request.nextUrl.clone();
    translated.pathname = `/${post.locales[0]}/blog/${post.slug}`;
    return NextResponse.redirect(translated, 307);
  }

  const isAdminRoute = request.nextUrl.pathname.match(/^\/(de|en)\/admin/);
  const isAuditReport = /^\/(de|en)\/apps\/shopify-qa-scanner\/reports\//.test(request.nextUrl.pathname);
  const isPluginFeedback = /^\/(de|en)\/plugin-feedback\/?$/.test(request.nextUrl.pathname);
  const isEmbeddedApp = /^\/(de|en)\/apps\/shopify-qa-scanner\/app\/?$/.test(request.nextUrl.pathname);

  // Shopify admin frames the embedded app; only the requesting shop and admin.shopify.com may embed it.
  if (isEmbeddedApp) {
    const response = intlMiddleware(request);
    const shop = request.nextUrl.searchParams.get("shop") ?? "";
    const ancestors = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) ? `https://${shop} https://admin.shopify.com` : "'none'";
    response.headers.set("Content-Security-Policy", `frame-ancestors ${ancestors}`);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Content-Type-Options", "nosniff");
    return response;
  }

  // Admin auth is enforced by every /api/admin route (requireAdmin); the page
  // itself only renders the login form until the session API says otherwise.
  // Plugin feedback links carry the merchant's shop domain, so they get the same
  // noindex / no-store / no-referrer treatment.
  if (isAdminRoute || isAuditReport || isPluginFeedback) {
    const response = intlMiddleware(request);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate",
    );
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
    response.headers.set("Referrer-Policy", "no-referrer");

    return response;
  }

  const response = intlMiddleware(request);

  // next-intl always redirects with 307. With localeDetection off, the target of
  // an unprefixed URL no longer depends on the visitor, so the move is permanent.
  const location = response.headers.get("location");
  if (response.status === 307 && location) {
    return NextResponse.redirect(new URL(location, request.url), 308);
  }

  // Mirrors the robots meta tag for crawlers that read headers; admin routes
  // above send noindex instead.
  response.headers.set("X-Robots-Tag", "index, follow");
  return response;
}

export const config = {
  // Match all pathnames except for:
  // - API routes
  // - _next static files
  // - _next image optimization
  // - favicon.ico
  // - public folder files (images, etc.)
  // - campaign pages (e.g. /plugins/metaflow)
  // - AI readiness reports (/ai-report/<token>), served with their own headers
  // - outreach preview sites (/p/<token>/), served with their own headers
  matcher: [
    "/",
    "/(de|en)/:path*",
    "/((?!api|_next|_vercel|plugins|ai-report|p/|.*\\..*).*)",
  ],
};
