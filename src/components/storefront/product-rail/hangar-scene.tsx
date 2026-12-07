"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { damp } from "maath/easing";
import * as THREE from "three";
import type { RailProduct } from "@/lib/rail-products-query";
import {
  HANGAR_CAM_Y,
  HANGAR_CAM_Z,
  HANGAR_CAM_Z_OPEN,
  HANGAR_GAP,
  HANGAR_GARMENT_H,
  HANGAR_GARMENT_W,
  HANGAR_OPEN_Z,
  HANGAR_RAIL_Y,
  HANGAR_SIDE_YAW,
  HANGAR_THICKNESS,
  type HangarFace,
} from "@/components/storefront/product-rail/hangar-constants";

/** Z offsets for stacked cutout planes (front → back). Matches garment silhouette. */
const DEPTH_LAYERS = [-0.5, -0.28, 0, 0.28, 0.5] as const;

export type HangarSceneProps = {
  products: RailProduct[];
  selectedIndex: number;
  hoveredIndex: number | null;
  open: boolean;
  face: HangarFace;
  tintHex: string | null;
  reduceMotion: boolean;
  onSelectIndex: (index: number) => void;
  onHoverIndex: (index: number | null) => void;
  onOpenIndex: (index: number) => void;
};

/** Strip travel velocity (m/s) — drives hook pendulum while garments pan. */
const travel = { vel: 0 };

