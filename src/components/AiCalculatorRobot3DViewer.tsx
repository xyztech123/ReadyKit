"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface AiCalculatorRobot3DViewerProps {
  isCalculating: boolean;
  calcStage?: number;
  className?: string;
}

interface RestTransform {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
}

interface RobotRig {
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
  antennaTip: {
    obj: THREE.Object3D;
    rest: RestTransform;
    mat: THREE.MeshStandardMaterial | null;
  } | null;
  chestScreen: {
    obj: THREE.Object3D;
    rest: RestTransform;
    mat: THREE.MeshStandardMaterial | null;
  } | null;
  keys: Array<{
    obj: THREE.Object3D;
    rest: RestTransform;
    mat: THREE.MeshStandardMaterial | null;
  }>;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.16, 0.11, 0.44);

const COLOR_EYE_CALC = new THREE.Color(0xfbbf24);
const COLOR_EYE_IDLE = new THREE.Color(0x34d399);
const COLOR_SCREEN_CALC = new THREE.Color(0xf59e0b);
const COLOR_SCREEN_IDLE = new THREE.Color(0x10b981);
const COLOR_KEY_ACTIVE = new THREE.Color(0xf59e0b);
const COLOR_KEY_IDLE = new THREE.Color(0x10b981);
const COLOR_ANTENNA_CALC = new THREE.Color(0xf59e0b);
const COLOR_ANTENNA_IDLE = new THREE.Color(0x10b981);

