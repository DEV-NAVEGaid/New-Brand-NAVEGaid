"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A row of project cards that drifts sideways under a large tilted glass lens.
 *
 * Everything is one WebGL2 fragment pass. The cards come from a texture array (one layer per
 * project, cropped from the top of its screenshot). The lens is a big ellipse tilted 65°: its
 * middle leaves the cards untouched, its rim pulls the content in from further inside, so the
 * outer cards bend and smear into curved swooshes, with the red, green and blue channels pulled
 * by slightly different amounts (dispersion) and a faint shimmer running along the rim.
 *
 * Motion: constant drift, drag with glide and snap to the nearest card, cards rise in from the
 * bottom one by one when the gallery first comes into view. A click (not a drag) opens the card.
 * Paused off-screen and in background tabs; reduced motion gets a still row (drag still works).
 */

export interface LensGalleryItem {
  image: string;
  title?: string;
  url?: string;
}

const LAYER_W = 640;
const LAYER_H = 420;

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uTex;
uniform vec2 uRes;        // canvas size, device px
uniform float uScroll;    // device px
uniform vec4 uCard;       // width, height, gap, radius (device px)
uniform float uRowY;      // row centre from the top, device px
uniform float uCount;
uniform float uLoaded;    // 0..1 per-layer readiness is approximated by a global fade
uniform vec3 uBg;
uniform vec2 uLensSize;   // semi-axes, device px
uniform float uLensRot;
uniform float uRim;       // where the rim starts, 0..1 of the radius
uniform float uPull;      // how far the rim reaches inward, device px
uniform float uDisp;      // dispersion
uniform float uTime;
uniform float uEntry;     // seconds since the entry started (large = done)
uniform float uFirstSlot; // index of the first slot on screen when the entry started

