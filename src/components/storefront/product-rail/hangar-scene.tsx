"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, useTexture } from "@react-three/drei";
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
  type HangarFace,
} from "@/components/storefront/product-rail/hangar-constants";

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

function garmentX(index: number, count: number) {
  const mid = (count - 1) / 2;
  return (index - mid) * HANGAR_GAP;
}

function Room() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[18, 10]} />
        <meshStandardMaterial color="#ebe8e2" roughness={0.92} metalness={0.02} />
      </mesh>
      <mesh position={[0, 2.2, -2.4]} receiveShadow>
        <planeGeometry args={[18, 5.2]} />
        <meshStandardMaterial color="#f3f2ef" roughness={1} metalness={0} />
      </mesh>
      <mesh position={[-6.5, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[8, 5.2]} />
        <meshStandardMaterial color="#eceae5" roughness={1} />
      </mesh>
      <mesh position={[6.5, 2.2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[8, 5.2]} />
        <meshStandardMaterial color="#eceae5" roughness={1} />
      </mesh>
    </group>
  );
}

function RailRodAlongX({ count }: { count: number }) {
  const width = Math.max(count * HANGAR_GAP + 1.4, 3.2);
  return (
    <mesh
      position={[0, HANGAR_RAIL_Y, 0]}
      rotation={[0, 0, Math.PI / 2]}
      castShadow
    >
      <cylinderGeometry args={[0.016, 0.016, width, 20]} />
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
  const group = useRef<THREE.Group>(null);
  const board = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  const isSelected = index === selectedIndex;
  const faceFront =
    reduceMotion ||
    isSelected ||
    hoveredIndex === index ||
    (open && isSelected);

  const offset = index - selectedIndex;
  const sideSign = offset === 0 ? 0 : offset < 0 ? 1 : -1;

  const frontTex = useTexture(product.imageUrl);
  const backTex = useTexture(product.backImageUrl || product.imageUrl);

  useEffect(() => {
    prepareTexture(frontTex);
    prepareTexture(backTex);
  }, [frontTex, backTex]);

  const activeMap =
    open && isSelected && face === "back" ? backTex : frontTex;

  const tint = useMemo(() => {
    if (!tintHex || !isSelected || !open || face === "back") return null;
    return new THREE.Color(tintHex);
  }, [tintHex, isSelected, open, face]);

  useFrame((_, dt) => {
    if (!group.current || !board.current || !matRef.current) return;

    let targetYaw = 0;
    if (!faceFront) {
      targetYaw = sideSign * HANGAR_SIDE_YAW;
    } else if (open && isSelected && face === "side") {
      targetYaw = HANGAR_SIDE_YAW * 0.92;
    }

    const targetSwing = !faceFront && !reduceMotion ? sideSign * 0.045 : 0;
    const targetZ = open && isSelected ? HANGAR_OPEN_Z : 0;
    const targetOpacity = open && !isSelected ? 0.1 : 1;

    if (reduceMotion) {
      board.current.rotation.y = targetYaw;
      board.current.rotation.z = 0;
      group.current.position.z = targetZ;
      matRef.current.opacity = targetOpacity;
    } else {
      damp(board.current.rotation, "y", targetYaw, 0.28, dt);
      damp(board.current.rotation, "z", targetSwing, 0.35, dt);
      damp(group.current.position, "z", targetZ, 0.32, dt);
      damp(matRef.current, "opacity", targetOpacity, 0.35, dt);
    }

    if (matRef.current.map !== activeMap) {
      matRef.current.map = activeMap;
      matRef.current.needsUpdate = true;
    }
    if (tint) {
      matRef.current.color.copy(tint);
    } else {
      matRef.current.color.set("#ffffff");
    }
  });

  const x = garmentX(index, count);

  return (
    <group ref={group} position={[x, 0, 0]}>
      <mesh position={[0, HANGAR_RAIL_Y - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.03, 0.007, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#6e6e6a" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh
        ref={board}
        position={[0, HANGAR_RAIL_Y - HANGAR_GARMENT_H / 2 - 0.1, 0]}
        castShadow
        onPointerDown={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation();
          pointerStart.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event: ThreeEvent<PointerEvent>) => {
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
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHoverIndex(index);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHoverIndex(null);
          document.body.style.cursor = "auto";
        }}
      >
        <planeGeometry args={[HANGAR_GARMENT_W, HANGAR_GARMENT_H]} />
        <meshBasicMaterial
          ref={matRef}
          map={activeMap}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function CameraRig({
  focusX,
  open,
  reduceMotion,
}: {
  focusX: number;
  open: boolean;
  reduceMotion: boolean;
}) {
  const { camera } = useThree();
  const look = useRef(new THREE.Vector3(0, 0.45, 0));

  useFrame((_, dt) => {
    const targetZ = open ? HANGAR_CAM_Z_OPEN : HANGAR_CAM_Z;
    if (reduceMotion) {
      camera.position.set(focusX, HANGAR_CAM_Y, targetZ);
      look.current.set(focusX, 0.45, open ? 0.4 : 0);
      camera.lookAt(look.current);
      return;
    }
    damp(camera.position, "x", focusX, 0.35, dt);
    damp(camera.position, "y", HANGAR_CAM_Y, 0.4, dt);
    damp(camera.position, "z", targetZ, 0.4, dt);
    damp(look.current, "x", focusX, 0.35, dt);
    damp(look.current, "y", 0.45, 0.4, dt);
    damp(look.current, "z", open ? 0.45 : 0, 0.4, dt);
    camera.lookAt(look.current);
  });

  return null;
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
      if (!state?.active) return;
      const dx = event.clientX - state.startX;
      const steps = -dx / Math.max(size.width * 0.14, 64);
      const next = Math.round(state.originIndex + steps);
      const clamped = Math.max(0, Math.min(count - 1, next));
      if (clamped !== selectedIndex) onSelectIndex(clamped);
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
  const count = products.length;
  const focusX = garmentX(selectedIndex, count);

  return (
    <>
      <color attach="background" args={["#f3f2ef"]} />
      <fog attach="fog" args={["#f3f2ef", 7, 14]} />
      <ambientLight intensity={0.72} />
      <directionalLight
        castShadow
        position={[2.5, 5.5, 3.5]}
        intensity={1.15}
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-3, 2, 2]} intensity={0.35} />

      <Room />
      <RailRodAlongX count={count} />

      {products.map((product, index) => (
        <GarmentMesh
          key={product.id}
          product={product}
          index={index}
          count={count}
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
      ))}

      <ContactShadows
        position={[0, 0.01, 0]}
        opacity={0.28}
        scale={12}
        blur={2.4}
        far={4}
      />
      <Environment preset="apartment" environmentIntensity={0.35} />

      <CameraRig focusX={focusX} open={open} reduceMotion={reduceMotion} />
      <DragPan
        count={count}
        selectedIndex={selectedIndex}
        open={open}
        onSelectIndex={onSelectIndex}
      />
    </>
  );
}
