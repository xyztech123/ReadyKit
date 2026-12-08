"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type StormZone = "idle" | "danger" | "caution" | "distant";

interface StormCloud3DViewerProps {
  zone: StormZone;
  isTiming: boolean;
  flashTrigger: number;
  className?: string;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.30, 0.14, 0.42);
const COLOR_DANGER = new THREE.Color(0xff381c);
const COLOR_CAUTION = new THREE.Color(0xf59e0b);
const COLOR_DISTANT = new THREE.Color(0x10b981);
const COLOR_IDLE = new THREE.Color(0xf59e0b);
const COLOR_STRIKE_CORE = new THREE.Color(0xfff4d6);

function disposeMeshMaterials(root: THREE.Object3D) {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        mat?.dispose();
      }
    }
  });
}

function getZoneColor(zone: StormZone): THREE.Color {
  if (zone === "danger") return COLOR_DANGER;
  if (zone === "caution") return COLOR_CAUTION;
  if (zone === "distant") return COLOR_DISTANT;
  return COLOR_IDLE;
}

export function StormCloud3DViewer({
  zone,
  isTiming,
  flashTrigger,
  className = "",
}: StormCloud3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const zoneRef = useRef<StormZone>(zone);
  const timingRef = useRef(isTiming);
  const prevFlashRef = useRef(flashTrigger);
  const strikeFlashRef = useRef(0);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    zoneRef.current = zone;
    timingRef.current = isTiming;
    if (flashTrigger > prevFlashRef.current) {
      strikeFlashRef.current = 1.0;
    }
    prevFlashRef.current = flashTrigger;
  }, [zone, isTiming, flashTrigger]);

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
    renderer.toneMappingExposure = 1.08;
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
    scene.environmentIntensity = 0.55;
    roomEnv.dispose();
    pmrem.dispose();

    const rimTopLight = new THREE.DirectionalLight(0xcbd5e1, 1.05);
    rimTopLight.position.set(1.2, 2.2, 1.1);
    scene.add(rimTopLight);

    const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.45);
    fillLight.position.set(-1.6, 0.6, 0.9);
    scene.add(fillLight);

    // Internal under-cloud point light synced to lightning discharges
    const underLight = new THREE.PointLight(0xf59e0b, 0.6, 1.35, 2.0);
    underLight.position.set(0.0, -0.045, 0.02);
    scene.add(underLight);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.04, 20);
    camera.position.copy(DEFAULT_CAMERA_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.78;
    controls.autoRotate = !prefersReduced;
    controls.autoRotateSpeed = 0.45;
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

    let stormGroup: THREE.Group | null = null;
    let cloudMesh: THREE.Mesh | null = null;
    let boltMesh: THREE.Mesh | null = null;
    let boltMat: THREE.MeshStandardMaterial | null = null;
    const workingEmissive = new THREE.Color(COLOR_IDLE);
    let disposed = false;

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const loader = new GLTFLoader();
    loader.load(
      `${basePath}/models/storm-cloud.glb`,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scaleFactor = 0.34 / maxDim;

        model.position.sub(center).multiplyScalar(scaleFactor);
        model.scale.setScalar(scaleFactor);

        model.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          const oldMats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of oldMats) m?.dispose();

          if (child.name === "Storm_Cloud") {
            child.material = new THREE.MeshStandardMaterial({
              color: 0x262e3d,
              roughness: 0.92,
              metalness: 0.02,
            });
            cloudMesh = child;
          } else if (child.name === "Lightning_Bolt") {
            const mat = new THREE.MeshStandardMaterial({
              color: 0xfff5db,
              emissive: COLOR_IDLE,
              emissiveIntensity: 1.4,
              roughness: 0.2,
              metalness: 0.05,
            });
            child.material = mat;
            boltMesh = child;
            boltMat = mat;
          }
        });

        const group = new THREE.Group();
        group.add(model);
        scene.add(group);
        stormGroup = group;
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
      const lerpAlpha = Math.min(1, dt * 12);
      const tSec = now * 0.001;

      const curZone = zoneRef.current;
      const zoneColor = getZoneColor(curZone);

      // Periodic storm discharge envelope based on danger proximity
      let pulse = 0;
      if (!prefersReduced) {
        if (curZone === "danger") {
          const cycle = (tSec * 0.62) % 1;
          pulse =
            cycle < 0.07 ? 1.0 : cycle > 0.12 && cycle < 0.18 ? 0.72 : 0.12;
        } else if (curZone === "caution") {
          const cycle = (tSec * 0.38) % 1;
          pulse = cycle < 0.08 ? 0.85 : 0.08;
        } else if (curZone === "distant") {
          const cycle = (tSec * 0.24) % 1;
          pulse = cycle < 0.07 ? 0.45 : 0.02;
        } else {
          pulse = 0.04 + 0.04 * Math.sin(tSec * 1.4);
        }
      }

      // Immediate sharp strike spike when user clicks "Saw Lightning"
      let strikeBoost = 0;
      if (strikeFlashRef.current > 0.001) {
        strikeFlashRef.current = Math.max(0, strikeFlashRef.current - dt / 0.48);
        const s = strikeFlashRef.current;
        const doublePeak = s > 0.65 ? (s - 0.65) / 0.35 : Math.sin((s / 0.65) * Math.PI);
        strikeBoost = Math.max(0, doublePeak) * 1.65;
      }

      if (boltMat) {
        const baseIntensity =
          curZone === "danger"
            ? 2.2
            : curZone === "caution"
            ? 1.5
            : curZone === "distant"
            ? 1.0
            : 0.75;
        const targetIntensity = baseIntensity + pulse * 2.4 + strikeBoost * 3.8;
        boltMat.emissiveIntensity += (targetIntensity - boltMat.emissiveIntensity) * lerpAlpha;

        const coreBlend = Math.min(1, strikeBoost * 0.55 + (pulse > 0.65 ? 0.35 : 0));
        workingEmissive.copy(zoneColor).lerp(COLOR_STRIKE_CORE, coreBlend);
        boltMat.emissive.lerp(workingEmissive, lerpAlpha);
        boltMat.color.lerp(coreBlend > 0.25 ? COLOR_STRIKE_CORE : zoneColor, lerpAlpha);
      }

      const targetLightColor = strikeBoost > 0.3 ? COLOR_STRIKE_CORE : zoneColor;
      underLight.color.lerp(targetLightColor, lerpAlpha);
      const baseLight =
        curZone === "danger" ? 1.15 : curZone === "caution" ? 0.75 : curZone === "distant" ? 0.42 : 0.3;
      const targetLightIntensity = baseLight + pulse * 2.4 + strikeBoost * 4.2;
      underLight.intensity += (targetLightIntensity - underLight.intensity) * lerpAlpha;

      if (stormGroup && !prefersReduced) {
        const floatAmp = curZone === "danger" ? 0.0045 : 0.0025;
        stormGroup.position.y = Math.sin(tSec * 1.35) * floatAmp;
        if (boltMesh && (strikeBoost > 0.2 || (timingRef.current && pulse > 0.6))) {
          boltMesh.rotation.z = Math.sin(now * 0.09) * 0.015;
        } else if (boltMesh) {
          boltMesh.rotation.z += (0 - boltMesh.rotation.z) * lerpAlpha;
        }
      }

      if (cloudMesh && cloudMesh.material instanceof THREE.MeshStandardMaterial) {
        const targetCloudTint =
          curZone === "danger" ? 0x1e2430 : curZone === "caution" ? 0x252d3c : 0x2a3342;
        cloudMesh.material.color.lerp(new THREE.Color(targetCloudTint), Math.min(1, dt * 4));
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

      if (stormGroup) {
        disposeMeshMaterials(stormGroup);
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
      aria-label="Live 3D Storm Cloud and Lightning Proximity Indicator"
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
