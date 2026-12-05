"use client";
// The county as a field of light: ~150,000 modeled Prince George's County homes placed by their SDAT
// coordinates on a dark ground, ZIP lines drawn faintly beneath. Height and warmth both encode the same
// fact: how far the state's value sits above Second Look's estimate. The camera orbits the county on the
// home page and flies to one home (with its lettered sales) on a result page.
import { useEffect, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from "three";

export interface SceneMark {
  id: string;
  label: string;
  lat: number;
  lon: number;
  off?: boolean;
}

interface Props {
  mode: "hero" | "detail";
  focus?: { lat: number; lon: number } | null;
  marks?: SceneMark[];
  hot?: string | null;
  label: string;
  controls?: boolean;
  caption?: React.ReactNode;
}

type Bounds = [number, number, number, number];
// one world unit = 0.05 degrees of latitude; x is east, z is south, y is up
const DEG = 20;

const VERT = /* glsl */ `
attribute float aRatio;
attribute float aRand;
uniform float uIntro;
uniform float uTime;
uniform float uDpr;
uniform float uScale;
uniform vec3 uFocus;
uniform float uFocusAmt;
uniform float uPulse;
uniform float uMotion;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 p = position;
  float r = aRatio;
  // flags: 0.9, 0.985112, 1.072508 (the published thresholds)
  vec3 c; float a; float s;
  if (r > 1.072508) { c = vec3(1.0, 0.478, 0.27); a = 0.9; s = 1.6; }
  else if (r > 0.985112) { c = vec3(0.95, 0.77, 0.42); a = 0.5; s = 1.15; }
  else if (r >= 0.9) { c = vec3(0.86, 0.9, 0.97); a = 0.3; s = 0.9; }
  else { c = vec3(0.56, 0.69, 1.0); a = 0.3; s = 0.85; }
  // the lift: homes the state values above our estimate rise
  p.y = max(0.0, r - 0.97) * 3.2;
  // intro: points settle from above, staggered
  float e = clamp(uIntro * 1.7 - aRand * 0.7, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  p.y += (1.0 - e) * (2.5 + aRand * 5.0);
  a *= e;
  // the focused home: nearby points brighten, a ring travels outward
  float d = distance(p.xz, uFocus.xz);
  float near = smoothstep(1.1, 0.0, d) * uFocusAmt;
  float ring = exp(-pow((d - uPulse) / 0.05, 2.0)) * uFocusAmt * (1.0 - uPulse / 1.6);
  c = mix(c, vec3(1.0, 0.93, 0.84), near * 0.35 + ring * 0.6);
  a = min(1.0, a + near * 0.25 + ring * 0.5);
  s *= 1.0 + near * 0.5 + ring * 0.8;
  // a slow shimmer so the field reads as alive
  a *= 0.86 + 0.14 * sin(uTime * 1.3 + aRand * 40.0) * uMotion;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = s * uDpr * clamp(uScale / -mv.z, 1.4, 5.5);
  vColor = c;
  vAlpha = a;
}`;

const FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  if (d > 0.5) discard;
  float core = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor * (0.55 + core * 0.9), vAlpha * core);
}`;

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

async function fetchWithProgress(url: string, onProgress: (f: number) => void): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error("scene data");
  const total = Number(r.headers.get("content-length")) || 750000;
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(Math.min(0.99, got / total));
  }
  const out = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out.buffer;
}

export default function CountyScene({ mode, focus = null, marks = [], hot = null, label, controls = true, caption }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // live values the render loop reads without re-running the setup effect
  const live = useRef({ focus, marks, hot, zoom: 1 });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!hasWebGL()) {
      void Promise.resolve().then(() => setFailed(true));
      return;
    }
    let disposed = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute("aria-hidden", "true");
    el.prepend(renderer.domElement);
    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, 0.05, 200);

    const uniforms = {
      uIntro: { value: reduce ? 1 : 0 },
      uTime: { value: 0 },
      uDpr: { value: dpr },
      uScale: { value: 26 },
      uFocus: { value: new Vector3() },
      uFocusAmt: { value: 0 },
      uPulse: { value: 0 },
      uMotion: { value: reduce ? 0 : 1 },
    };

    let bounds: Bounds = [-77.075163, 38.564035, -76.676774, 39.124708];
    let toWorld = (lat: number, lon: number) => new Vector3(lon, 0, lat);
    let center = new Vector3();
    let span = 12;

    // camera state: spherical around a target; cur eases toward goal
    const cur = { theta: -0.35, phi: 0.62, dist: 34, tx: 0, tz: 0 };
    const goal = { theta: -0.35, phi: 0.98, dist: 17, tx: 0, tz: 0 };
    let userTheta = 0;
    let userPhi = 0;

    const setGoal = () => {
      const f = live.current.focus;
      const z = live.current.zoom;
      if (mode === "detail" && f) {
        const w = toWorld(f.lat, f.lon);
        goal.tx = w.x;
        goal.tz = w.z;
        goal.dist = 2.3 / z;
        goal.phi = 0.9;
        uniforms.uFocus.value.copy(w);
      } else {
        goal.tx = center.x;
        goal.tz = center.z;
        goal.dist = (span * 1.08) / z;
        goal.phi = 0.98;
      }
    };

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      // keep the county framed on tall phone screens
      camera.fov = w / h < 0.8 ? 52 : 38;
      if (mode === "hero") camera.setViewOffset(w, h, 0, -h * (w / h < 0.8 ? 0.1 : 0.2), w, h);
      camera.updateProjectionMatrix();
      uniforms.uScale.value = Math.max(30, Math.min(56, h / 16));
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // pointer drag (mouse and pen only: touch keeps scrolling the page)
    let drag: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      drag = { x: e.clientX, y: e.clientY };
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      userTheta -= (e.clientX - drag.x) * 0.005;
      userPhi = Math.max(-0.55, Math.min(0.4, userPhi + (e.clientY - drag.y) * 0.003));
      drag = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => (drag = null);
    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    let raf = 0;
    let last = performance.now();
    let visible = true;
    let introStart = 0;
    let flyStart = 0;
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(el);

    const tagEls = new Map<string, HTMLElement>();
    const v = new Vector3();
    function placeTags(w: number, h: number) {
      const box = tags.current;
      if (!box) return;
      const ms = live.current.marks;
      const f = live.current.focus;
      const all = [...(f && mode === "detail" ? [{ id: "home", label: "This home", lat: f.lat, lon: f.lon, off: false }] : []), ...ms];
      const keep = new Set(all.map((m) => m.id));
      for (const [id, n] of tagEls)
        if (!keep.has(id)) {
          n.remove();
          tagEls.delete(id);
        }
      const placed: { n: HTMLElement; x: number; y: number; shown: boolean }[] = [];
      for (const m of all) {
        let n = tagEls.get(m.id);
        if (!n) {
          n = document.createElement("span");
          n.className = m.id === "home" ? "scene-tag home" : "scene-tag";
          n.textContent = m.label;
          box.appendChild(n);
          tagEls.set(m.id, n);
        }
        const p = toWorld(m.lat, m.lon);
        v.set(p.x, m.id === "home" ? 0.34 : 0.03, p.z).project(camera);
        const x = (v.x * 0.5 + 0.5) * w;
        const y = (-v.y * 0.5 + 0.5) * h;
        const shown = v.z < 1 && x > -40 && x < w + 40 && y > -40 && y < h + 40;
        placed.push({ n, x, y, shown });
        n.classList.toggle("off", !!m.off);
        n.classList.toggle("hot", live.current.hot === m.id);
      }
      // sales at nearly the same spot: nudge the letters apart so each stays readable
      for (let it = 0; it < 4; it++)
        for (let i = 0; i < placed.length; i++)
          for (let j = i + 1; j < placed.length; j++) {
            const a = placed[i];
            const b = placed[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const min = a.n.classList.contains("home") || b.n.classList.contains("home") ? 22 : 30;
            if (d < min) {
              const ux = d > 0.01 ? dx / d : Math.cos(j * 2.4);
              const uy = d > 0.01 ? dy / d : Math.sin(j * 2.4);
              const push = (min - d) / 2;
              if (!a.n.classList.contains("home")) {
                a.x -= ux * push;
                a.y -= uy * push;
              }
              b.x += ux * push * (a.n.classList.contains("home") ? 2 : 1);
              b.y += uy * push * (a.n.classList.contains("home") ? 2 : 1);
            }
          }
      for (const { n, x, y, shown } of placed) {
        n.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        n.style.opacity = shown ? "" : "0";
      }
    }

    // a beacon over the focused home: a thin vertical light
    const beaconGeo = new BufferGeometry();
    beaconGeo.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 0, 0.3, 0], 3));
    const beacon = new LineSegments(beaconGeo, new LineBasicMaterial({ color: new Color("#ffd2b0"), transparent: true, opacity: 0, blending: AdditiveBlending }));
    scene.add(beacon);

    function frame(now: number) {
      raf = 0;
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      uniforms.uTime.value = t;
      if (!reduce && introStart) uniforms.uIntro.value = Math.min(1, (now - introStart) / 2600);
      setGoal();
      // idle orbit on the overview; still on a home
      if (!reduce && !drag && mode === "hero") userTheta += dt * 0.035;
      const k = reduce ? 1 : 1 - Math.exp(-dt * (now - flyStart < 3000 ? 1.6 : 4));
      cur.tx += (goal.tx - cur.tx) * k;
      cur.tz += (goal.tz - cur.tz) * k;
      cur.dist += (goal.dist - cur.dist) * k;
      cur.phi += (goal.phi + userPhi - cur.phi) * k;
      cur.theta += (goal.theta + userTheta - cur.theta) * k;
      const sinP = Math.sin(cur.phi);
      camera.position.set(cur.tx + cur.dist * sinP * Math.sin(cur.theta), cur.dist * Math.cos(cur.phi), cur.tz + cur.dist * sinP * Math.cos(cur.theta));
      camera.lookAt(cur.tx, 0, cur.tz);

      const f = live.current.focus;
      if (mode === "detail" && f) {
        uniforms.uFocusAmt.value += (1 - uniforms.uFocusAmt.value) * Math.min(1, dt * 2);
        uniforms.uPulse.value = reduce ? 0.6 : (t * 0.45) % 1.6;
        const w = toWorld(f.lat, f.lon);
        beacon.position.copy(w);
        (beacon.material as LineBasicMaterial).opacity = uniforms.uFocusAmt.value * 0.9;
      }
      renderer.render(scene, camera);
      placeTags(el!.clientWidth, el!.clientHeight);
      const moving = !reduce && (mode === "hero" || uniforms.uIntro.value < 1 || Math.abs(goal.dist - cur.dist) > 0.002 || mode === "detail");
      if (visible && !document.hidden && (moving || drag)) raf = requestAnimationFrame(frame);
    }
    const kick = () => {
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };
    (el as HTMLDivElement & { __kick?: () => void }).__kick = kick;
    const onVis = () => kick();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", kick);

    (async () => {
      try {
        const [meta, buf, geo] = await Promise.all([
          fetch("/d/scene.json").then((r) => r.json()),
          fetchWithProgress("/d/scene.bin", (p) => !disposed && setProgress(p)),
          fetch("/data/zips.geojson")
            .then((r) => r.json())
            .catch(() => null),
        ]);
        if (disposed) return;
        bounds = meta.bounds as Bounds;
        const [x0, y0, x1, y1] = bounds;
        const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        toWorld = (lat: number, lon: number) => new Vector3((lon - cx) * k * DEG, 0, -(lat - cy) * DEG);
        center = new Vector3(0, 0, 0);
        span = Math.max((x1 - x0) * k, y1 - y0) * DEG;

        const n = meta.n as number;
        const dv = new DataView(buf);
        const pos = new Float32Array(n * 3);
        const ratio = new Float32Array(n);
        const rnd = new Float32Array(n);
        const [r0, r1] = meta.ratio as [number, number];
        for (let i = 0; i < n; i++) {
          const lon = x0 + (dv.getUint16(i * 5, true) / 65535) * (x1 - x0);
          const lat = y0 + (dv.getUint16(i * 5 + 2, true) / 65535) * (y1 - y0);
          pos[i * 3] = (lon - cx) * k * DEG;
          pos[i * 3 + 2] = -(lat - cy) * DEG;
          ratio[i] = r0 + (dv.getUint8(i * 5 + 4) / 255) * (r1 - r0);
          // deterministic scatter for the intro, by the point's own position
          const h = Math.sin(pos[i * 3] * 127.1 + pos[i * 3 + 2] * 311.7) * 43758.5453;
          rnd[i] = h - Math.floor(h);
        }
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(pos, 3));
        g.setAttribute("aRatio", new BufferAttribute(ratio, 1));
        g.setAttribute("aRand", new BufferAttribute(rnd, 1));
        const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending });
        scene.add(new Points(g, mat));

        if (geo?.features) {
          const segs: number[] = [];
          for (const f of geo.features as { geometry: { type: string; coordinates: number[][][] | number[][][][] } }[]) {
            const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
            for (const poly of polys)
              for (const ring of poly)
                for (let i = 1; i < ring.length; i++) {
                  const a = toWorld(ring[i - 1][1], ring[i - 1][0]);
                  const b = toWorld(ring[i][1], ring[i][0]);
                  segs.push(a.x, -0.01, a.z, b.x, -0.01, b.z);
                }
          }
          const lg = new BufferGeometry();
          lg.setAttribute("position", new Float32BufferAttribute(segs, 3));
          scene.add(new LineSegments(lg, new LineBasicMaterial({ color: new Color("#8fb0ff"), transparent: true, opacity: 0.11, blending: AdditiveBlending })));
        }

        // start the camera high over the county, then settle (and on a result page, fly on to the home)
        setGoal();
        cur.tx = center.x;
        cur.tz = center.z;
        cur.dist = reduce ? goal.dist : span * 2.6;
        cur.phi = reduce ? goal.phi : 0.35;
        if (reduce) {
          cur.tx = goal.tx;
          cur.tz = goal.tz;
        }
        introStart = performance.now();
        flyStart = introStart;
        setProgress(1);
        setReady(true);
        last = performance.now();
        kick();
      } catch {
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointermove", kick);
      window.removeEventListener("pointerup", onUp);
      scene.traverse((o) => {
        const m = o as unknown as { geometry?: BufferGeometry; material?: { dispose(): void } };
        m.geometry?.dispose();
        m.material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
      for (const n of tagEls.values()) n.remove();
    };
  }, [mode]);

  // hand new inputs to the render loop, and draw once if it is idle (reduced motion)
  useEffect(() => {
    live.current.focus = focus;
    live.current.marks = marks;
    live.current.hot = hot;
    (host.current as (HTMLDivElement & { __kick?: () => void }) | null)?.__kick?.();
  }, [focus, marks, hot]);

  const zoom = (f: number) => {
    live.current.zoom = Math.max(0.6, Math.min(3.2, live.current.zoom * f));
    (host.current as (HTMLDivElement & { __kick?: () => void }) | null)?.__kick?.();
  };

  return (
    <div className={`scene scene-${mode}${ready ? " is-ready" : ""}`}>
      <div ref={host} className="scene-gl" role="img" aria-label={label}>
        <div ref={tags} className="scene-tags" aria-hidden="true" />
      </div>
      {!ready && !failed && (
        <div className="scene-load" aria-hidden="true">
          <span className="ink">{Math.round(progress * 100)}%</span>
        </div>
      )}
      {failed && <p className="scene-fail ink">3D county view unavailable on this device</p>}
      {controls && !failed && (
        <div className="scene-zoom">
          <button type="button" onClick={() => zoom(1.25)} aria-label="Zoom in on the county view">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3v10M3 8h10" />
            </svg>
          </button>
          <button type="button" onClick={() => zoom(0.8)} aria-label="Zoom out on the county view">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8h10" />
            </svg>
          </button>
        </div>
      )}
      {caption}
    </div>
  );
}
