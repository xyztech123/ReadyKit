"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface FirstAidKit3DViewerProps {
  packedCount?: number;
  readinessPct?: number;
  className?: string;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.41, 0.31, 0.46);
const COLOR_IDLE_RIM = new THREE.Color(0xdbeafe);
const COLOR_PROGRESS_RIM = new THREE.Color(0xf59e0b);
const COLOR_READY_RIM = new THREE.Color(0x10b981);

export function FirstAidKit3DViewer({
  packedCount = 0,
  readinessPct = 0,
  className = "",
}: FirstAidKit3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const packedCountRef = useRef(packedCount);
  const readinessPctRef = useRef(readinessPct);
  const prevPackedRef = useRef(packedCount);
  const prevPctRef = useRef(readinessPct);
  const pulseRef = useRef(0);
  const celebrateSpinRef = useRef(0);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    packedCountRef.current = packedCount;
    readinessPctRef.current = readinessPct;

    if (packedCount > prevPackedRef.current) {
      pulseRef.current = 1.0;
    }
    if (readinessPct >= 100 && prevPctRef.current < 100) {
      celebrateSpinRef.current = 1.0;
    }
    prevPackedRef.current = packedCount;
    prevPctRef.current = readinessPct;
  }, [packedCount, readinessPct]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      const id = window.requestAnimationFrame(() => setStatus("error"));
      return () => window.cancelAnimationFrame(id);
    }

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.5 : 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.cursor = "grab";

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;
    roomEnv.dispose();
    pmrem.dispose();

    const keyLight = new THREE.DirectionalLight(0xfffcf8, 1.35);
    keyLight.position.set(1.6, 2.2, 1.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe2eeff, 0.55);
    fillLight.position.set(-1.8, 1.0, 0.9);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.75);
    rimLight.position.set(0.2, 1.4, -2.1);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.04, 20);
    camera.position.copy(DEFAULT_CAMERA_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.maxPolarAngle = Math.PI * 0.76;
    controls.autoRotate = !prefersReduced;
    controls.autoRotateSpeed = 0.65;
    renderer.domElement.style.touchAction = "pan-y";

    const onControlStart = () => {
      controls.autoRotate = false;
      renderer.domElement.style.cursor = "grabbing";
    };
    const onControlEnd = () => {
      renderer.domElement.style.cursor = "grab";
    };
    controls.addEventListener("start", onControlStart);
    controls.addEventListener("end", onControlEnd);

    let kitGroup: THREE.Group | null = null;
    let baseScale = 1;
    let baseY = 0;
    let disposed = false;

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const loader = new GLTFLoader();
    loader.load(
      `${basePath}/models/first-aid-kit.glb`,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        baseScale = 0.36 / maxDim;

        model.position.sub(center).multiplyScalar(baseScale);
        model.scale.setScalar(baseScale);

        const group = new THREE.Group();
        group.add(model);
        baseY = group.position.y;
        scene.add(group);
        kitGroup = group;
        setStatus("ready");
      },
      undefined,
      () => {
        if (!disposed) {
          setStatus("error");
        }
      }
    );

    const BASE_FOV = 32;
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w < 2 || h < 2) continue;
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov =
          aspect < 1.15 ? Math.min(46, BASE_FOV / Math.max(aspect / 1.15, 0.74)) : BASE_FOV;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(
          Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.5 : 2)
        );
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden || container.clientWidth === 0 || container.clientHeight === 0) {
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Update rim light color smoothly to reflect Go-Bag readiness status
      const pct = readinessPctRef.current;
      const targetColor =
        pct >= 100 ? COLOR_READY_RIM : pct > 0 ? COLOR_PROGRESS_RIM : COLOR_IDLE_RIM;
      const targetIntensity = pct >= 100 ? 1.25 : pct > 0 ? 0.95 : 0.65;
      if (rimLightRef.current) {
        rimLightRef.current.color.lerp(targetColor, Math.min(1, dt * 6));
        rimLightRef.current.intensity +=
          (targetIntensity - rimLightRef.current.intensity) * Math.min(1, dt * 6);
      }

      // Reactive settle hop when packing an item & subtle celebratory turn at 100%
      if (kitGroup && !prefersReduced) {
        if (pulseRef.current > 0.001) {
          pulseRef.current = Math.max(0, pulseRef.current - dt / 0.28);
          const wave = Math.sin(pulseRef.current * Math.PI);
          kitGroup.position.y = baseY + wave * 0.012;
          kitGroup.scale.setScalar(1 + wave * 0.045);
        } else {
          kitGroup.position.y = baseY;
          kitGroup.scale.setScalar(1);
        }

        if (celebrateSpinRef.current > 0.001) {
          const prev = celebrateSpinRef.current;
          celebrateSpinRef.current = Math.max(0, prev - dt / 0.65);
          const delta = prev - celebrateSpinRef.current;
          kitGroup.rotation.y += delta * Math.PI * 0.65;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      controls.dispose();
      rimLightRef.current = null;

      if (kitGroup) {
        kitGroup.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const mat of mats) {
              mat?.dispose();
            }
          }
        });
      }

      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      aria-label="3D Go-Bag First-Aid Kit Readiness Indicator"
    >
      <div ref={mountRef} className="h-full w-full" />

      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-5 w-20 animate-pulse rounded-full bg-surface-elevated" />
        </div>
      )}
    </div>
  );
}
