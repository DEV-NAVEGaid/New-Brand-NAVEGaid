"use client";

import { useEffect, useRef } from "react";

/**
 * Animated light behind vertical fluted (reeded) glass.
 *
 * One WebGL fragment shader: a soft colour field (deep teal #0D1F1F with drifting mint,
 * teal and blue glows) is sampled through a row of vertical cylindrical ribs. Each rib
 * shows a mirrored, magnified slice of what sits behind it, is shaded across its width,
 * and catches a thin highlight on its edge; a little film grain sits on top. Only the
 * colour field moves, so the glass stays put while the light drifts behind it.
 *
 * Paused off-screen and in background tabs; reduced-motion users get one still frame.
 * Without WebGL the canvas stays empty and the parent's CSS gradient shows instead.
 */

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uRib;

const vec3 BASE = vec3(0.051, 0.122, 0.122);   // #0D1F1F
const vec3 DEEP = vec3(0.035, 0.165, 0.165);
const vec3 TEAL = vec3(0.110, 0.470, 0.450);
const vec3 MINT = vec3(0.470, 0.900, 0.835);
const vec3 BLUE = vec3(0.231, 0.510, 0.965);   // #3B82F6

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float glow(vec2 uv, vec2 c, float r, float aspect) {
  vec2 d = (uv - c) * vec2(aspect, 1.0);
  return exp(-dot(d, d) / (r * r));
}

vec3 field(vec2 uv, float t) {
  float a = uRes.x / uRes.y;
  // Darker towards the bottom, like light falling from above.
  vec3 c = mix(BASE * 0.55, DEEP, smoothstep(0.0, 0.85, uv.y));

  vec2 p1 = vec2(0.56 + 0.16 * sin(t * 0.21), 0.66 + 0.10 * cos(t * 0.17));
  vec2 p2 = vec2(0.10 + 0.10 * sin(t * 0.13 + 1.7), 0.40 + 0.18 * sin(t * 0.19 + 0.4));
  vec2 p3 = vec2(0.86 + 0.09 * cos(t * 0.16 + 2.1), 0.52 + 0.20 * sin(t * 0.12 + 1.1));
  vec2 p4 = vec2(0.42 + 0.30 * sin(t * 0.08 + 3.0), 0.16 + 0.06 * cos(t * 0.14));
  vec2 p5 = vec2(0.30 + 0.20 * cos(t * 0.11 + 0.6), 0.82 + 0.08 * sin(t * 0.15 + 2.4));

  c += TEAL * glow(uv, p1, 0.42, a) * 0.85;
  c += MINT * glow(uv, p1, 0.20, a) * 0.75;
  c += TEAL * glow(uv, p5, 0.30, a) * 0.55;
  c += BLUE * glow(uv, p2, 0.20, a) * 1.00;
  c += TEAL * glow(uv, p2, 0.30, a) * 0.35;
  c += BLUE * glow(uv, p3, 0.20, a) * 0.95;
  c += MINT * glow(uv, p3, 0.12, a) * 0.30;
  // A slow dark band that sweeps along the bottom.
  c = mix(c, BASE * 0.35, glow(uv, p4, 0.34, a) * 0.85);
  return c;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float t = uTime;

  float idx = floor(frag.x / uRib);
  float f = fract(frag.x / uRib);
  float lens = f - 0.5;

  // Each rib is a small cylinder lens: it mirrors and magnifies the slice behind it.
  float sx = (idx + 0.5) * uRib - lens * uRib * 1.7;
  vec2 uv = vec2(sx / uRes.x, frag.y / uRes.y + lens * 0.025);
  vec3 col = field(uv, t);

  // Rounded shading across the rib, a bright edge on its left and a soft one on its right.
  col *= 0.78 + 0.32 * sin(f * 3.14159);
  float edge = smoothstep(0.07, 0.0, f) + 0.5 * smoothstep(0.93, 1.0, f);
  col += edge * (col * 0.55 + 0.03);
  col += smoothstep(0.035, 0.0, abs(f - 0.3)) * col * 0.18;

  // Film grain.
  col += (hash(frag + fract(t * 7.0) * 113.0) - 0.5) * 0.035;

  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export default function FlutedGlass({
  speed = 1,
  className = "",
}: {
  /** Multiplier for how fast the light drifts. */
  speed?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false });
    if (!canvas || !gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    // One triangle that covers the screen.
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uRib = gl.getUniformLocation(program, "uRib");

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Start mid-cycle so the first frame already looks composed.
    let time = 12;
    let last = 0;
    let raf = 0;
    let visible = true;

    const draw = () => {
      gl.uniform1f(uTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      // The light is soft, only the rib edges need detail: cap the pixel ratio.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      // About 40 ribs across a wide screen, never thinner than 26 CSS px.
      gl.uniform1f(uRib, Math.max(26 * dpr, w / 40));
      draw();
    };

    const frame = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += dt * speed;
      draw();
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (reduce || raf || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      start();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", start);

    resize();
    start();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", start);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [speed]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`block h-full w-full ${className}`} />;
}
