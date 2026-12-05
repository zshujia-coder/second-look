"use client";

/**
 * The hero: every residential parcel in Prince George's County (points.bin, ≤150k) as a glowing
 * point field shaped like the county. Colour = SDAT value / model value: cool where the assessment
 * is in line, amber where it runs above our estimate. Over-assessed parcels also sit slightly
 * higher, so the slow tilt gives them parallax.
 *
 * three.js Points + one ShaderMaterial. Cursor = a lens that magnifies and brightens nearby
 * parcels. DPR clamped to 1.75, paused off-screen and when the tab is hidden; under
 * prefers-reduced-motion it renders still frames only (on load, resize and pointer move).
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { loadPoints } from "@/lib/data";
import type { PointsHeader } from "@/lib/types";

const VERT = /* glsl */ `
  attribute float aRatio;
  attribute float aSeed;
  uniform float uTime;
  uniform float uIntro;
  uniform float uSize;
  uniform vec2 uMouse;
  uniform float uLens;
  uniform float uLensR;
  uniform vec2 uDomain;
  uniform float uFlag;
  uniform float uGain;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;

  const vec3 COOL = vec3(0.62, 0.84, 1.0);
  const vec3 DEEP = vec3(0.36, 0.55, 0.80);
  const vec3 AMBER = vec3(1.0, 0.62, 0.26);

  void main() {
    vec3 p = position;
    // over-assessed parcels rise a little (relief), so the tilt gives them parallax
    float over = smoothstep(1.0, uDomain.y, aRatio);
    float under = smoothstep(1.0, uDomain.x, aRatio);
    p.z += over * 0.09;
    // intro: each parcel drops into place on its own delay
    float t = clamp(uIntro * 1.6 - aSeed * 0.6, 0.0, 1.0);
    t = 1.0 - pow(1.0 - t, 3.0);
    p.z += (1.0 - t) * (0.6 + aSeed * 0.8);
    // lens: magnify around the cursor
    vec2 d = p.xy - uMouse;
    float dist = length(d);
    float lens = uLens * (1.0 - smoothstep(0.0, uLensR, dist));
    p.xy += d * lens * 0.35;
    // breathing shimmer
    float tw = 0.85 + 0.15 * sin(uTime * (0.6 + aSeed) + aSeed * 40.0);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uScale * (1.0 + lens * 1.4 + over * 0.6) * (3.2 / -mv.z);

    vec3 c = mix(COOL, DEEP, under * 0.6);
    c = mix(c, AMBER, pow(over, 0.8));
    float flagged = step(uFlag, aRatio);
    vColor = c * (1.0 + lens * 0.6);
    vAlpha = uGain * t * tw * (0.26 + over * 0.45 + flagged * 0.35 + lens * 0.3);
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    float a = smoothstep(0.5, 0.0, r);
    a = a * a;
    if (a < 0.01) discard;
    // AdditiveBlending is src.rgb * src.a + dst, so the colour is NOT premultiplied here.
    gl_FragColor = vec4(vColor, min(1.0, a * vAlpha));
  }
`;

export interface FieldStats {
  count: number;
  downsampledFrom: number | null;
  share: number;
}

