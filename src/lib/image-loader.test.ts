import { describe, expect, it, vi } from "vitest";

vi.mock("./image-variants.json", () => ({
  default: { "/a/photo.webp": [384, 640, 1200], "/a/shot.jpg": [384, 640, 824] },
}));

const { default: imageLoader } = await import("./image-loader");

describe("imageLoader", () => {
  it("picks the smallest pre-built width that covers the request", () => {
    expect(imageLoader({ src: "/a/photo.webp", width: 384 })).toBe("/a/photo-384w.webp");
    expect(imageLoader({ src: "/a/photo.webp", width: 500 })).toBe("/a/photo-640w.webp");
    expect(imageLoader({ src: "/a/photo.webp", width: 828 })).toBe("/a/photo-1200w.webp");
  });

  it("serves the original when no copy is wide enough or none exists", () => {
    expect(imageLoader({ src: "/a/photo.webp", width: 1920 })).toBe("/a/photo.webp?w=1920");
    expect(imageLoader({ src: "/logo.svg", width: 384 })).toBe("/logo.svg?w=384");
    expect(imageLoader({ src: "/api/shot?id=1", width: 640 })).toBe("/api/shot?id=1&w=640");
  });

  it("serves a JPG/PNG source as WebP at every width, never the original", () => {
    expect(imageLoader({ src: "/a/shot.jpg", width: 384 })).toBe("/a/shot-384w.webp");
    expect(imageLoader({ src: "/a/shot.jpg", width: 828 })).toBe("/a/shot-824w.webp");
    expect(imageLoader({ src: "/a/shot.jpg", width: 1920 })).toBe("/a/shot-824w.webp");
  });
});
