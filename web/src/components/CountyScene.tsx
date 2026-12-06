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
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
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

/** Sale prices as heights (the ChatGPT evidence explorer's view): a stem per sale, as tall as its price at the
 * valuation date, and a plane at the state's value, all on one linear scale from zero. */
export interface SceneStems {
  state: number;
  items: { id: string; lat: number; lon: number; price: number }[];
}

/** Where the camera looks. orbit: the county turning; plan: straight down, north up; close: the focused home. */
export type SceneView = "orbit" | "plan" | "close";

interface Props {
  mode: "hero" | "detail";
  focus?: { lat: number; lon: number } | null;
  marks?: SceneMark[];
  hot?: string | null;
  label: string;
  controls?: boolean;
  caption?: React.ReactNode;
  view?: SceneView;
  /** 0 to 1: dim every home except those well above our estimate */
  emph?: number;
  /** shift the county on screen, as fractions of the viewport (to clear a text column) */
  shift?: { x: number; y: number };
  stems?: SceneStems | null;
  /** look straight down at the focused home */
  flat?: boolean;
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
uniform float uEmph;
uniform float uLift;
uniform float uGain;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 p = position;
  float r = aRatio;
  // flags: 0.9, 0.985112, 1.072508 (the published thresholds)
  vec3 c; float a; float s;
  if (r > 1.072508) { c = vec3(1.0, 0.416, 0.239); a = 0.9; s = 1.6; }
  else if (r > 0.985112) { c = vec3(1.0, 0.773, 0.239); a = 0.5; s = 1.15; }
  else if (r >= 0.9) { c = vec3(0.867, 0.882, 0.969); a = 0.3; s = 0.9; }
  else { c = vec3(0.474, 0.635, 1.0); a = 0.3; s = 0.85; }
  // emphasis: only the homes well above our estimate stay lit
  float hi = step(1.072508, r);
  a *= mix(1.0, mix(0.1, 1.15, hi), uEmph);
  s *= mix(1.0, mix(0.75, 1.35, hi), uEmph);
  // the lift: homes the state values above our estimate rise
  p.y = max(0.0, r - 0.97) * 3.2 * uLift;
  // intro: points settle from above, staggered
  float e = clamp(uIntro * 1.7 - aRand * 0.7, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  p.y += (1.0 - e) * (2.5 + aRand * 5.0);
  a *= e;
  // the focused home: nearby points brighten, a ring travels outward
  float d = distance(p.xz, uFocus.xz);
  float near = smoothstep(1.1, 0.0, d) * uFocusAmt;
  float ring = exp(-pow((d - uPulse) / 0.05, 2.0)) * uFocusAmt * (1.0 - uPulse / 1.6);
  c = mix(c, vec3(1.0, 0.886, 0.769), near * 0.35 + ring * 0.6);
  a = min(1.0, a + near * 0.25 + ring * 0.5);
  s *= 1.0 + near * 0.5 + ring * 0.8;
  // a slow shimmer so the field reads as alive
  a *= 0.86 + 0.14 * sin(uTime * 1.3 + aRand * 40.0) * uMotion;
  a *= uGain;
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

// the county's edge: a wall under the rim that glows at the top and fades into the night below
const WALL_VERT = /* glsl */ `
attribute float aT;
varying float vT;
void main() {
  vT = aT;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const WALL_FRAG = /* glsl */ `
uniform float uAlpha;
varying float vT;
void main() {
  float a = pow(1.0 - vT, 2.2) * 0.42 * uAlpha;
  gl_FragColor = vec4(vec3(0.72, 0.72, 0.76), a * 0.45);
}`;

const NEIGHBOURS: { name: string; lat: number; lon: number; kind: "city" | "county" | "water" }[] = [
  { name: "Washington, DC", lat: 38.9072, lon: -77.0369, kind: "city" },
  { name: "Montgomery County", lat: 39.06, lon: -77.06, kind: "county" },
  { name: "Anne Arundel County", lat: 39.0, lon: -76.64, kind: "county" },
  { name: "Charles County", lat: 38.58, lon: -76.93, kind: "county" },
  { name: "Virginia", lat: 38.72, lon: -77.1, kind: "county" },
];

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

export default function CountyScene({
  mode,
  focus = null,
  marks = [],
  hot = null,
  label,
  controls = true,
  caption,
  view = mode === "detail" ? "close" : "orbit",
  emph = 0,
  shift,
  stems = null,
  flat = false,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const north = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // live values the render loop reads without re-running the setup effect
  const live = useRef({ focus, marks, hot, zoom: 1, view, emph, shift, stems, stemsRev: 0, flat });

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
      uEmph: { value: 0 },
      uLift: { value: 1 },
      uGain: { value: 1 },
    };
    const wallUniforms = { uAlpha: { value: 0 } };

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
      const { focus: f, zoom: z, view: vw, flat: fl, stems: st } = live.current;
      if (f && (mode === "detail" || vw === "close")) {
        const w = toWorld(f.lat, f.lon);
        goal.tx = w.x;
        goal.tz = w.z;
        goal.dist = (st && !fl ? 2.7 : 2.3) / z;
        goal.phi = fl ? 0.03 : st ? 1.12 : 0.9;
        goal.theta = fl ? 0 : -0.35;
        uniforms.uFocus.value.copy(w);
      } else if (vw === "plan") {
        goal.tx = center.x;
        goal.tz = center.z + span * 0.02;
        goal.dist = (span * 1.36) / z;
        goal.phi = 0.06;
        goal.theta = 0;
      } else {
        goal.tx = center.x;
        goal.tz = center.z;
        goal.dist = (span * 1.08) / z;
        goal.phi = 0.98;
        goal.theta = -0.35;
      }
    };
    // the framing: where the county sits on screen, eased
    const frameShift = { x: 0, y: 0 };
    let vw0 = 1;
    let vh0 = 1;
    const applyShift = () => {
      camera.setViewOffset(vw0, vh0, -vw0 * frameShift.x, -vh0 * frameShift.y, vw0, vh0);
      camera.updateProjectionMatrix();
    };
    const shiftGoal = () => {
      const sh = live.current.shift;
      const tall = vw0 / vh0 < 0.8;
      // on a phone the card sits low, so the county rides in the top half of the screen
      if (sh) return { x: tall ? 0 : sh.x, y: tall ? -0.24 : sh.y };
      if (mode === "hero") return { x: 0, y: tall ? 0.1 : 0.2 };
      return { x: 0, y: 0 };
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
      vw0 = w;
      vh0 = h;
      const g0 = shiftGoal();
      if (!frameShift.x && !frameShift.y) Object.assign(frameShift, g0);
      applyShift();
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
    const placeEls: { n: HTMLElement; p: Vector3; kind: string }[] = [];
    const stemTop = new Map<string, number>();
    let stemAmt = 0;
    let planeTag: HTMLElement | null = null;
    let planeAt: Vector3 | null = null;
    const v = new Vector3();
    function placeTags(w: number, h: number) {
      const box = tags.current;
      if (!box) return;
      const ms = live.current.marks;
      const f = live.current.focus;
      const all = [...(f && (mode === "detail" || live.current.view === "close") ? [{ id: "home", label: "This home", lat: f.lat, lon: f.lon, off: false }] : []), ...ms];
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
        const top = stemTop.get(m.id);
        v.set(p.x, m.id === "home" ? 0.34 : top != null ? 0.03 + top * stemAmt + 0.05 * stemAmt : 0.03, p.z).project(camera);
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
      // towns and neighbours: fade out as the camera closes in, so they never crowd a home's sales
      // on the turning overview the words own the screen: places show in plan and on a result page
      const far = Math.max(0, Math.min(1, (cur.dist - 3.2) / 5)) * (mode === "hero" && live.current.view === "orbit" ? 0 : 1);
      for (const { n, p, kind } of placeEls) {
        v.copy(p).project(camera);
        const x = (v.x * 0.5 + 0.5) * w;
        const y = (-v.y * 0.5 + 0.5) * h;
        const on = v.z < 1 && x > 8 && x < w - 8 && y > 8 && y < h - 8;
        n.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        n.style.opacity = on ? String((kind === "town" ? 0.95 : 0.7) * far) : "0";
      }
      if (planeTag) {
        if (planeAt && stemAmt > 0.02) {
          v.copy(planeAt).project(camera);
          planeTag.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px, 0) translate(4px, -100%)`;
          planeTag.style.opacity = String(stemAmt);
        } else planeTag.style.opacity = "0";
      }
      // north, as the camera sees it
      const nr = north.current;
      if (nr) {
        const a = new Vector3(cur.tx, 0, cur.tz).project(camera);
        const b = new Vector3(cur.tx, 0, cur.tz - 1).project(camera);
        const ang = Math.atan2(b.x - a.x, b.y - a.y);
        nr.style.setProperty("--north", `${ang.toFixed(3)}rad`);
      }
    }

    // a beacon over the focused home: a thin vertical light
    const beaconGeo = new BufferGeometry();
    beaconGeo.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 0, 0.3, 0], 3));
    const beacon = new LineSegments(beaconGeo, new LineBasicMaterial({ color: new Color("#ffe2c4"), transparent: true, opacity: 0, blending: AdditiveBlending }));
    scene.add(beacon);

    // sale prices as heights: stems, a plane at the state's value, one linear scale from zero
    const stemGroup = new Group();
    stemGroup.visible = false;
    scene.add(stemGroup);
    let builtStems = 0;
    const STEM_MAX = 0.7;
    function buildStems() {
      builtStems = live.current.stemsRev;
      for (const c of [...stemGroup.children]) {
        stemGroup.remove(c);
        const m = c as unknown as { geometry?: BufferGeometry; material?: { dispose(): void } };
        m.geometry?.dispose();
        m.material?.dispose();
      }
      stemTop.clear();
      planeAt = null;
      const st = live.current.stems;
      const f = live.current.focus;
      if (!st || !f || !st.items.length) return;
      const home = toWorld(f.lat, f.lon);
      const top = Math.max(st.state, ...st.items.map((i) => i.price));
      const segs: number[] = [];
      let reach = 0.12;
      for (const it of st.items) {
        const p = toWorld(it.lat, it.lon);
        const h = (it.price / top) * STEM_MAX;
        stemTop.set(it.id, h);
        segs.push(p.x, 0, p.z, p.x, h, p.z);
        reach = Math.max(reach, Math.abs(p.x - home.x), Math.abs(p.z - home.z));
      }
      const sg = new BufferGeometry();
      sg.setAttribute("position", new Float32BufferAttribute(segs, 3));
      stemGroup.add(new LineSegments(sg, new LineBasicMaterial({ color: new Color("#f5f4fc"), transparent: true, opacity: 0.85 })));
      const ph = (st.state / top) * STEM_MAX;
      const r = reach * 1.25;
      const plane = new Mesh(
        new ShapeGeometry(new Shape().moveTo(-r, -r).lineTo(r, -r).lineTo(r, r).lineTo(-r, r)).rotateX(Math.PI / 2),
        new MeshBasicMaterial({ color: new Color("#ff8a4c"), transparent: true, opacity: 0.1, side: DoubleSide, depthWrite: false }),
      );
      plane.position.set(home.x, ph, home.z);
      stemGroup.add(plane);
      const eg = new BufferGeometry();
      eg.setAttribute("position", new Float32BufferAttribute([-r, 0, -r, r, 0, -r, r, 0, r, -r, 0, r], 3));
      const edge = new LineLoop(eg, new LineBasicMaterial({ color: new Color("#ff8f6a"), transparent: true, opacity: 0.8 }));
      edge.position.set(home.x, ph, home.z);
      stemGroup.add(edge);
      planeAt = new Vector3(home.x + r, ph, home.z + r);
      if (planeTag) planeTag.textContent = `State value, ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(st.state)}`;
    }

    function frame(now: number) {
      raf = 0;
      if (disposed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      uniforms.uTime.value = t;
      if (!reduce && introStart) uniforms.uIntro.value = Math.min(1, (now - introStart) / 2600);
      setGoal();
      const vw = live.current.view;
      const orbiting = mode === "hero" && vw === "orbit";
      // idle orbit on the overview; still on a home, and north-up in plan
      if (!reduce && !drag && orbiting) userTheta += dt * 0.035;
      const k = reduce ? 1 : 1 - Math.exp(-dt * (now - flyStart < 3000 ? 1.6 : 2.4));
      if (!orbiting && !drag && (vw === "plan" || live.current.flat)) {
        const home = Math.round(userTheta / (Math.PI * 2)) * Math.PI * 2;
        userTheta += (home - userTheta) * k;
        userPhi += (0 - userPhi) * k;
      }
      const sg = shiftGoal();
      if (Math.abs(sg.x - frameShift.x) + Math.abs(sg.y - frameShift.y) > 0.0005) {
        frameShift.x += (sg.x - frameShift.x) * k;
        frameShift.y += (sg.y - frameShift.y) * k;
        applyShift();
      }
      uniforms.uEmph.value += (live.current.emph - uniforms.uEmph.value) * (reduce ? 1 : Math.min(1, dt * 3));
      // close to a home the lift would read as a starfield and the wall as a glare: both ease off
      const ease = reduce ? 1 : Math.min(1, dt * 2.5);
      const near = Math.max(0, Math.min(1, (cur.dist - 2.5) / 6));
      uniforms.uLift.value += ((vw === "plan" ? 0.4 : 0.25 + 0.75 * near) - uniforms.uLift.value) * ease;
      uniforms.uGain.value += ((vw === "plan" && !live.current.emph ? 0.6 : 1) - uniforms.uGain.value) * ease;
      wallUniforms.uAlpha.value = Math.min(1, uniforms.uIntro.value * 1.4) * (0.15 + 0.85 * near);
      cur.tx += (goal.tx - cur.tx) * k;
      cur.tz += (goal.tz - cur.tz) * k;
      cur.dist += (goal.dist - cur.dist) * k;
      cur.phi += (goal.phi + userPhi - cur.phi) * k;
      cur.theta += (goal.theta + userTheta - cur.theta) * k;
      const sinP = Math.sin(cur.phi);
      camera.position.set(cur.tx + cur.dist * sinP * Math.sin(cur.theta), cur.dist * Math.cos(cur.phi), cur.tz + cur.dist * sinP * Math.cos(cur.theta));
      camera.lookAt(cur.tx, 0, cur.tz);

      const f = live.current.focus;
      const closeOn = !!f && (mode === "detail" || vw === "close");
      uniforms.uFocusAmt.value += ((closeOn ? 1 : 0) - uniforms.uFocusAmt.value) * (reduce ? 1 : Math.min(1, dt * 2));
      if (f) {
        uniforms.uPulse.value = reduce ? 0.6 : (t * 0.45) % 1.6;
        const w = toWorld(f.lat, f.lon);
        beacon.position.copy(w);
        (beacon.material as LineBasicMaterial).opacity = uniforms.uFocusAmt.value * 0.9;
      }
      if (live.current.stemsRev !== builtStems) buildStems();
      const stemGoal = live.current.stems && !live.current.flat ? 1 : 0;
      stemAmt += (stemGoal - stemAmt) * (reduce ? 1 : Math.min(1, dt * 2.2));
      stemGroup.scale.y = Math.max(0.0001, stemAmt);
      stemGroup.visible = stemAmt > 0.01;
      renderer.render(scene, camera);
      placeTags(el!.clientWidth, el!.clientHeight);
      const moving = !reduce && (mode === "hero" || uniforms.uIntro.value < 1 || Math.abs(goal.dist - cur.dist) > 0.002 || mode === "detail" || Math.abs(stemGoal - stemAmt) > 0.002);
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
        const outline = (await fetch("/d/outline.json")
          .then((r) => r.json())
          .catch(() => null)) as { ring: [number, number][]; places: { name: string; lat: number; lon: number }[] } | null;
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

        let onLand: (x: number, z: number) => boolean = () => true;
        if (outline?.ring?.length) {
          // the county as a slab of land: a dark top, a glowing rim, a wall that fades into the night
          const ring = outline.ring.map(([lon, lat]) => toWorld(lat, lon));
          // a hair inside the rim, so ZIP lines stop short of it
          onLand = (x: number, z: number) => {
            let inside = false;
            for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
              const a = ring[i];
              const b = ring[j];
              if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
            }
            return inside;
          };
          const shape = new Shape();
          ring.forEach((p, i) => (i ? shape.lineTo(p.x, p.z) : shape.moveTo(p.x, p.z)));
          const land = new Mesh(
            new ShapeGeometry(shape).rotateX(Math.PI / 2),
            new MeshBasicMaterial({ color: new Color("#131315"), transparent: true, opacity: 0.92, side: DoubleSide, depthWrite: false }),
          );
          land.position.y = -0.02;
          land.renderOrder = -2;
          scene.add(land);
          const D = 0.55;
          const wp: number[] = [];
          const wt: number[] = [];
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i];
            const b = ring[(i + 1) % ring.length];
            wp.push(a.x, -0.02, a.z, b.x, -0.02, b.z, b.x, -D, b.z, a.x, -0.02, a.z, b.x, -D, b.z, a.x, -D, a.z);
            wt.push(0, 0, 1, 0, 1, 1);
          }
          const wg = new BufferGeometry();
          wg.setAttribute("position", new Float32BufferAttribute(wp, 3));
          wg.setAttribute("aT", new Float32BufferAttribute(wt, 1));
          const wall = new Mesh(wg, new ShaderMaterial({ vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, uniforms: wallUniforms, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
          wall.renderOrder = -3;
          scene.add(wall);
          const rg = new BufferGeometry();
          rg.setAttribute("position", new Float32BufferAttribute(ring.flatMap((p) => [p.x, -0.015, p.z]), 3));
          const rim = new LineLoop(rg, new LineBasicMaterial({ color: new Color("#a9fbe9"), transparent: true, opacity: 0.6, blending: AdditiveBlending }));
          scene.add(rim);
          // a faint survey grid far below, so the county reads as an object over a map table
          const gs: number[] = [];
          const G = -D - 0.25;
          const ext = span * 0.95;
          for (let q = -ext; q <= ext + 1e-6; q += 1) gs.push(q, G, -ext, q, G, ext, -ext, G, q, ext, G, q);
          const gg = new BufferGeometry();
          gg.setAttribute("position", new Float32BufferAttribute(gs, 3));
          scene.add(new LineSegments(gg, new LineBasicMaterial({ color: new Color("#ffffff"), transparent: true, opacity: 0.035 })));
          // labels: the postal towns on the land, neighbours beyond the rim
          const box = tags.current;
          if (box) {
            const mk = (name: string, lat: number, lon: number, kind: string) => {
              const n = document.createElement("span");
              n.className = `scene-place ${kind}`;
              n.textContent = name;
              n.style.opacity = "0";
              box.prepend(n);
              placeEls.push({ n, p: toWorld(lat, lon).setY(0.02), kind });
            };
            for (const pl of outline.places ?? []) mk(pl.name, pl.lat, pl.lon, "town");
            for (const nb of NEIGHBOURS) mk(nb.name, nb.lat, nb.lon, nb.kind);
            planeTag = document.createElement("span");
            planeTag.className = "scene-tag plane";
            planeTag.style.opacity = "0";
            box.appendChild(planeTag);
          }
        }

        if (geo?.features) {
          const segs: number[] = [];
          for (const f of geo.features as { geometry: { type: string; coordinates: number[][][] | number[][][][] } }[]) {
            const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
            for (const poly of polys)
              for (const ring of poly)
                for (let i = 1; i < ring.length; i++) {
                  const a = toWorld(ring[i - 1][1], ring[i - 1][0]);
                  const b = toWorld(ring[i][1], ring[i][0]);
                  // ZIP lines inside the county only: the rim already draws its edge
                  if (!onLand((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
                  segs.push(a.x, -0.01, a.z, b.x, -0.01, b.z);
                }
          }
          const lg = new BufferGeometry();
          lg.setAttribute("position", new Float32BufferAttribute(segs, 3));
          scene.add(new LineSegments(lg, new LineBasicMaterial({ color: new Color("#a1a1aa"), transparent: true, opacity: 0.12, blending: AdditiveBlending })));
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
      for (const { n } of placeEls) n.remove();
      planeTag?.remove();
    };
  }, [mode]);

  // hand new inputs to the render loop, and draw once if it is idle (reduced motion)
  useEffect(() => {
    const l = live.current;
    l.focus = focus;
    l.marks = marks;
    l.hot = hot;
    l.view = view;
    l.emph = emph;
    l.shift = shift;
    l.flat = flat;
    if (l.stems !== stems) {
      l.stems = stems;
      l.stemsRev++;
    }
    (host.current as (HTMLDivElement & { __kick?: () => void }) | null)?.__kick?.();
  }, [focus, marks, hot, view, emph, shift, stems, flat]);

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
      {!failed && (
        <div ref={north} className="scene-north" aria-hidden="true">
          <i>
            <svg viewBox="0 0 24 24">
              <path d="M12 3l4 11-4-2.4L8 14z" />
            </svg>
            <span className="ink">N</span>
          </i>
        </div>
      )}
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
