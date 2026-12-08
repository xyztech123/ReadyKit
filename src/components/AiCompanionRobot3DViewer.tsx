"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface AiCompanionRobot3DViewerProps {
  isHovered?: boolean;
  className?: string;
}

interface RestTransform {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
}

interface BotRig {
  root: THREE.Object3D;
  head: { obj: THREE.Object3D; rest: RestTransform } | null;
  eyeL: {
    obj: THREE.Object3D;
    rest: RestTransform;
    mat: THREE.MeshStandardMaterial | null;
  } | null;
  eyeR: {
    obj: THREE.Object3D;
    rest: RestTransform;
    mat: THREE.MeshStandardMaterial | null;
  } | null;
  armL: { obj: THREE.Object3D; rest: RestTransform } | null;
  armR: { obj: THREE.Object3D; rest: RestTransform } | null;
  chestCore: { mat: THREE.MeshStandardMaterial | null } | null;
  thrusterGlow: { mat: THREE.MeshStandardMaterial | null } | null;
  beaconLed: { mat: THREE.MeshStandardMaterial | null } | null;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.03, 0.035, 0.44);

function centerMeshPivot(obj: THREE.Object3D) {
  if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
  obj.geometry.computeBoundingBox();
  const box = obj.geometry.boundingBox;
  if (!box) return;
  const center = box.getCenter(new THREE.Vector3());
  if (center.lengthSq() < 1e-10) return;
  obj.geometry.translate(-center.x, -center.y, -center.z);
  obj.geometry.computeBoundingBox();
  const worldOffset = center.clone().multiply(obj.scale).applyEuler(obj.rotation);
  obj.position.add(worldOffset);
}

function captureRest(obj: THREE.Object3D): RestTransform {
  return {
    pos: obj.position.clone(),
    rot: obj.rotation.clone(),
    scale: obj.scale.clone(),
  };
}

function getClonedStandardMat(obj: THREE.Object3D): THREE.MeshStandardMaterial | null {
  let result: THREE.MeshStandardMaterial | null = null;
  obj.traverse((child) => {
    if (result) return;
    if (child instanceof THREE.Mesh && child.material) {
      const mat = Array.isArray(child.material) ? child.material[0] : child.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        const cloned = mat.clone();
        child.material = cloned;
        result = cloned;
      }
    }
  });
  return result;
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

