"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface SosBeacon3DViewerProps {
  isActive: boolean;
  isLit: boolean;
  torchMode?: boolean;
  className?: string;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.22, 0.14, 0.36);

const COLOR_CORE_IDLE = new THREE.Color(0x521015);
const COLOR_CORE_PEAK = new THREE.Color(0xfff1f2);
const COLOR_STROBE_RED = new THREE.Color(0xff1e1e);
const COLOR_STROBE_WHITE = new THREE.Color(0xffffff);
const COLOR_STATUS_STANDBY = new THREE.Color(0x10b981);
const COLOR_STATUS_ACTIVE = new THREE.Color(0xef4444);

function createHaloTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, "rgba(255, 245, 245, 1.0)");
  grad.addColorStop(0.22, "rgba(255, 65, 65, 0.9)");
  grad.addColorStop(0.55, "rgba(220, 20, 30, 0.35)");
  grad.addColorStop(1.0, "rgba(220, 20, 30, 0.0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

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

export function SosBeacon3DViewer({
  isActive,
  isLit,
  torchMode = false,
  className = "",
}: SosBeacon3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(isActive);
  const litRef = useRef(isLit);
  const torchRef = useRef(torchMode);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    activeRef.current = isActive;
    litRef.current = isLit;
    torchRef.current = torchMode;
  }, [isActive, isLit, torchMode]);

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
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 20);
    camera.position.copy(DEFAULT_CAMERA_POS);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.9;

    const ambient = new THREE.AmbientLight(0xf8fafc, 0.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
    keyLight.position.set(1.4, 2.2, 1.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.7);
    fillLight.position.set(-1.6, 0.8, 1.1);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.15);
    rimLight.position.set(-0.2, 1.2, -1.8);
    scene.add(rimLight);

    const strobeLight = new THREE.PointLight(0xff1e1e, 0, 1.5, 2);
    strobeLight.position.set(0, 0.06, 0);
    scene.add(strobeLight);

    const haloTexture = createHaloTexture();
    const haloMat = new THREE.SpriteMaterial({
      map: haloTexture ?? undefined,
      color: COLOR_STROBE_RED,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.position.set(0, 0.06, 0);
    haloSprite.scale.setScalar(0.06);
    haloSprite.renderOrder = 3;
    scene.add(haloSprite);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.target.set(0, 0.01, 0);
    controls.update();
    renderer.domElement.style.touchAction = "pan-y";

    const onControlStart = () => {
      renderer.domElement.style.cursor = "grabbing";
    };
    const onControlEnd = () => {
      renderer.domElement.style.cursor = "grab";
    };
    controls.addEventListener("start", onControlStart);
    controls.addEventListener("end", onControlEnd);

    let loadedModel: THREE.Object3D | null = null;
    let modelBaseY = 0;
    const emitterCenter = new THREE.Vector3(0, 0.06, 0);

    const coreMats: THREE.MeshStandardMaterial[] = [];
    const domeMats: THREE.MeshPhysicalMaterial[] = [];
    let statusLedMat: THREE.MeshStandardMaterial | null = null;
    let disposed = false;

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const loader = new GLTFLoader();
    loader.load(
      `${basePath}/models/sos-beacon.glb`,
      (gltf) => {
        if (disposed) {
          disposeMeshMaterials(gltf.scene);
          return;
        }

        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scaleFactor = 0.28 / maxDim;

        model.position.sub(center).multiplyScalar(scaleFactor);
        model.scale.setScalar(scaleFactor);
        model.rotation.y = -0.24;
        modelBaseY = model.position.y;
        model.updateMatrixWorld(true);

        model.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;

          if (
            child.name === "Beacon_Fresnel_Dome" ||
            child.name.startsWith("Beacon_Fresnel_Rib_")
          ) {
            const oldMats = Array.isArray(child.material) ? child.material : [child.material];
            for (const m of oldMats) m?.dispose();
            const glassMat = new THREE.MeshPhysicalMaterial({
              color: 0xf8fafc,
              roughness: 0.08,
              metalness: 0.0,
              clearcoat: 1.0,
              clearcoatRoughness: 0.06,
              transparent: true,
              opacity: child.name === "Beacon_Fresnel_Dome" ? 0.22 : 0.32,
              depthWrite: false,
              emissive: 0xff1e1e,
              emissiveIntensity: 0,
            });
            child.material = glassMat;
            child.renderOrder = 2;
            domeMats.push(glassMat);
          } else if (
            child.name === "Beacon_Core_LED" ||
            child.name === "Beacon_Core_Cap"
          ) {
            const oldMat = Array.isArray(child.material) ? child.material[0] : child.material;
            if (oldMat instanceof THREE.MeshStandardMaterial) {
              const cloned = oldMat.clone();
              cloned.color.copy(COLOR_CORE_IDLE);
              cloned.emissive.copy(COLOR_STROBE_RED);
              cloned.emissiveIntensity = 0.25;
              child.material = cloned;
              coreMats.push(cloned);
            }
            if (child.name === "Beacon_Core_LED") {
              const coreBox = new THREE.Box3().setFromObject(child);
              coreBox.getCenter(emitterCenter);
              emitterCenter.y += 0.008;
            }
          } else if (child.name === "Beacon_Status_LED") {
            const oldMat = Array.isArray(child.material) ? child.material[0] : child.material;
            if (oldMat instanceof THREE.MeshStandardMaterial) {
              const cloned = oldMat.clone();
              cloned.color.copy(COLOR_STATUS_STANDBY);
              cloned.emissive.copy(COLOR_STATUS_STANDBY);
              cloned.emissiveIntensity = 0.4;
              child.material = cloned;
              statusLedMat = cloned;
            }
          }
        });

        strobeLight.position.copy(emitterCenter);
        haloSprite.position.copy(emitterCenter);

        loadedModel = model;
        scene.add(model);
        setStatus("ready");
      },
      undefined,
      () => {
        if (!disposed) setStatus("error");
      }
    );

    const BASE_FOV = 34;
    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w < 2 || h < 2) return;
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov =
        aspect < 1.15 ? Math.min(46, BASE_FOV / Math.max(aspect / 1.15, 0.74)) : BASE_FOV;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.5 : 2)
      );
      renderer.setSize(w, h, false);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let prevTime = performance.now();
    let strobeLevel = 0;
    const tempCoreColor = new THREE.Color();
    const tempEmissiveColor = new THREE.Color();

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden || container.clientWidth === 0 || container.clientHeight === 0) {
        prevTime = now;
        return;
      }
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      const t = now * 0.001;

      const active = activeRef.current;
      const lit = litRef.current;
      const torch = torchRef.current;

      const targetStrobe = lit ? 1.0 : torch ? 0.85 : 0.0;
      const rate = targetStrobe > strobeLevel ? 42 : 18;
      strobeLevel += (targetStrobe - strobeLevel) * Math.min(1, dt * rate);

      const isWhiteBeam = torch && !lit;
      tempEmissiveColor.copy(isWhiteBeam ? COLOR_STROBE_WHITE : COLOR_STROBE_RED);

      // Update Xenon emitter core materials
      tempCoreColor.copy(COLOR_CORE_IDLE).lerp(COLOR_CORE_PEAK, strobeLevel);
      for (const mat of coreMats) {
        mat.color.copy(tempCoreColor);
        mat.emissive.copy(tempEmissiveColor);
        mat.emissiveIntensity = 0.25 + strobeLevel * 9.5;
      }

      // Fresnel dome internal refraction catch
      for (const dMat of domeMats) {
        dMat.emissive.copy(tempEmissiveColor);
        dMat.emissiveIntensity = strobeLevel * 1.15;
      }

      // Real dynamic point light illuminating cage, clip, & barrel
      strobeLight.color.copy(tempEmissiveColor);
      strobeLight.intensity = strobeLevel * 7.5;

      // Volumetric additive optical halo
      haloMat.color.copy(tempEmissiveColor);
      haloMat.opacity = strobeLevel * 0.85;
      const haloScale = 0.06 + strobeLevel * 0.18;
      haloSprite.scale.setScalar(haloScale);

      if (loadedModel) {
        if (!prefersReduced) {
          loadedModel.position.y = modelBaseY + Math.sin(t * 1.8) * 0.0022;
          loadedModel.rotation.y = -0.24 + Math.sin(t * 0.55) * 0.12;
        }
        strobeLight.position.set(
          emitterCenter.x,
          emitterCenter.y + (loadedModel.position.y - modelBaseY),
          emitterCenter.z
        );
        haloSprite.position.copy(strobeLight.position);
      }

      // Front status LED standby locator pulse vs transmitting SOS indicator
      if (statusLedMat) {
        if (active || torch) {
          statusLedMat.color.copy(COLOR_STATUS_ACTIVE);
          statusLedMat.emissive.copy(COLOR_STATUS_ACTIVE);
          statusLedMat.emissiveIntensity = lit ? 2.6 : 0.65;
        } else {
          const cycle = t % 2.2;
          const pulse = cycle < 0.22 ? Math.sin((cycle / 0.22) * Math.PI) : 0;
          statusLedMat.color.copy(COLOR_STATUS_STANDBY);
          statusLedMat.emissive.copy(COLOR_STATUS_STANDBY);
          statusLedMat.emissiveIntensity = 0.35 + pulse * 2.2;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      controls.dispose();

      if (loadedModel) {
        scene.remove(loadedModel);
        disposeMeshMaterials(loadedModel);
      }

      haloMat.dispose();
      haloTexture?.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      aria-label="Interactive 3D tactical SOS strobe beacon"
    >
      <div ref={mountRef} className="h-full w-full" />

      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-red-500/30 border-t-red-500" />
        </div>
      )}

      {status === "error" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3 text-center font-mono text-[11px] text-muted">
          3D beacon unavailable
        </div>
      )}
    </div>
  );
}