out vec4 outColor;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Scene colour at a point in top-left device px.
vec3 scene(vec2 p) {
  float period = uCard.x + uCard.z;
  float u = p.x + uScroll;
  float slot = floor(u / period);
  float fx = u - slot * period;

  // Entry: each on-screen slot rises from below with a small stagger.
  float order = max(slot - uFirstSlot, 0.0);
  float e = clamp((uEntry - 0.12 - order * 0.07) / 0.65, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  float lift = (1.0 - e) * uCard.y * 1.15;

  vec2 local = vec2(fx - uCard.x * 0.5, p.y - uRowY - lift);
  float d = sdRoundBox(local, uCard.xy * 0.5, uCard.w);
  float inside = 1.0 - smoothstep(-0.75, 0.75, d);
  if (inside <= 0.0) return uBg;

  float layer = mod(slot, uCount);
  vec2 uv = clamp(local / uCard.xy + 0.5, 0.0, 1.0);
  vec3 c = texture(uTex, vec3(uv, layer)).rgb;
  // Cards fade up as they load and as they rise.
  c = mix(vec3(0.16), c, uLoaded);
  return mix(uBg, c, inside * e);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 centre = uRes * 0.5;

  float cr = cos(uLensRot), sr = sin(uLensRot);
  mat2 toLens = mat2(cr, -sr, sr, cr);
  vec2 q = toLens * (p - centre);
  vec2 qn = q / uLensSize;
  float r = length(qn);

  vec3 col;
  if (r >= 1.0) {
    // Outside the glass there is nothing: the row ends exactly on the lens curve.
    col = uBg;
  } else {
    // Outward normal of the ellipse, back in screen space.
    vec2 nLens = normalize(qn / uLensSize);
    vec2 n = transpose(toLens) * nLens;
    float f = smoothstep(uRim, 1.0, r);
    float angle = atan(qn.y, qn.x);
    float shimmer = 1.0 + 0.12 * sin(angle * 12.0 + uTime * 3.5);
    float pull = uPull * pow(f, 1.6) * shimmer;
    // A little sideways twist along the rim, like thick curved glass.
    vec2 tangent = vec2(-n.y, n.x);
    vec2 base = p - n * pull + tangent * pull * 0.18 * f;
    float spread = pull * uDisp;
    vec3 cR = scene(base - n * spread);
    vec3 cG = scene(base);
    vec3 cB = scene(base + n * spread);
    col = vec3(cR.r, cG.g, cB.b);
    // Soft glow building towards the edge of the glass (on the cards only, not the background).
    col += (col - uBg) * 0.45 * smoothstep(0.82, 1.0, r);
    // Fade the hard lens edge into the background over a pixel or two.
    float edge = smoothstep(1.0 - 1.5 / min(uLensSize.x, uLensSize.y), 1.0, r);
    col = mix(col, uBg, edge);
  }

  outColor = vec4(col, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace("#", "").padEnd(6, "0");
  return [parseInt(c.slice(0, 2), 16) / 255, parseInt(c.slice(2, 4), 16) / 255, parseInt(c.slice(4, 6), 16) / 255];
}

export default function LensGallery({
  items,
  background = "#0d1f1f",
  speed = 38,
  className = "",
  label = "Project gallery",
}: {
  items: LensGalleryItem[];
  /** Must match the section background so the lens edge blends in. */
  background?: string;
  /** Drift in CSS px per second. */
  speed?: number;
  className?: string;
  label?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false });
    if (!canvas || !gl || items.length === 0) {
      if (items.length) setFailed(true);
      return;
    }

    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      setFailed(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const u = (name: string) => gl.getUniformLocation(program, name);
    const U = {
      res: u("uRes"), scroll: u("uScroll"), card: u("uCard"), rowY: u("uRowY"), count: u("uCount"),
      loaded: u("uLoaded"), bg: u("uBg"), lensSize: u("uLensSize"), lensRot: u("uLensRot"), rim: u("uRim"),
      pull: u("uPull"), disp: u("uDisp"), time: u("uTime"), entry: u("uEntry"), firstSlot: u("uFirstSlot"),
      tex: u("uTex"),
    };

    // Texture array: one layer per project, filled as each screenshot loads.
    const count = items.length;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, LAYER_W, LAYER_H, count);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(U.tex, 0);

    const scratch = document.createElement("canvas");
    scratch.width = LAYER_W;
    scratch.height = LAYER_H;
    const ctx2d = scratch.getContext("2d");
    let loadedCount = 0;
    let loadedFade = 0;
    let alive = true;

    items.forEach((item, layer) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (!alive || !ctx2d) return;
        // Cover-crop from the top: the hero of each site.
        const scale = Math.max(LAYER_W / img.naturalWidth, LAYER_H / img.naturalHeight);
        const w = img.naturalWidth * scale;
        ctx2d.fillStyle = background;
        ctx2d.fillRect(0, 0, LAYER_W, LAYER_H);
        ctx2d.drawImage(img, (LAYER_W - w) / 2, 0, w, img.naturalHeight * scale);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, LAYER_W, LAYER_H, 1, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
        loadedCount += 1;
        wake();
      };
      img.src = item.image;
    });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bg = hexToRgb(background);
    const view = { w: 1, h: 1, dpr: 1, cardW: 1, cardH: 1, gap: 1 };
    let scroll = 0;
    let velocity = 0;
    let time = 0;
    let entry = reduce ? 99 : -1; // -1: not started
    let firstSlot = 0;
    let last = 0;
    let raf = 0;
    let visible = false;
    let resumeAt = 0;
    let snapTarget: number | null = null;

    const drag = { active: false, id: -1, x: 0, lastX: 0, lastT: 0, moved: 0 };

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = Math.max(1, canvas.clientWidth);
      const h = Math.max(1, canvas.clientHeight);
      view.w = w;
      view.h = h;
      view.dpr = dpr;
      // Five cards across the width, as in the reference.
      view.cardW = Math.min(420, Math.max(220, w * 0.196));
      view.cardH = view.cardW * 0.66;
      view.gap = w < 640 ? 12 : 16;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const period = () => view.cardW + view.gap;

    const draw = () => {
      const d = view.dpr;
      // Lens: semi-axes tied to the width. 1.2x wider than the rim needs to cross the outer cards,
      // so the swooshes run off the left and right edges instead of curling up inside the frame.
      const a = view.w * 0.8 * 1.2;
      const b = view.w * 0.45 * 1.2;
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.scroll, scroll * d);
      gl.uniform4f(U.card, view.cardW * d, view.cardH * d, view.gap * d, 6 * d);
      gl.uniform1f(U.rowY, (view.h / 2) * d);
      gl.uniform1f(U.count, count);
      gl.uniform1f(U.loaded, loadedFade);
      gl.uniform3f(U.bg, bg[0], bg[1], bg[2]);
      gl.uniform2f(U.lensSize, b * d, a * d);
      gl.uniform1f(U.lensRot, (-25 * Math.PI) / 180);
      gl.uniform1f(U.rim, 0.578);
      // Pull stays tied to the unscaled lens, so widening it does not make the swooshes taller.
      gl.uniform1f(U.pull, view.w * 0.45 * 0.62 * d);
      gl.uniform1f(U.disp, 0.06);
      gl.uniform1f(U.time, time);
      gl.uniform1f(U.entry, entry < 0 ? 0 : entry);
      gl.uniform1f(U.firstSlot, firstSlot);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      time += dt;
      if (entry >= 0) entry += dt;

      const target = loadedCount / count;
      loadedFade += (target - loadedFade) * (1 - Math.exp(-dt / 0.25));

      if (!drag.active) {
        if (Math.abs(velocity) > 2) {
          // Glide after a throw.
          scroll += velocity * dt;
          velocity *= Math.exp(-dt / 0.45);
          if (Math.abs(velocity) <= 2) snapTarget = Math.round(scroll / period()) * period();
        } else if (snapTarget !== null) {
          const diff = snapTarget - scroll;
          scroll += diff * (1 - Math.exp(-dt / 0.16));
          if (Math.abs(diff) < 0.3) {
            scroll = snapTarget;
            snapTarget = null;
          }
        } else if (!reduce && time >= resumeAt) {
          scroll += speed * dt;
        }
      }

      draw();
      const busy =
        !reduce || drag.active || Math.abs(velocity) > 2 || snapTarget !== null ||
        Math.abs(target - loadedFade) > 0.002 || (entry >= 0 && entry < 2);
      if (busy) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    function wake() {
      if (!raf && alive && visible && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    }

    const cardAt = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left + scroll;
      const slot = Math.floor(x / period());
      if (x - slot * period() > view.cardW) return null;
      return ((slot % count) + count) % count;
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      drag.active = true;
      drag.id = e.pointerId;
      drag.x = drag.lastX = e.clientX;
      drag.lastT = performance.now();
      drag.moved = 0;
      velocity = 0;
      snapTarget = null;
      canvas.setPointerCapture(e.pointerId);
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) {
        canvas.style.cursor = cardAt(e.clientX) !== null && items[cardAt(e.clientX)!]?.url ? "pointer" : "grab";
        return;
      }
      const now = performance.now();
      const dx = e.clientX - drag.lastX;
      scroll -= dx;
      drag.moved += Math.abs(dx);
      const dtMs = Math.max(1, now - drag.lastT);
      velocity = 0.8 * velocity + 0.2 * (-dx / dtMs) * 1000;
      drag.lastX = e.clientX;
      drag.lastT = now;
      canvas.style.cursor = "grabbing";
      wake();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) return;
      drag.active = false;
      canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor = "grab";
      if (drag.moved < 6) {
        velocity = 0;
        const idx = cardAt(e.clientX);
        const url = idx !== null ? items[idx]?.url : undefined;
        if (url) window.open(url, "_blank", "noopener,noreferrer");
      } else if (Math.abs(velocity) <= 2) {
        snapTarget = Math.round(scroll / period()) * period();
      }
      resumeAt = time + 2;
      wake();
    };

    const resizeObserver = new ResizeObserver(() => {
      layout();
      draw();
    });
    resizeObserver.observe(canvas);
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((en) => en.isIntersecting);
        if (visible && entry < 0) {
          entry = 0;
          firstSlot = Math.floor(scroll / period());
        }
        wake();
      },
      { threshold: 0.15 },
    );
    io.observe(canvas);
    const onVisibility = () => wake();
    document.addEventListener("visibilitychange", onVisibility);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    layout();
    draw();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      gl.deleteTexture(tex);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, [items, background, speed]);

  if (failed) {
    // No WebGL2: a plain row of cards the visitor can scroll.
    return (
      <div className={`flex items-center gap-4 overflow-x-auto px-8 ${className}`} role="region" aria-label={label}>
        {items.map((item, i) => (
          <a
            key={`${item.image}-${i}`}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block shrink-0 overflow-hidden rounded-xs"
            style={{ width: "min(420px, max(220px, 19.6vw))", aspectRatio: "1 / 0.66" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.image} alt={item.title ?? ""} loading="lazy" className="h-full w-full object-cover object-top" />
          </a>
        ))}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className={`block w-full touch-pan-y select-none ${className}`}
      style={{ cursor: "grab" }}
    />
  );
}
