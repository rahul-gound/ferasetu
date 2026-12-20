import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Float,
  Lightformer,
  RoundedBox,
  useTexture,
} from '@react-three/drei';
import * as THREE from 'three';

class WebGLBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function PhotoPlate({
  url,
  position,
  rotation,
  size = [1.55, 1.15],
  frameColor = '#FFFFFF',
  accentColor = '#0052FF',
  accentSide = 'top',
}: {
  url: string;
  position: [number, number, number];
  rotation: [number, number, number];
  size?: [number, number];
  frameColor?: string;
  accentColor?: string;
  accentSide?: 'top' | 'bottom';
}) {
  const texture = useTexture(url);
  useMemo(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
  }, [texture]);

  const [w, h] = size;
  const accentY = accentSide === 'top' ? h / 2 + 0.055 : -h / 2 - 0.055;

  return (
    <group position={position} rotation={rotation}>
      {/* Clean architectural backing plate */}
      <RoundedBox args={[w + 0.14, h + 0.14, 0.06]} radius={0.05} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color={frameColor} roughness={0.28} metalness={0.04} />
      </RoundedBox>
      {/* Crisp photographic surface */}
      <mesh position={[0, 0, 0.036]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={texture} roughness={0.55} metalness={0.0} />
      </mesh>
      {/* Subtle brand edge tab */}
      <RoundedBox args={[w * 0.42, 0.045, 0.075]} radius={0.02} smoothness={2} position={[0, accentY, 0.01]}>
        <meshStandardMaterial color={accentColor} roughness={0.3} metalness={0.18} />
      </RoundedBox>
    </group>
  );
}

