"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A row of result cards that bends like the inside of a curved wall: the cards in the middle
 * are flat, and towards the left and right edges they grow taller, so the top and bottom of the
 * row sweep outwards in smooth concave arcs. The caption of the card in the middle sits under
 * the row.
 *
 * One WebGL2 fragment pass over a texture array (one layer per card, with its figure drawn in).
 * Drifts slowly on its own; drag with glide, then the drift resumes. Paused off-screen and in
 * background tabs; reduced motion gets a still row. Without WebGL2 it falls back to a plain
 * scrollable row.
 */

export interface CurveFlowItem {
  image: string;
  /** Big figure drawn on the card, e.g. "+126%". */
  figure: string;
  /** Shown under the row while the card is in the middle. */
  caption: string;
  alt: string;
}

const CARD_RATIO = 0.82; // height / width
const LAYER_W = 800;
const LAYER_H = Math.round(LAYER_W * CARD_RATIO);
const BULGE = 0.8; // how much taller a card is at the very edge (fraction of its height)
const FLAT = 0.14; // half-width of the flat middle, as a fraction of half the row

/** Card width as CSS, in step with layout() below. */
const CARD_W_CSS = "var(--cfc-card-w)";
const PAD = 12; // CSS px above and below the tallest part of the row
const CANVAS_H_CSS = `calc(${CARD_W_CSS} * ${CARD_RATIO} * ${1 + BULGE} + ${PAD * 2}px)`;
/** Space under the middle card, which the caption tucks into. */
const BELOW_MID_CSS = `calc(${CARD_W_CSS} * ${CARD_RATIO} * ${BULGE / 2} + ${PAD}px)`;

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2DArray;

uniform sampler2DArray uTex;
uniform vec2 uRes;      // canvas size, device px
uniform float uScroll;  // device px
uniform vec4 uCard;     // width, height, gap, radius (device px)
uniform float uRowY;    // row centre from the top, device px
uniform float uCount;
uniform float uLoaded;
uniform vec3 uBg;
uniform float uBulge;
uniform float uFlat;