function centerMeshPivot(obj: THREE.Object3D) {
  if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
  obj.geometry.computeBoundingBox();
  const box = obj.geometry.boundingBox;
  if (!box) return;
  const center = box.getCenter(new THREE.Vector3());
  obj.geometry.translate(-center.x, -center.y, -center.z);
  obj.geometry.computeBoundingBox();
  obj.position.add(center);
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

export function AiCalculatorRobot3DViewer({
  isCalculating,
  calcStage = 0,
  className = "",
}: AiCalculatorRobot3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const calculatingRef = useRef(isCalculating);
  const stageRef = useRef(calcStage);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    calculatingRef.current = isCalculating;
    stageRef.current = calcStage;
  }, [isCalculating, calcStage]);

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
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 20);
    camera.position.copy(DEFAULT_CAMERA_POS);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.85;

    const ambient = new THREE.AmbientLight(0xf8fafc, 0.55);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.5);
    keyLight.position.set(1.4, 2.2, 1.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.75);
    fillLight.position.set(-1.6, 0.9, 1.1);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.0);
    rimLight.position.set(0.2, 1.3, -1.8);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.65;
    controls.target.set(0, 0.01, 0);
    controls.update();
    // Apply after OrbitControls constructor, which otherwise resets touchAction to "none".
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
    let rig: RobotRig | null = null;
    let disposed = false;

    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const loader = new GLTFLoader();
    loader.load(
      `${basePath}/models/ai-calculator-robot.glb`,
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
        const scaleFactor = 0.265 / maxDim;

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

        const rootNode = findNode("Robot_Root") ?? model;
        const headObj = findNode("Robot_Head");
        const eyeLObj = findNode("Robot_Eye_L");
        const eyeRObj = findNode("Robot_Eye_R");
        if (eyeLObj) centerMeshPivot(eyeLObj);
        if (eyeRObj) centerMeshPivot(eyeRObj);
        const armLObj = findNode("Robot_Arm_L");
        const armRObj = findNode("Robot_Arm_R");
        const antennaObj = findNode("Robot_Antenna_Tip");
        const screenObj = findNode("Robot_Chest_Screen");

        const keyEntries: RobotRig["keys"] = [];
        for (let i = 0; i < 6; i++) {
          const keyObj = findNode(`Robot_Key_${i}`);
          if (keyObj) {
            keyEntries.push({
              obj: keyObj,
              rest: captureRest(keyObj),
              mat: getClonedStandardMat(keyObj),
            });
          }
        }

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
          antennaTip: antennaObj
            ? {
                obj: antennaObj,
                rest: captureRest(antennaObj),
                mat: getClonedStandardMat(antennaObj),
              }
            : null,
          chestScreen: screenObj
            ? {
                obj: screenObj,
                rest: captureRest(screenObj),
                mat: getClonedStandardMat(screenObj),
              }
            : null,
          keys: keyEntries,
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
    let calcBlend = calculatingRef.current ? 1 : 0;
    let wasCalculating = calculatingRef.current;
    let completionNodTimer = 0;

    let blinkTimer = 1.6;
    let blinkElapsed = -1;
    let pendingDoubleBlink = false;
    let currentEyeShiftX = 0;
    let currentEyeShiftY = 0;

    const BLINK_CLOSE = 0.052;
    const BLINK_HOLD = 0.032;
    const BLINK_OPEN = 0.115;
    const BLINK_TOTAL = BLINK_CLOSE + BLINK_HOLD + BLINK_OPEN;

    const currentEyeColor = new THREE.Color(
      calculatingRef.current ? COLOR_EYE_CALC : COLOR_EYE_IDLE
    );
    const currentScreenColor = new THREE.Color(
      calculatingRef.current ? COLOR_SCREEN_CALC : COLOR_SCREEN_IDLE
    );
    const currentAntennaColor = new THREE.Color(
      calculatingRef.current ? COLOR_ANTENNA_CALC : COLOR_ANTENNA_IDLE
    );

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden || container.clientWidth === 0 || container.clientHeight === 0) {
        prevTime = now;
        return;
      }
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      const t = now * 0.001;

      const isCalc = calculatingRef.current;
      if (wasCalculating && !isCalc) {
        completionNodTimer = 0.85;
        blinkElapsed = 0;
        pendingDoubleBlink = false;
      }
      wasCalculating = isCalc;

      if (completionNodTimer > 0) {
        completionNodTimer = Math.max(0, completionNodTimer - dt);
      }

      const targetBlend = isCalc ? 1 : 0;
      calcBlend += (targetBlend - calcBlend) * Math.min(1, dt * 6.5);

      // Smooth emissive color transitions even if reduced motion is enabled
      const targetEyeCol = isCalc ? COLOR_EYE_CALC : COLOR_EYE_IDLE;
      const targetScreenCol = isCalc ? COLOR_SCREEN_CALC : COLOR_SCREEN_IDLE;
      const targetAntennaCol = isCalc ? COLOR_ANTENNA_CALC : COLOR_ANTENNA_IDLE;
      currentEyeColor.lerp(targetEyeCol, Math.min(1, dt * 7));
      currentScreenColor.lerp(targetScreenCol, Math.min(1, dt * 7));
      currentAntennaColor.lerp(targetAntennaCol, Math.min(1, dt * 7));

      if (rig && loadedModel) {
        if (!prefersReduced) {
          // Gentle hovering/breathing bob on entire robot
          const breatheRate = THREE.MathUtils.lerp(1.9, 4.4, calcBlend);
          const breatheAmp = THREE.MathUtils.lerp(0.0022, 0.0038, calcBlend);
          loadedModel.position.y = modelBaseY + Math.sin(t * breatheRate) * breatheAmp;

          // Subtle yaw swivel while thinking
          loadedModel.rotation.y =
            Math.sin(t * 1.45) * 0.08 * calcBlend + Math.sin(t * 0.55) * 0.03 * (1 - calcBlend);

          // Completion double-nod impulse
          let nodOffset = 0;
          if (completionNodTimer > 0) {
            const p = 1 - completionNodTimer / 0.85;
            nodOffset = Math.sin(p * Math.PI * 4) * (1 - p) * 0.16;
          }

          // Head posture: curious tilt + scanning yaw when calculating, calm glance when idle
          if (rig.head) {
            const { obj, rest } = rig.head;
            const calcPitch = 0.075 + Math.sin(t * 6.2) * 0.035;
            const idlePitch = Math.sin(t * 1.4) * 0.02 + nodOffset;
            const calcYaw = Math.sin(t * 2.8 + stageRef.current * 0.5) * 0.13;
            const idleYaw = Math.sin(t * 0.72) * 0.075;
            const calcRoll = Math.sin(t * 1.8) * 0.065;
            const idleRoll = Math.sin(t * 0.6) * 0.02;

            obj.rotation.x = rest.rot.x + THREE.MathUtils.lerp(idlePitch, calcPitch, calcBlend);
            obj.rotation.y = rest.rot.y + THREE.MathUtils.lerp(idleYaw, calcYaw, calcBlend);
            obj.rotation.z = rest.rot.z + THREE.MathUtils.lerp(idleRoll, calcRoll, calcBlend);
          }

          // 3-phase asymmetric blink kinematics + double-blink behavior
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
                const minInterval = isCalc ? 1.4 : 2.1;
                const span = isCalc ? 1.4 : 2.5;
                blinkTimer = minInterval + Math.random() * span;
                pendingDoubleBlink = !isCalc && Math.random() < 0.25;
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
          const emissiveMultiplier = 0.58 + 0.42 * openClamped;

          const calcStep = Math.floor(t * 4.5);
          const saccadeX = Math.sin(calcStep * 2.31) * 0.0048;
          const idleGlanceX = Math.sin(t * 0.72) * 0.0032;
          const targetEyeShiftX = THREE.MathUtils.lerp(idleGlanceX, saccadeX, calcBlend);

          const calcLookDownY = -0.0024 + Math.cos(calcStep * 1.7) * 0.0012;
          const idleLookY = Math.sin(t * 1.1) * 0.0008;
          const targetEyeShiftY = THREE.MathUtils.lerp(idleLookY, calcLookDownY, calcBlend);

          const saccadeDamp = Math.min(1, dt * 16);
          currentEyeShiftX += (targetEyeShiftX - currentEyeShiftX) * saccadeDamp;
          currentEyeShiftY += (targetEyeShiftY - currentEyeShiftY) * saccadeDamp;

          const finalScaleY = blinkScaleY * THREE.MathUtils.lerp(1.0, 0.9, calcBlend);
          const baseEyeGlow = THREE.MathUtils.lerp(2.2, 3.6 + Math.sin(t * 10) * 0.5, calcBlend);
          const eyeGlow = baseEyeGlow * emissiveMultiplier;

          for (const eye of [rig.eyeL, rig.eyeR]) {
            if (!eye) continue;
            eye.obj.position.x = eye.rest.pos.x + currentEyeShiftX;
            eye.obj.position.y = eye.rest.pos.y + currentEyeShiftY;
            eye.obj.scale.set(
              eye.rest.scale.x * blinkSquashX,
              eye.rest.scale.y * finalScaleY,
              eye.rest.scale.z
            );
            if (eye.mat) {
              eye.mat.color.copy(currentEyeColor);
              eye.mat.emissive.copy(currentEyeColor);
              eye.mat.emissiveIntensity = eyeGlow;
            }
          }

          // Articulated arm calculating gesture (alternating keypad punches) vs relaxed breathing sway
          if (rig.armL) {
            const { obj, rest } = rig.armL;
            const calcArmX = -0.22 - Math.abs(Math.sin(t * 8.4)) * 0.24;
            const idleArmX = Math.sin(t * 1.9) * 0.035;
            const calcArmY = 0.16 + Math.sin(t * 4.2) * 0.06;
            const idleArmY = 0.03;

            obj.rotation.x = rest.rot.x + THREE.MathUtils.lerp(idleArmX, calcArmX, calcBlend);
            obj.rotation.y = rest.rot.y + THREE.MathUtils.lerp(idleArmY, calcArmY, calcBlend);
          }

          if (rig.armR) {
            const { obj, rest } = rig.armR;
            const calcArmX = -0.22 - Math.abs(Math.cos(t * 8.4)) * 0.24;
            const idleArmX = -Math.sin(t * 1.9) * 0.035;
            const calcArmY = -0.16 + Math.cos(t * 4.2) * 0.06;
            const idleArmY = -0.03;

            obj.rotation.x = rest.rot.x + THREE.MathUtils.lerp(idleArmX, calcArmX, calcBlend);
            obj.rotation.y = rest.rot.y + THREE.MathUtils.lerp(idleArmY, calcArmY, calcBlend);
          }

          // Chest calculator display pulse + flash on completion
          if (rig.chestScreen?.mat) {
            const nodBoost = completionNodTimer > 0 ? 1.4 : 0;
            const calcShimmer = 1.45 + Math.sin(t * 11) * 0.45;
            const idleGlow = 1.05 + Math.sin(t * 2) * 0.15 + nodBoost;
            rig.chestScreen.mat.emissive.copy(currentScreenColor);
            rig.chestScreen.mat.emissiveIntensity = THREE.MathUtils.lerp(
              idleGlow,
              calcShimmer,
              calcBlend
            );
          }

          // Sequential tactile keypad button depression & amber illumination
          const activeKey = Math.floor(t * 9.5) % Math.max(rig.keys.length, 1);
          rig.keys.forEach((keyEntry, idx) => {
            const isPressed = idx === activeKey && calcBlend > 0.25;
            const pressDepth = isPressed ? 0.0022 * calcBlend : 0;
            // In glTF (+Z faces viewer), pressing button inward shifts along -Z
            keyEntry.obj.position.z = keyEntry.rest.pos.z - pressDepth;

            if (keyEntry.mat) {
              const targetKeyCol = isPressed ? COLOR_KEY_ACTIVE : COLOR_KEY_IDLE;
              keyEntry.mat.emissive.lerp(targetKeyCol, Math.min(1, dt * 14));
              keyEntry.mat.emissiveIntensity = isPressed
                ? 2.8
                : THREE.MathUtils.lerp(0.45, 0.9, calcBlend);
            }
          });

          // Antenna telemetry pulse
          if (rig.antennaTip) {
            const antPulse = 0.5 + 0.5 * Math.sin(t * (isCalc ? 9.5 : 2.2));
            const pulseScale = 1 + antPulse * (isCalc ? 0.18 : 0.06);
            rig.antennaTip.obj.scale.copy(rig.antennaTip.rest.scale).multiplyScalar(pulseScale);
            if (rig.antennaTip.mat) {
              rig.antennaTip.mat.color.copy(currentAntennaColor);
              rig.antennaTip.mat.emissive.copy(currentAntennaColor);
              rig.antennaTip.mat.emissiveIntensity = THREE.MathUtils.lerp(
                1.1 + antPulse * 0.8,
                1.6 + antPulse * 2.8,
                calcBlend
              );
            }
          }
        } else {
          // Reduced motion: color state indicators only, rest pose preserved
          for (const eye of [rig.eyeL, rig.eyeR]) {
            if (eye?.mat) {
              eye.mat.color.copy(currentEyeColor);
              eye.mat.emissive.copy(currentEyeColor);
            }
          }
          if (rig.chestScreen?.mat) {
            rig.chestScreen.mat.emissive.copy(currentScreenColor);
          }
          if (rig.antennaTip?.mat) {
            rig.antennaTip.mat.color.copy(currentAntennaColor);
            rig.antennaTip.mat.emissive.copy(currentAntennaColor);
          }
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
      aria-label="Interactive 3D AI survival calculator robot"
    >
      <div ref={mountRef} className="h-full w-full" />

      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-500" />
        </div>
      )}

      {status === "error" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3 text-center font-mono text-[11px] text-muted">
          3D preview unavailable
        </div>
      )}
    </div>
  );
}