function CommerceSculpture() {
  const rigRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const cubeRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetRotY = state.pointer.x * 0.28;
    const targetRotX = -state.pointer.y * 0.12;

    if (rigRef.current) {
      rigRef.current.rotation.y = THREE.MathUtils.lerp(rigRef.current.rotation.y, targetRotY, dt * 3.5);
      rigRef.current.rotation.x = THREE.MathUtils.lerp(rigRef.current.rotation.x, targetRotX, dt * 3.5);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 0.18;
    }
    if (cubeRef.current) {
      cubeRef.current.rotation.y += dt * 0.12;
    }
  });

  return (
    <group ref={rigRef} position={[0, -0.15, 0]}>
      {/* Grounded deep navy architectural plinth */}
      <RoundedBox args={[2.55, 0.24, 2.55]} radius={0.09} smoothness={4} position={[0, -1.25, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#091124" roughness={0.36} metalness={0.42} />
      </RoundedBox>
      {/* Thin orange datum trim on plinth */}
      <RoundedBox args={[2.59, 0.035, 2.59]} radius={0.015} smoothness={2} position={[0, -1.12, 0]}>
        <meshStandardMaterial color="#EA580C" roughness={0.28} metalness={0.2} />
      </RoundedBox>
      {/* Crisp white upper deck */}
      <RoundedBox args={[2.22, 0.12, 2.22]} radius={0.05} smoothness={3} position={[0, -1.04, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.22} metalness={0.05} />
      </RoundedBox>

      {/* Precision sovereign cobalt orbit ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 2.35, 0.22, 0]} position={[0, 0.02, 0]}>
        <torusGeometry args={[2.18, 0.022, 24, 128]} />
        <meshStandardMaterial color="#0052FF" roughness={0.22} metalness={0.62} />
      </mesh>
      {/* Secondary thin dark horizon ring */}
      <mesh rotation={[Math.PI / 2.1, -0.18, 0]} position={[0, -0.25, 0]}>
        <torusGeometry args={[2.46, 0.011, 16, 128]} />
        <meshStandardMaterial color="#091124" roughness={0.4} metalness={0.5} opacity={0.45} transparent />
      </mesh>

      {/* Central Sculptural Storefront Cube */}
      <Float speed={1.5} rotationIntensity={0.08} floatIntensity={0.22}>
        <group ref={cubeRef} position={[0, 0.12, 0]}>
          {/* Solid cobalt anodized inner core */}
          <RoundedBox args={[1.18, 1.18, 1.18]} radius={0.14} smoothness={5} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#0052FF"
              roughness={0.18}
              metalness={0.28}
              clearcoat={0.9}
              clearcoatRoughness={0.12}
            />
          </RoundedBox>
          {/* Floating white architectural facade frame */}
          <RoundedBox args={[1.38, 0.34, 1.38]} radius={0.08} smoothness={4} position={[0, 0.52, 0]} castShadow>
            <meshStandardMaterial color="#FFFFFF" roughness={0.22} metalness={0.04} />
          </RoundedBox>
          {/* Signature saffron orange merchant awning slab */}
          <RoundedBox args={[0.92, 0.18, 0.28]} radius={0.06} smoothness={3} position={[0, 0.22, 0.68]} castShadow>
            <meshPhysicalMaterial
              color="#EA580C"
              roughness={0.22}
              metalness={0.1}
              clearcoat={0.75}
              clearcoatRoughness={0.16}
            />
          </RoundedBox>
          {/* Crisp white counter bar */}
          <RoundedBox args={[0.78, 0.14, 0.2]} radius={0.04} smoothness={3} position={[0, -0.28, 0.65]} castShadow>
            <meshStandardMaterial color="#FFFFFF" roughness={0.24} metalness={0.06} />
          </RoundedBox>
          {/* Outer optical frosted glass shell */}
          <RoundedBox args={[1.56, 1.56, 1.56]} radius={0.2} smoothness={4}>
            <meshPhysicalMaterial
              color="#EFF5FF"
              transmission={0.78}
              opacity={1}
              transparent
              roughness={0.08}
              ior={1.38}
              thickness={0.35}
            />
          </RoundedBox>
        </group>
      </Float>

      {/* Three Real Photography Storefront Plates orbiting the sculpture */}
      <Float speed={1.9} rotationIntensity={0.05} floatIntensity={0.16}>
        <PhotoPlate
          url="/redesign/showcase-boutique.jpg"
          position={[-1.78, 0.72, 0.65]}
          rotation={[0.04, 0.42, -0.02]}
          size={[1.38, 1.02]}
          accentColor="#0052FF"
          accentSide="top"
        />
      </Float>

      <Float speed={1.7} rotationIntensity={0.05} floatIntensity={0.18}>
        <PhotoPlate
          url="/redesign/showcase-pantry.jpg"
          position={[1.82, 0.34, 0.48]}
          rotation={[-0.03, -0.45, 0.02]}
          size={[1.36, 1.0]}
          accentColor="#EA580C"
          accentSide="bottom"
        />
      </Float>

      <Float speed={2.0} rotationIntensity={0.04} floatIntensity={0.14}>
        <PhotoPlate
          url="/redesign/counter-fulfillment.jpg"
          position={[0.1, -0.48, 1.58]}
          rotation={[-0.14, 0.02, 0]}
          size={[1.22, 0.88]}
          accentColor="#091124"
          accentSide="top"
        />
      </Float>

      {/* Minimal precision sphere markers (cobalt & orange) */}
      <Float speed={2.6} floatIntensity={0.3}>
        <mesh position={[1.36, 1.38, -0.35]} castShadow>
          <sphereGeometry args={[0.17, 32, 32]} />
          <meshPhysicalMaterial color="#EA580C" roughness={0.2} metalness={0.15} clearcoat={0.9} />
        </mesh>
      </Float>
      <Float speed={2.2} floatIntensity={0.28}>
        <mesh position={[-1.28, -0.52, -0.42]} castShadow>
          <sphereGeometry args={[0.15, 32, 32]} />
          <meshPhysicalMaterial color="#0052FF" roughness={0.18} metalness={0.3} clearcoat={0.9} />
        </mesh>
      </Float>
      <Float speed={2.4} floatIntensity={0.22}>
        <mesh position={[-0.95, 1.48, -0.6]} castShadow>
          <sphereGeometry args={[0.09, 24, 24]} />
          <meshStandardMaterial color="#091124" roughness={0.3} metalness={0.6} />
        </mesh>
      </Float>
    </group>
  );
}

function StudioFallback() {
  return (
    <div className="relative h-full w-full flex items-center justify-center p-4">
      <div className="relative w-full max-w-[540px] aspect-[4/3] rounded-3xl overflow-hidden border border-[#E5EAF2] shadow-ambient-lg bg-white">
        <img
          src="/redesign/hero-shopkeeper.jpg"
          alt="Smiling independent shopkeeper serving a customer at a retail tablet counter"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 rounded-2xl bg-white/95 backdrop-blur-sm border border-[#E5EAF2] px-4 py-3 shadow-ambient">
          <div>
            <p className="text-xs font-medium text-[#526077]">Direct checkout</p>
            <p className="font-display text-sm font-bold text-[#091124] tabular-nums">0% platform fee</p>
          </div>
          <span className="inline-flex items-center rounded-full bg-[#EFF5FF] px-3 py-1 text-xs font-semibold text-[#0052FF]">
            Instant payout
          </span>
        </div>
      </div>
    </div>
  );
}

export default function HeroCommerce3D() {
  const [canRenderWebGL, setCanRenderWebGL] = useState(true);

  useEffect(() => {
    try {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl || reduced) {
        setCanRenderWebGL(false);
      }
    } catch {
      setCanRenderWebGL(false);
    }
  }, []);

  if (!canRenderWebGL) {
    return <StudioFallback />;
  }

  return (
    <div className="relative w-full h-full min-h-[380px] sm:min-h-[460px] lg:min-h-[540px]" aria-label="Interactive 3D FeraSetu storefront showcase">
      <WebGLBoundary fallback={<StudioFallback />}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 0.75, 6.2], fov: 36 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <ambientLight intensity={0.75} />
          <directionalLight
            position={[5, 8, 6]}
            intensity={1.5}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0004}
            color="#FFFFFF"
          />
          <directionalLight position={[-6, 3, -4]} intensity={0.55} color="#DBEAFE" />
          <pointLight position={[3, 2, 4]} intensity={0.5} color="#FFEDD5" />

          <Environment resolution={256} frames={1}>
            <Lightformer form="rect" intensity={2.2} position={[0, 6, 4]} scale={[12, 6, 1]} color="#FFFFFF" />
            <Lightformer form="rect" intensity={1.4} position={[-6, 2, 2]} rotation={[0, Math.PI / 2, 0]} scale={[8, 6, 1]} color="#DBEAFE" />
            <Lightformer form="rect" intensity={1.1} position={[6, 1, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[8, 6, 1]} color="#FFEDD5" />
          </Environment>

          <Suspense fallback={null}>
            <CommerceSculpture />
            <ContactShadows
              position={[0, -1.42, 0]}
              opacity={0.28}
              scale={9}
              blur={2.4}
              far={4}
              color="#091124"
            />
          </Suspense>
        </Canvas>
      </WebGLBoundary>
    </div>
  );
}