function wrapIndex(index: number, count: number) {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

/** Local X of garment slot along the hanging strip (0-based, not centered). */
function slotX(index: number) {
  return index * HANGAR_GAP;
}

function FixedRailBar() {
  // Wide fixed bar in view — does not move with the garment strip
  return (
    <mesh position={[0, HANGAR_RAIL_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.014, 0.014, 8.5, 20]} />
      <meshStandardMaterial color="#8f8f8b" metalness={0.9} roughness={0.25} />
    </mesh>
  );
}

function prepareTexture(texture: THREE.Texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
}

function GarmentMesh({
  product,
  index,
  count,
  copyOffset,
  selectedIndex,
  hoveredIndex,
  open,
  face,
  tintHex,
  reduceMotion,
  onSelectIndex,
  onHoverIndex,
  onOpenIndex,
}: {
  product: RailProduct;
  index: number;
  count: number;
  /** Extra strip copies for infinite loop (−1 | 0 | 1) * count slots */
  copyOffset: number;
  selectedIndex: number;
  hoveredIndex: number | null;
  open: boolean;
  face: HangarFace;
  tintHex: string | null;
  reduceMotion: boolean;
  onSelectIndex: (index: number) => void;
  onHoverIndex: (index: number | null) => void;
  onOpenIndex: (index: number) => void;
}) {
  const pivot = useRef<THREE.Group>(null);
  const board = useRef<THREE.Group>(null);
  const matsRef = useRef<THREE.MeshBasicMaterial[]>([]);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const swing = useRef({ angle: 0, vel: 0 });
  const opacityRef = useRef(1);

  const isSelected = index === selectedIndex && copyOffset === 0;
  const faceFront =
    reduceMotion ||
    isSelected ||
    (hoveredIndex === index && copyOffset === 0) ||
    (open && isSelected);

  // Shortest signed distance on the loop for side-facing yaw
  let offset = index - selectedIndex;
  if (offset > count / 2) offset -= count;
  if (offset < -count / 2) offset += count;
  const sideSign = offset === 0 ? 0 : offset < 0 ? 1 : -1;

  const frontTex = useTexture(product.imageUrl);
  const backTex = useTexture(product.backImageUrl || product.imageUrl);

  useEffect(() => {
    prepareTexture(frontTex);
    prepareTexture(backTex);
  }, [frontTex, backTex]);

  const showBackFace = open && isSelected && face === "back";

  const tint = useMemo(() => {
    if (!tintHex || !isSelected || !open || face === "back") return null;
    return new THREE.Color(tintHex);
  }, [tintHex, isSelected, open, face]);

  useFrame((_, dt) => {
    if (!pivot.current || !board.current) return;
    const safeDt = Math.min(dt, 0.05);
    const mats = matsRef.current;

    let targetYaw = 0;
    if (!faceFront) {
      targetYaw = sideSign * HANGAR_SIDE_YAW;
    } else if (open && isSelected && face === "side") {
      targetYaw = HANGAR_SIDE_YAW * 0.92;
    }

    const targetZ = open && isSelected ? HANGAR_OPEN_Z : 0;
    const targetOpacity =
      open && !isSelected ? 0.1 : open && copyOffset !== 0 ? 0 : 1;

    // Pendulum on the hook while the garment strip pans (“amacarse”)
    if (!reduceMotion && !open) {
      const stripVel = travel.vel;
      const drive = THREE.MathUtils.clamp(-stripVel * 0.55, -1.8, 1.8);
      swing.current.vel += drive * safeDt;
      swing.current.vel += -swing.current.angle * 28 * safeDt;
      swing.current.vel *= Math.exp(-5.5 * safeDt);
      swing.current.angle += swing.current.vel * safeDt;
      swing.current.angle = THREE.MathUtils.clamp(
        swing.current.angle,
        -0.55,
        0.55,
      );
      pivot.current.rotation.z = swing.current.angle;
    } else if (reduceMotion) {
      pivot.current.rotation.z = 0;
      swing.current.angle = 0;
      swing.current.vel = 0;
    } else {
      damp(pivot.current.rotation, "z", 0, 0.25, safeDt);
      swing.current.angle = pivot.current.rotation.z;
      swing.current.vel = 0;
    }

    if (reduceMotion) {
      board.current.rotation.y = targetYaw;
      board.current.position.z = targetZ;
      opacityRef.current = targetOpacity;
    } else {
      damp(board.current.rotation, "y", targetYaw, 0.28, safeDt);
      damp(board.current.position, "z", targetZ, 0.32, safeDt);
      opacityRef.current = THREE.MathUtils.damp(
        opacityRef.current,
        targetOpacity,
        0.35,
        safeDt,
      );
    }

    const half = (DEPTH_LAYERS.length - 1) / 2;
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat) continue;
      // Outer layers: front/back maps; mid stack densifies the silhouette edge
      const fromBack = i < half;
      const map = showBackFace
        ? backTex
        : fromBack
          ? backTex
          : frontTex;
      if (mat.map !== map) {
        mat.map = map;
        mat.needsUpdate = true;
      }
      // Mid layers slightly darker so side view reads as fabric depth
      const midShade = 1 - Math.abs(i - half) * 0.06;
      if (tint && !fromBack) {
        mat.color.copy(tint).multiplyScalar(midShade);
      } else {
        mat.color.setRGB(midShade, midShade, midShade);
      }
      // Soft falloff on inner fill layers
      const layerAlpha = i === 0 || i === mats.length - 1 ? 1 : 0.72;
      mat.opacity = opacityRef.current * layerAlpha;
    }
  });

  const x = slotX(index + copyOffset * count);
  const hitHandlers = {
    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      pointerStart.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      const start = pointerStart.current;
      pointerStart.current = null;
      if (!start) return;
      const moved = Math.hypot(
        event.clientX - start.x,
        event.clientY - start.y,
      );
      if (moved > 10) return;
      if (isSelected) onOpenIndex(index);
      else onSelectIndex(index);
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      onHoverIndex(index);
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      onHoverIndex(null);
      document.body.style.cursor = "auto";
    },
  };

  return (
    <group position={[x, HANGAR_RAIL_Y, 0]}>
      <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.03, 0.007, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#6e6e6a" metalness={0.8} roughness={0.35} />
      </mesh>
      <group ref={pivot}>
        {/* Stacked cutout planes → silhouette thickness when yawed to the side */}
        <group
          ref={board}
          position={[0, -HANGAR_GARMENT_H / 2 - 0.08, 0]}
          {...hitHandlers}
        >
          {DEPTH_LAYERS.map((factor, layerIndex) => {
            const fromBack = layerIndex < (DEPTH_LAYERS.length - 1) / 2;
            return (
              <mesh
                key={factor}
                position={[0, 0, factor * HANGAR_THICKNESS]}
                rotation={fromBack ? [0, Math.PI, 0] : [0, 0, 0]}
              >
                <planeGeometry args={[HANGAR_GARMENT_W, HANGAR_GARMENT_H]} />
                <meshBasicMaterial
                  ref={(mat) => {
                    if (mat) matsRef.current[layerIndex] = mat;
                  }}
                  map={fromBack ? backTex : frontTex}
                  transparent
                  depthWrite={false}
                  side={THREE.FrontSide}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>
      </group>
    </group>
  );
}

/** Camera stays put — only Z eases in/out for open focus. Rail never pans. */
function FixedCamera({
  open,
  reduceMotion,
}: {
  open: boolean;
  reduceMotion: boolean;
}) {
  const { camera } = useThree();

  useFrame((_, dt) => {
    const targetZ = open ? HANGAR_CAM_Z_OPEN : HANGAR_CAM_Z;
    if (reduceMotion) {
      camera.position.set(0, HANGAR_CAM_Y, targetZ);
      camera.lookAt(0, 0.45, open ? 0.4 : 0);
      return;
    }
    damp(camera.position, "x", 0, 0.2, dt);
    damp(camera.position, "y", HANGAR_CAM_Y, 0.35, dt);
    damp(camera.position, "z", targetZ, 0.4, dt);
    camera.lookAt(0, 0.45, open ? 0.4 : 0);
  });

  return null;
}

/** Pans only the hangers+garments strip under a fixed rail bar. */
function GarmentStrip({
  products,
  selectedIndex,
  hoveredIndex,
  open,
  face,
  tintHex,
  reduceMotion,
  onSelectIndex,
  onHoverIndex,
  onOpenIndex,
}: HangarSceneProps) {
  const strip = useRef<THREE.Group>(null);
  const prevX = useRef(0);
  const count = products.length;
  const span = count * HANGAR_GAP;
  // Selected slot centered under the fixed camera / rail
  const targetX = -slotX(selectedIndex);

  useFrame((_, dt) => {
    if (!strip.current || count === 0) return;
    const safeDt = Math.max(Math.min(dt, 0.05), 0.0001);

    if (reduceMotion) {
      strip.current.position.x = targetX;
      travel.vel = 0;
      prevX.current = targetX;
      return;
    }

    damp(strip.current.position, "x", targetX, 0.32, safeDt);

    // Keep strip near the primary copy for seamless infinite loop
    let x = strip.current.position.x;
    while (x - targetX > span / 2) x -= span;
    while (x - targetX < -span / 2) x += span;
    if (x !== strip.current.position.x) {
      strip.current.position.x = x;
      prevX.current = x;
    }

    const instantVel = (strip.current.position.x - prevX.current) / safeDt;
    prevX.current = strip.current.position.x;
    travel.vel = THREE.MathUtils.damp(travel.vel, instantVel, 12, safeDt);
  });

  const copies = count > 1 ? ([-1, 0, 1] as const) : ([0] as const);

  return (
    <group ref={strip}>
      {copies.map((copyOffset) =>
        products.map((product, index) => (
          <GarmentMesh
            key={`${product.id}-${copyOffset}`}
            product={product}
            index={index}
            count={count}
            copyOffset={copyOffset}
            selectedIndex={selectedIndex}
            hoveredIndex={hoveredIndex}
            open={open}
            face={face}
            tintHex={tintHex}
            reduceMotion={reduceMotion}
            onSelectIndex={onSelectIndex}
            onHoverIndex={onHoverIndex}
            onOpenIndex={onOpenIndex}
          />
        )),
      )}
    </group>
  );
}

function DragPan({
  count,
  selectedIndex,
  open,
  onSelectIndex,
}: {
  count: number;
  selectedIndex: number;
  open: boolean;
  onSelectIndex: (index: number) => void;
}) {
  const { gl, size } = useThree();
  const drag = useRef<{
    active: boolean;
    startX: number;
    originIndex: number;
  } | null>(null);

  useEffect(() => {
    if (open) return;
    const el = gl.domElement;

    const onDown = (event: PointerEvent) => {
      drag.current = {
        active: true,
        startX: event.clientX,
        originIndex: selectedIndex,
      };
      el.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      const state = drag.current;
      if (!state?.active || count <= 0) return;
      const dx = event.clientX - state.startX;
      // Drag right → garments slide right (strip moves with finger)
      const steps = dx / Math.max(size.width * 0.14, 64);
      const next = wrapIndex(Math.round(state.originIndex - steps), count);
      if (next !== selectedIndex) onSelectIndex(next);
    };
    const onUp = (event: PointerEvent) => {
      if (!drag.current) return;
      drag.current.active = false;
      try {
        el.releasePointerCapture(event.pointerId);
      } catch {
        // ignore
      }
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [count, gl, onSelectIndex, open, selectedIndex, size.width]);

  return null;
}

export function HangarScene({
  products,
  selectedIndex,
  hoveredIndex,
  open,
  face,
  tintHex,
  reduceMotion,
  onSelectIndex,
  onHoverIndex,
  onOpenIndex,
}: HangarSceneProps) {
  return (
    <>
      <color attach="background" args={["#f3f2ef"]} />
      <ambientLight intensity={0.95} />
      <directionalLight position={[2.2, 4.5, 3.2]} intensity={0.85} />
      <directionalLight position={[-2.5, 2, 2]} intensity={0.35} />

      {/* Fixed structure — never pans with drag */}
      <FixedRailBar />

      {/* Only hangers + garments slide under the bar */}
      <GarmentStrip
        products={products}
        selectedIndex={selectedIndex}
        hoveredIndex={hoveredIndex}
        open={open}
        face={face}
        tintHex={tintHex}
        reduceMotion={reduceMotion}
        onSelectIndex={onSelectIndex}
        onHoverIndex={onHoverIndex}
        onOpenIndex={onOpenIndex}
      />

      <FixedCamera open={open} reduceMotion={reduceMotion} />
      <DragPan
        count={products.length}
        selectedIndex={selectedIndex}
        open={open}
        onSelectIndex={onSelectIndex}
      />
    </>
  );
}