export function AiCompanionRobot3DViewer({
  isHovered = false,
  className = "",
}: AiCompanionRobot3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(isHovered);
  const pointerOffsetRef = useRef({ x: -0.25, y: 0.1 });

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    hoveredRef.current = isHovered;
  }, [isHovered]);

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
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.pointerEvents = "none";
    renderer.domElement.style.touchAction = "manipulation";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 20);
    camera.position.copy(DEFAULT_CAMERA_POS);
    camera.lookAt(0, 0.005, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.9;

    const ambient = new THREE.AmbientLight(0xf8fafc, 0.55);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    keyLight.position.set(1.2, 2.0, 1.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.75);
    fillLight.position.set(-1.5, 0.9, 1.1);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.15);
    rimLight.position.set(-0.1, 1.4, -1.8);
    scene.add(rimLight);

    let loadedModel: THREE.Object3D | null = null;
    let modelBaseY = 0;
    let rig: BotRig | null = null;
    let disposed = false;

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const loader = new GLTFLoader();
    loader.load(
      `${basePath}/models/ai-companion-robot.glb`,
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
        const scaleFactor = 0.175 / maxDim;

        model.position.sub(center).multiplyScalar(scaleFactor);
        model.scale.setScalar(scaleFactor);
        modelBaseY = model.position.y;

        const findNode = (name: string): THREE.Object3D | null => {
          let found: THREE.Object3D | null = null;
          model.traverse((child) => {
            if (!found && child.name === name) {
              found = child;
            }
          });
          return found;
        };

        const rootNode = findNode("AiBot_Root") ?? model;
        const headObj = findNode("AiBot_Head");
        const eyeLObj = findNode("AiBot_Eye_L");
        const eyeRObj = findNode("AiBot_Eye_R");
        const armLObj = findNode("AiBot_Arm_L");
        const armRObj = findNode("AiBot_Arm_R");
        const coreObj = findNode("AiBot_Chest_Core");
        const thrusterObj = findNode("AiBot_Thruster_Glow");
        const beaconObj = findNode("AiBot_Beacon_LED");

        if (eyeLObj) centerMeshPivot(eyeLObj);
        if (eyeRObj) centerMeshPivot(eyeRObj);

        rig = {
          root: rootNode,
          head: headObj ? { obj: headObj, rest: captureRest(headObj) } : null,
          eyeL: eyeLObj
            ? {
                obj: eyeLObj,
                rest: captureRest(eyeLObj),
                mat: getClonedStandardMat(eyeLObj),
              }
            : null,
          eyeR: eyeRObj
            ? {
                obj: eyeRObj,
                rest: captureRest(eyeRObj),
                mat: getClonedStandardMat(eyeRObj),
              }
            : null,
          armL: armLObj ? { obj: armLObj, rest: captureRest(armLObj) } : null,
          armR: armRObj ? { obj: armRObj, rest: captureRest(armRObj) } : null,
          chestCore: coreObj ? { mat: getClonedStandardMat(coreObj) } : null,
          thrusterGlow: thrusterObj ? { mat: getClonedStandardMat(thrusterObj) } : null,
          beaconLed: beaconObj ? { mat: getClonedStandardMat(beaconObj) } : null,
        };

        loadedModel = model;
        scene.add(model);
        setStatus("ready");
      },
      undefined,
      () => {
        if (!disposed) setStatus("error");
      }
    );

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const vw = Math.max(window.innerWidth * 0.5, 320);
      const vh = Math.max(window.innerHeight * 0.5, 320);
      pointerOffsetRef.current.x = THREE.MathUtils.clamp((e.clientX - cx) / vw, -1, 1);
      pointerOffsetRef.current.y = THREE.MathUtils.clamp((e.clientY - cy) / vh, -1, 1);
    };

    if (!prefersReduced) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w < 2 || h < 2) return;
      camera.aspect = w / h;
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
    let hoverBlend = hoveredRef.current ? 1 : 0;
    let lookX = pointerOffsetRef.current.x;
    let lookY = pointerOffsetRef.current.y;

    let blinkTimer = 1.9;
    let blinkElapsed = -1;
    let pendingDoubleBlink = false;

    const BLINK_CLOSE = 0.052;
    const BLINK_HOLD = 0.032;
    const BLINK_OPEN = 0.115;
    const BLINK_TOTAL = BLINK_CLOSE + BLINK_HOLD + BLINK_OPEN;

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden || container.clientWidth === 0 || container.clientHeight === 0) {
        prevTime = now;
        return;
      }
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      const t = now * 0.001;

      const hovered = hoveredRef.current;
      hoverBlend += ((hovered ? 1 : 0) - hoverBlend) * Math.min(1, dt * 8);

      lookX += (pointerOffsetRef.current.x - lookX) * Math.min(1, dt * 5.5);
      lookY += (pointerOffsetRef.current.y - lookY) * Math.min(1, dt * 5.5);

      if (rig && loadedModel) {
        if (!prefersReduced) {
          // Smooth anti-gravity hover float
          loadedModel.position.y =
            modelBaseY + Math.sin(t * 2.2) * 0.0045 + hoverBlend * 0.003;

          // Subtle body poise oriented slightly toward the viewer & Ask AI button
          loadedModel.rotation.y = -0.10 + lookX * 0.14 + Math.sin(t * 0.7) * 0.03;

          // Cursor-tracking head turn + curious hover tilt
          if (rig.head) {
            const { obj, rest } = rig.head;
            const targetPitch = THREE.MathUtils.clamp(lookY * 0.2, -0.22, 0.22);
            const targetYaw = THREE.MathUtils.clamp(lookX * 0.34, -0.38, 0.38);
            const targetRoll = -lookX * 0.08 + hoverBlend * 0.08;

            obj.rotation.x = rest.rot.x + targetPitch;
            obj.rotation.y = rest.rot.y + targetYaw;
            obj.rotation.z = rest.rot.z + targetRoll;
          }

          // Natural asymmetric 3-phase blink + occasional double-blink
          let blinkScaleY = 1.0;
          if (blinkElapsed >= 0) {
            blinkElapsed += dt;
            if (blinkElapsed < BLINK_CLOSE) {
              const u = blinkElapsed / BLINK_CLOSE;
              const closeEase = 1 - Math.pow(1 - u, 3);
              blinkScaleY = 1 - closeEase * 0.94;
            } else if (blinkElapsed < BLINK_CLOSE + BLINK_HOLD) {
              blinkScaleY = 0.06;
            } else if (blinkElapsed < BLINK_TOTAL) {
              const u = (blinkElapsed - BLINK_CLOSE - BLINK_HOLD) / BLINK_OPEN;
              const openEase = 1 - Math.pow(1 - u, 2.2);
              const overshoot = Math.sin(u * Math.PI) * (1 - u) * 0.08;
              blinkScaleY = 0.06 + (openEase + overshoot) * 0.94;
            } else {
              blinkElapsed = -1;
              blinkScaleY = 1.0;
              if (pendingDoubleBlink) {
                pendingDoubleBlink = false;
                blinkTimer = 0.095;
              } else {
                blinkTimer = 2.2 + Math.random() * 2.6;
                pendingDoubleBlink = Math.random() < 0.25;
              }
            }
          } else {
            blinkTimer -= dt;
            if (blinkTimer <= 0) {
              blinkElapsed = 0;
            }
          }

          const openClamped = THREE.MathUtils.clamp(blinkScaleY, 0.06, 1.0);
          const blinkSquashX = 1 + (1 - openClamped) * 0.14;
          const eyeGlow = (3.2 + hoverBlend * 1.6) * (0.55 + 0.45 * openClamped);

          for (const eye of [rig.eyeL, rig.eyeR]) {
            if (!eye) continue;
            eye.obj.position.x = eye.rest.pos.x + lookX * 0.0014;
            eye.obj.position.y = eye.rest.pos.y - lookY * 0.0012;
            eye.obj.scale.set(
              eye.rest.scale.x * blinkSquashX,
              eye.rest.scale.y * blinkScaleY,
              eye.rest.scale.z
            );
            if (eye.mat) {
              eye.mat.color.setHex(0xfde047);
              eye.mat.emissive.setHex(0xf59e0b);
              eye.mat.emissiveIntensity = eyeGlow;
            }
          }

          // Relaxed floating wing-arms + friendly right-arm wave on hover
          if (rig.armL) {
            const { obj, rest } = rig.armL;
            obj.rotation.x = rest.rot.x + Math.sin(t * 2.2) * 0.04;
            obj.rotation.z = rest.rot.z - 0.04 - hoverBlend * 0.08;
          }

          if (rig.armR) {
            const { obj, rest } = rig.armR;
            const idlePitch = Math.sin(t * 2.2 + 0.4) * 0.04;
            const hoverPitch = -0.55;
            const waveRoll = hoverBlend * (0.32 + Math.sin(t * 9.5) * 0.18);
            obj.rotation.x = rest.rot.x + THREE.MathUtils.lerp(idlePitch, hoverPitch, hoverBlend);
            obj.rotation.z = rest.rot.z + 0.04 + waveRoll;
          }

          // Glowing chest AI core, anti-gravity thruster, and dorsal beacon heartbeat
          if (rig.chestCore?.mat) {
            rig.chestCore.mat.emissiveIntensity =
              2.2 + Math.sin(t * 2.8) * 0.35 + hoverBlend * 1.6;
          }
          if (rig.thrusterGlow?.mat) {
            rig.thrusterGlow.mat.emissiveIntensity =
              2.0 + Math.sin(t * 4.4) * 0.4 + hoverBlend * 1.1;
          }
          if (rig.beaconLed?.mat) {
            rig.beaconLed.mat.emissiveIntensity =
              1.4 + Math.sin(t * 3.6) * 0.6 + hoverBlend * 1.4;
          }
        }
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (!prefersReduced) {
        window.removeEventListener("pointermove", onPointerMove);
      }
      ro.disconnect();

      if (loadedModel) {
        scene.remove(loadedModel);
        disposeMeshMaterials(loadedModel);
      }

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
      className={`relative ${className}`}
      aria-hidden="true"
    >
      <div ref={mountRef} className="h-full w-full" />

      {status === "error" && (
        <div className="pointer-events-none absolute inset-0" />
      )}
    </div>
  );
}
