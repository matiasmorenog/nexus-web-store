"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import {
  HangarScene,
  type HangarSceneProps,
} from "@/components/storefront/product-rail/hangar-scene";

export type HangarRailCanvasProps = HangarSceneProps;

export function HangarRailCanvas(props: HangarRailCanvasProps) {
  return (
    <Canvas
      className="h-full w-full touch-none"
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      camera={{
        // Fixed framing — strip pans under the bar, camera does not travel
        position: [0, 0.95, 4.35],
        fov: 38,
        near: 0.1,
        far: 40,
      }}
    >
      <Suspense fallback={null}>
        <HangarScene {...props} />
      </Suspense>
    </Canvas>
  );
}
