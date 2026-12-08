"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { WaterClarity } from "@/types/aapda";

interface WaterPurifier3DViewerProps {
  volumeLiters: number;
  clarity: WaterClarity;
  timerProgressPct: number;
  timerRunning: boolean;
  timerDone: boolean;
  className?: string;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.32, 0.24, 0.42);
const COLOR_CLOUDY = new THREE.Color(0x8c683a);
const COLOR_UNTREATED_CLEAR = new THREE.Color(0x7cc7e8);
const COLOR_SAFE_AQUA = new THREE.Color(0x18b6ea);
const COLOR_RIM_IDLE = new THREE.Color(0xdbeafe);
const COLOR_RIM_ACTIVE = new THREE.Color(0x38bdf8);
const COLOR_RIM_DONE = new THREE.Color(0x10b981);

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

export function WaterPurifier3DViewer({
  volumeLiters,
  clarity,
  timerProgressPct,
  timerRunning,
  timerDone,
  className = "",
}: WaterPurifier3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const volumeRef = useRef(volumeLiters);
  const clarityRef = useRef<WaterClarity>(clarity);
  const progressRef = useRef(timerProgressPct);
  const runningRef = useRef(timerRunning);
  const doneRef = useRef(timerDone);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    volumeRef.current = volumeLiters;
    clarityRef.current = clarity;
    progressRef.current = timerProgressPct;
    runningRef.current = timerRunning;
    doneRef.current = timerDone;
  }, [volumeLiters, clarity, timerProgressPct, timerRunning, timerDone]);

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
    keyLight.position.set(1.5, 2.2, 1.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0efff, 0.55);
    fillLight.position.set(-1.7, 1.0, 0.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.75);
    rimLight.position.set(0.2, 1.4, -2.0);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.04, 20);
    camera.position.copy(DEFAULT_CAMERA_POS);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.maxPolarAngle = Math.PI * 0.78;
    controls.autoRotate = !prefersReduced;
    controls.autoRotateSpeed = 0.52;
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

    let loadedRoot: THREE.Object3D | null = null;
    let liquidMesh: THREE.Mesh | null = null;
    let liquidMat: THREE.MeshPhysicalMaterial | null = null;
    const desiredLiquidColor = new THREE.Color(COLOR_UNTREATED_CLEAR);
    let disposed = false;

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const loader = new GLTFLoader();
    loader.load(
      `${basePath}/models/water-purifier.glb`,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scaleFactor = 0.255 / maxDim;

        model.position.sub(center).multiplyScalar(scaleFactor);
        model.scale.setScalar(scaleFactor);

        model.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;

          if (child.name === "Canister_Shell") {
            const oldMats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of oldMats) m?.dispose();
            child.material = new THREE.MeshPhysicalMaterial({
              color: 0xe6f2fa,
              roughness: 0.12,
              metalness: 0.0,
              clearcoat: 1.0,
              clearcoatRoughness: 0.08,
              transparent: true,
              opacity: 0.24,
              depthWrite: false,
              side: THREE.FrontSide,
            });
            child.renderOrder = 2;
          } else if (child.name === "Canister_Liquid") {
            const oldMats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of oldMats) m?.dispose();
            const mat = new THREE.MeshPhysicalMaterial({
              color: COLOR_UNTREATED_CLEAR,
              roughness: 0.16,
              metalness: 0.0,
              clearcoat: 0.4,
              clearcoatRoughness: 0.12,
              transparent: true,
              opacity: 0.78,
            });
            child.material = mat;
            child.renderOrder = 1;
            liquidMesh = child;
            liquidMat = mat;
          } else if (
            child.name === "Dropper_Bottle_Body" ||
            child.name === "Dropper_Bottle_Shoulder"
          ) {
            const oldMats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of oldMats) m?.dispose();
            child.material = new THREE.MeshPhysicalMaterial({
              color: 0x7c2905,
              roughness: 0.1,
              metalness: 0.0,
              clearcoat: 1.0,
              clearcoatRoughness: 0.08,
            });
          }
        });

        scene.add(model);
        loadedRoot = model;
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
      const lerpAlpha = Math.min(1, dt * 6);
      const colorLerp = Math.min(1, dt * 16);

      // Reactive liquid volume height, turbidity/clarity, and germ-kill timer transition
      if (liquidMesh && liquidMat) {
        const clampedL = Math.max(1, Math.min(200, volumeRef.current));
        const normVol = Math.log10(clampedL) / Math.log10(200);
        const targetScaleY = 0.36 + normVol * 0.58;
        liquidMesh.scale.y += (targetScaleY - liquidMesh.scale.y) * lerpAlpha;

        const progressFrac = doneRef.current
          ? 1
          : Math.max(0, Math.min(1, progressRef.current / 100));
        const isCloudy = clarityRef.current === "cloudy";
        const untreatedColor = isCloudy ? COLOR_CLOUDY : COLOR_UNTREATED_CLEAR;
        desiredLiquidColor.copy(untreatedColor).lerp(COLOR_SAFE_AQUA, progressFrac);
        liquidMat.color.lerp(desiredLiquidColor, colorLerp);

        const baseRoughness = isCloudy ? 0.68 : 0.18;
        const targetRoughness = baseRoughness + (0.08 - baseRoughness) * progressFrac;
        liquidMat.roughness += (targetRoughness - liquidMat.roughness) * colorLerp;

        const baseOpacity = isCloudy ? 0.94 : 0.74;
        const targetOpacity = baseOpacity + (0.76 - baseOpacity) * progressFrac;
        liquidMat.opacity += (targetOpacity - liquidMat.opacity) * colorLerp;

        if (runningRef.current && !prefersReduced) {
          liquidMesh.rotation.z = Math.sin(now * 0.004) * 0.014;
          liquidMesh.rotation.x = Math.cos(now * 0.0033) * 0.01;
        } else {
          liquidMesh.rotation.z += (0 - liquidMesh.rotation.z) * lerpAlpha;
          liquidMesh.rotation.x += (0 - liquidMesh.rotation.x) * lerpAlpha;
        }
      }

      const targetRim = doneRef.current
        ? COLOR_RIM_DONE
        : runningRef.current
        ? COLOR_RIM_ACTIVE
        : COLOR_RIM_IDLE;
      const targetRimIntensity = doneRef.current ? 1.25 : runningRef.current ? 1.0 : 0.72;
      rimLight.color.lerp(targetRim, colorLerp);
      rimLight.intensity += (targetRimIntensity - rimLight.intensity) * colorLerp;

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

      if (loadedRoot) {
        disposeMeshMaterials(loadedRoot);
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
      aria-label="Interactive 3D Water Canister and 5% Chlorine Dropper Bottle"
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