out vec4 outColor;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float half_w = uRes.x * 0.5;
  float ax = abs((p.x - half_w) / half_w);           // 0 middle .. 1 edges

  // Vertical stretch: 1 across the flat middle, easing up to 1 + uBulge at the edges.
  float t = clamp((ax - uFlat) / (1.0 - uFlat), 0.0, 1.0);
  float s = 1.0 + uBulge * t * t * (1.6 - 0.6 * t);

  // Sample the flat row: same x, y pulled towards the row centre.
  float period = uCard.x + uCard.z;
  float u = p.x + uScroll;
  float slot = floor(u / period);
  float fx = u - slot * period;
  vec2 local = vec2(fx - uCard.x * 0.5, (p.y - uRowY) / s);

  // Distance in screen px, so the edge stays crisp where the card is stretched.
  float d = sdRoundBox(local, uCard.xy * 0.5, uCard.w) * s;
  float inside = 1.0 - smoothstep(-0.75, 0.75, d);

  vec3 col = uBg;
  if (inside > 0.0) {
    float layer = mod(slot, uCount);
    vec2 uv = clamp(local / uCard.xy + 0.5, 0.0, 1.0);
    vec3 c = texture(uTex, vec3(uv, layer)).rgb;
    c = mix(vec3(0.9), c, uLoaded);
    col = mix(uBg, c, inside);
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

/** Card width in CSS px for a given container width. */
function cardWidthFor(w: number) {
  if (w < 768) return w * 0.72;
  if (w < 1200) return w * 0.42;
  return w * 0.3;
}

export default function CurveFlowCarousel({
  items,
  background = "#ffffff",
  speed = 36,
  label = "Results",
  className = "",
}: {
  items: CurveFlowItem[];
  /** Must match the section background. */
  background?: string;
  /** Drift in CSS px per second; 0 for drag only. */
  speed?: number;
  label?: string;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false });
    if (!wrap || !canvas || !gl || items.length === 0) {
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
      loaded: u("uLoaded"), bg: u("uBg"), bulge: u("uBulge"), flat: u("uFlat"), tex: u("uTex"),
    };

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

    // The figure is drawn into each card in the section's display font.
    const probe = document.createElement("span");
    probe.className = "font-outfit";
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    document.body.appendChild(probe);
    const fontFamily = getComputedStyle(probe).fontFamily || "sans-serif";
    probe.remove();

    const scratch = document.createElement("canvas");
    scratch.width = LAYER_W;
    scratch.height = LAYER_H;
    const ctx2d = scratch.getContext("2d");
    let loadedCount = 0;
    let loadedFade = 0;
    let alive = true;

    const paint = (img: HTMLImageElement, layer: number) => {
      if (!alive || !ctx2d) return;
      // Cover-crop from the top: the hero of each store.
      const scale = Math.max(LAYER_W / img.naturalWidth, LAYER_H / img.naturalHeight);
      const w = img.naturalWidth * scale;
      ctx2d.fillStyle = background;
      ctx2d.fillRect(0, 0, LAYER_W, LAYER_H);
      ctx2d.drawImage(img, (LAYER_W - w) / 2, 0, w, img.naturalHeight * scale);
      // Shade the bottom so the figure reads on light pages.
      const g = ctx2d.createLinearGradient(0, LAYER_H * 0.45, 0, LAYER_H);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.55)");
      ctx2d.fillStyle = g;
      ctx2d.fillRect(0, 0, LAYER_W, LAYER_H);
      const size = Math.round(LAYER_W * 0.13);
      ctx2d.font = `300 ${size}px ${fontFamily}`;
      ctx2d.fillStyle = "#ffffff";
      ctx2d.textBaseline = "alphabetic";
      ctx2d.letterSpacing = `${-0.05 * size}px`;
      ctx2d.fillText(items[layer].figure, LAYER_W * 0.044, LAYER_H - LAYER_W * 0.05);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, LAYER_W, LAYER_H, 1, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
    };

    document.fonts.ready.then(() => {
      items.forEach((item, layer) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          paint(img, layer);
          loadedCount += 1;
          wake();
        };
        img.src = item.image;
      });
    });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bg = hexToRgb(background);
    const view = { w: 1, h: 1, dpr: 1, cardW: 1, cardH: 1, gap: 1 };
    let scroll = 0;
    let velocity = 0;
    let time = 0;
    let last = 0;
    let raf = 0;
    let visible = false;
    let resumeAt = 0;
    let lastActive = -1;
    const drag = { active: false, id: -1, lastX: 0, lastT: 0 };

    const period = () => view.cardW + view.gap;

    const layout = () => {
      const w = Math.max(1, wrap.clientWidth);
      const prevPeriod = period();
      view.cardW = cardWidthFor(w);
      view.cardH = view.cardW * CARD_RATIO;
      view.gap = w < 480 ? 12 : w < 1200 ? 16 : 20;
      // Keep the same card in place across resizes.
      if (prevPeriod > 2) scroll = (scroll / prevPeriod) * period();
      wrap.style.setProperty("--cfc-card-w", `${view.cardW}px`);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const h = Math.max(1, canvas.clientHeight);
      view.w = w;
      view.h = h;
      view.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = () => {
      const d = view.dpr;
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.scroll, scroll * d);
      gl.uniform4f(U.card, view.cardW * d, view.cardH * d, view.gap * d, 6 * d);
      gl.uniform1f(U.rowY, canvas.height * 0.5);
      gl.uniform1f(U.count, count);
      gl.uniform1f(U.loaded, loadedFade);
      gl.uniform3f(U.bg, bg[0], bg[1], bg[2]);
      gl.uniform1f(U.bulge, BULGE);
      gl.uniform1f(U.flat, FLAT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Card in the middle drives the caption.
      const mid = Math.floor((scroll + view.w / 2 + view.gap / 2) / period());
      const idx = ((mid % count) + count) % count;
      if (idx !== lastActive) {
        lastActive = idx;
        setActive(idx);
      }
    };

    const drifting = () => !reduce && speed > 0;

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      time += dt;

      const target = loadedCount / count;
      loadedFade += (target - loadedFade) * (1 - Math.exp(-dt / 0.25));

      if (!drag.active) {
        if (Math.abs(velocity) > 2) {
          scroll += velocity * dt;
          velocity *= Math.exp(-dt / 0.45);
        } else if (drifting() && time >= resumeAt) {
          // Ease back into the drift after a drag.
          const ramp = Math.min(1, (time - resumeAt) / 0.8);
          scroll += speed * ramp * dt;
        }
      }

      draw();
      const busy = drifting() || drag.active || Math.abs(velocity) > 2 || Math.abs(target - loadedFade) > 0.002;
      if (busy) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    function wake() {
      if (!raf && alive && visible && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    }

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      drag.active = true;
      drag.id = e.pointerId;
      drag.lastX = e.clientX;
      drag.lastT = performance.now();
      velocity = 0;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) return;
      const now = performance.now();
      const dx = e.clientX - drag.lastX;
      scroll -= dx;
      const dtMs = Math.max(1, now - drag.lastT);
      velocity = 0.8 * velocity + 0.2 * (-dx / dtMs) * 1000;
      drag.lastX = e.clientX;
      drag.lastT = now;
      wake();
    };
    const onUp = (e: PointerEvent) => {
      if (!drag.active || e.pointerId !== drag.id) return;
      drag.active = false;
      canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor = "grab";
      resumeAt = time + 1.2;
      wake();
    };

    const resizeObserver = new ResizeObserver(() => {
      layout();
      draw();
    });
    resizeObserver.observe(wrap);
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((en) => en.isIntersecting);
        wake();
      },
      { threshold: 0.05 },
    );
    io.observe(canvas);
    const onVisibility = () => wake();
    document.addEventListener("visibilitychange", onVisibility);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    layout();
    // Start with the first card in the middle.
    scroll = view.cardW / 2 - view.w / 2;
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

  // The cards live on a canvas; this list keeps every result readable and indexable.
  const srList = (
    <ul className="sr-only">
      {items.map((item, i) => (
        <li key={i}>
          {item.figure} — {item.caption}
        </li>
      ))}
    </ul>
  );

  if (failed) {
    return (
      <div className={`flex gap-4 overflow-x-auto px-6 pb-4 ${className}`} role="region" aria-label={label}>
        {items.map((item, i) => (
          <figure key={i} className="shrink-0" style={{ width: "min(80vw, 452px)" }}>
            <div className="relative overflow-hidden rounded-xs" style={{ aspectRatio: `1 / ${CARD_RATIO}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt={item.alt} loading="lazy" className="h-full w-full object-cover object-top" />
              <span className="absolute bottom-4 left-5 font-outfit text-5xl font-light tracking-tighter text-white">
                {item.figure}
              </span>
            </div>
            <figcaption className="mt-4 font-geist text-base text-[#929292]">{item.caption}</figcaption>
          </figure>
        ))}
      </div>
    );
  }

  const current = items[active];

  return (
    <div
      ref={wrapRef}
      // First-paint card width per breakpoint; layout() sets the exact value once mounted.
      className={`relative [--cfc-card-w:72vw] min-[768px]:[--cfc-card-w:42vw] min-[1200px]:[--cfc-card-w:30vw] ${className}`}
      role="region"
      aria-label={label}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block w-full touch-pan-y select-none"
        style={{ height: CANVAS_H_CSS, cursor: "grab" }}
      />
      {current && (
        <p
          key={active}
          aria-hidden="true"
          // Tucked under the middle card on wider screens; on phones the curve reaches the
          // middle, so the caption sits below the row instead.
          className="pointer-events-none relative mx-auto mt-3 animate-in fade-in slide-in-from-bottom-2 duration-700 px-6 text-center font-geist font-light leading-[1.15] text-[#929292] min-[768px]:mt-[var(--cfc-cap-mt)]"
          style={{
            ["--cfc-cap-mt" as string]: `calc(${BELOW_MID_CSS} * -1 + 28px)`,
            width: `min(90vw, ${CARD_W_CSS} * 0.9)`,
            fontSize: "clamp(17px, 1.25vw, 22px)",
          }}
        >
          {current.caption}
        </p>
      )}
      {srList}
    </div>
  );
}