export function ParcelField({ className, onReady, flagRatio }: { className?: string; onReady?: (s: FieldStats) => void; flagRatio?: number | null }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const flagRef = useRef(flagRatio ?? null);
  const readyRef = useRef(onReady);
  useEffect(() => {
    flagRef.current = flagRatio ?? null;
    readyRef.current = onReady;
  });

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let raf = 0;
    const cleanups: (() => void)[] = [];

    (async () => {
      let pts: { header: PointsHeader & { downsampled_from?: number }; data: Float32Array };
      try {
        pts = await loadPoints();
      } catch (e) {
        if (!disposed) setFailed(String((e as Error)?.message ?? e));
        return;
      }
      if (disposed) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
      } catch {
        setFailed("webgl");
        return;
      }
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);

      const { header, data } = pts;
      const stride = header.stride;
      const n = Math.floor(data.length / stride);
      const [minLon, minLat, maxLon, maxLat] = header.bounds;
      const cLon = (minLon + maxLon) / 2;
      const cLat = (minLat + maxLat) / 2;
      const kx = Math.cos((cLat * Math.PI) / 180);
      const spanY = maxLat - minLat;
      const spanX = (maxLon - minLon) * kx;
      const scale = 2 / Math.max(spanX, spanY);

      const pos = new Float32Array(n * 3);
      const ratio = new Float32Array(n);
      const seed = new Float32Array(n);
      let over = 0;
      const t2 = flagRef.current;
      for (let i = 0; i < n; i++) {
        const lon = data[i * stride];
        const lat = data[i * stride + 1];
        const r = data[i * stride + 2];
        pos[i * 3] = (lon - cLon) * kx * scale;
        pos[i * 3 + 1] = (lat - cLat) * scale;
        pos[i * 3 + 2] = 0;
        ratio[i] = Number.isFinite(r) ? r : 1;
        // deterministic per-parcel seed (no Math.random: same field every load)
        const h = Math.sin(i * 12.9898 + lon * 78.233) * 43758.5453;
        seed[i] = h - Math.floor(h);
        if (t2 != null && r > t2) over++;
      }
      readyRef.current?.({ count: n, downsampledFrom: header.downsampled_from ?? null, share: n ? over / n : 0 });

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aRatio", new THREE.BufferAttribute(ratio, 1));
      geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
      const uniforms = {
        uTime: { value: 0 },
        uIntro: { value: reduce ? 1 : 0 },
        uSize: { value: 1.7 },
        uMouse: { value: new THREE.Vector2(99, 99) },
        uLens: { value: 0 },
        uLensR: { value: 0.18 },
        uDomain: { value: new THREE.Vector2(header.ratio_domain[0], header.ratio_domain[1]) },
        uFlag: { value: t2 ?? 1e9 },
        uGain: { value: 1 },
        uScale: { value: 1 },
      };
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      // A second pass of the same points, large and faint, reads as a soft glow (no post-processing).
      const haloUniforms = { ...uniforms, uGain: { value: 0.06 }, uScale: { value: 7 } };
      const halo = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: haloUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const group = new THREE.Group();
      group.add(new THREE.Points(geo, halo));
      group.add(new THREE.Points(geo, mat));
      const scene = new THREE.Scene();
      scene.add(group);
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      camera.position.set(0, 0, 3.6);

      // Layout: county on the right on wide screens, centred and lower on phones.
      let w = 1;
      let h = 1;
      const layout = () => {
        w = el.clientWidth || 1;
        h = el.clientHeight || 1;
        renderer!.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
        const visW = visH * camera.aspect;
        const wide = w >= 900;
        // Phones get their own band under the search box, so the county fills it, centred.
        const fit = wide ? Math.min((visH * 0.8) / 2, (visW * 0.5) / (spanX * scale)) : Math.min((visH * 0.86) / 2, (visW * 0.9) / (spanX * scale));
        group.scale.setScalar(fit);
        group.position.set(wide ? visW * 0.2 : 0, wide ? -visH * 0.05 : 0, 0);
        // Additive points blow out to white when the same 150k parcels land on a small canvas. Keep
        // the light per pixel constant: k = the county's on-screen height against the 720 px desktop
        // reference; points shrink with √k and gain makes up the rest (brightness ∝ size² · gain / k²).
        const k = Math.min(1, (h * (wide ? 0.8 : 0.86)) / 720);
        const sf = Math.min(1, Math.max(0.55, Math.sqrt(k)));
        const g = Math.min(0.8, Math.max(0.2, (1.2 * k * k) / (sf * sf)));
        uniforms.uSize.value = 2.1 * sf * renderer!.getPixelRatio();
        uniforms.uGain.value = g;
        haloUniforms.uGain.value = 0.06 * g;
      };
      layout();

      // Pointer → lens position in the group's local plane.
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const hit = new THREE.Vector3();
      let lensTarget = 0;
      let tiltX = 0;
      let tiltY = 0;
      const mouseLocal = new THREE.Vector2(99, 99);
      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom) {
          lensTarget = 0;
          return;
        }
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        tiltX = ndc.x;
        tiltY = ndc.y;
        group.updateMatrixWorld();
        ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectPlane(plane, hit)) {
          group.worldToLocal(hit);
          mouseLocal.set(hit.x, hit.y);
          lensTarget = e.pointerType === "touch" ? 0 : 1;
        }
        if (reduce) {
          uniforms.uMouse.value.copy(mouseLocal);
          uniforms.uLens.value = lensTarget * 0.6;
          renderer!.render(scene, camera);
        }
      };
      const onLeave = () => {
        lensTarget = 0;
        if (reduce) {
          uniforms.uLens.value = 0;
          renderer!.render(scene, camera);
        }
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      cleanups.push(() => {
        window.removeEventListener("pointermove", onMove);
        document.documentElement.removeEventListener("pointerleave", onLeave);
      });

      const ro = new ResizeObserver(() => {
        layout();
        if (reduce || !running) renderer!.render(scene, camera);
      });
      ro.observe(el);
      cleanups.push(() => ro.disconnect());

      const startedAt = performance.now();
      let running = false;
      let visible = true;
      let last = performance.now();
      let elapsed = 0;
      const tick = (now: number) => {
        raf = 0;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        elapsed += dt;
        uniforms.uTime.value = elapsed;
        // wall-clock intro, so a slow first frame never leaves parcels mid-flight
        uniforms.uIntro.value = Math.min(1, (now - startedAt) / 2200);
        // ease lens + mouse
        uniforms.uLens.value += (lensTarget - uniforms.uLens.value) * Math.min(1, dt * 6);
        uniforms.uMouse.value.lerp(mouseLocal, Math.min(1, dt * 10));
        // slow drift + parallax tilt toward the cursor
        group.rotation.z = Math.sin(elapsed * 0.05) * 0.035;
        group.rotation.x += (-0.18 - tiltY * 0.12 - group.rotation.x) * Math.min(1, dt * 2);
        group.rotation.y += (tiltX * 0.16 - group.rotation.y) * Math.min(1, dt * 2);
        renderer!.render(scene, camera);
        if (running) raf = requestAnimationFrame(tick);
      };
      const start = () => {
        if (running || reduce || !visible || document.hidden) return;
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      };
      const stop = () => {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      };
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) start();
        else stop();
      });
      io.observe(el);
      const onVis = () => (document.hidden ? stop() : start());
      document.addEventListener("visibilitychange", onVis);
      cleanups.push(() => {
        io.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        stop();
      });

      if (reduce) {
        group.rotation.x = -0.18;
        renderer.render(scene, camera);
      } else start();

      cleanups.push(() => {
        geo.dispose();
        mat.dispose();
        halo.dispose();
      });
    })();

    return () => {
      disposed = true;
      cleanups.forEach((c) => c());
      if (raf) cancelAnimationFrame(raf);
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      }
    };
  }, []);

  return (
    <div ref={wrap} className={className} data-parcel-field={failed ? "failed" : "live"}>
      {failed && <span className="sr-only">Parcel map unavailable</span>}
    </div>
  );
}
