'use client'

import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Mesh, ShaderMaterial, Color } from 'three';
import { useTheme } from 'next-themes'

import lavaFragmentShader from './Shader/Lavalamp/fragment.glsl';
import lavaVertexShader from './Shader/Lavalamp/vertex.glsl';

interface BackgroundPlaneProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  widthSegments?: number;
  heightSegments?: number;
}

const DARK_PALETTE = ['#00FFBF', '#363643', '#0A1128', '#11214F', '#030818'];
const LIGHT_PALETTE = ['#00FFBF', '#E3FBFF', '#F3F6FF', '#B4C5F6', '#EEF2FE'];

// How fast the palette catches up with the active theme, per second.
const THEME_LERP_RATE = 1.25;

const BackgroundPlane: React.FC<BackgroundPlaneProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 2,
  height = 2,
  widthSegments = 150,
  heightSegments = 150,
}) => {
  const meshRef = useRef<Mesh>(null);
  const viewport = useThree(state => state.viewport);
  // `resolvedTheme` rather than `theme`: with enableSystem, `theme` is the
  // string "system", which never matches and left the canvas on the light
  // palette while the CSS rendered dark.
  const { resolvedTheme } = useTheme();

  const darkColors = useMemo(() => DARK_PALETTE.map((c) => new Color(c)), []);
  const lightColors = useMemo(() => LIGHT_PALETTE.map((c) => new Color(c)), []);

  // Built once. Keying it on the theme rebuilt the material and forced a shader
  // recompile on every toggle, when only a uniform actually changes.
  const shaderMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: lavaVertexShader,
        fragmentShader: lavaFragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: DARK_PALETTE.map((c) => new Color(c)) },
        },
      }),
    []
  );

  useEffect(() => () => shaderMaterial.dispose(), [shaderMaterial]);

  const targetRef = useRef(darkColors);
  targetRef.current = resolvedTheme === 'light' ? lightColors : darkColors;

  useFrame((_, delta) => {
    shaderMaterial.uniforms.uTime.value += delta;

    // Eased straight into the uniform. Driving this through React state meant a
    // re-render on every single frame of a theme change.
    const current = shaderMaterial.uniforms.uColor.value as Color[];
    const target = targetRef.current;
    const step = Math.min(delta * THEME_LERP_RATE, 1);
    for (let i = 0; i < current.length; i++) {
      current[i].lerp(target[i], step);
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      rotation={rotation}
      scale={[viewport.width, viewport.height, 1]}
    >
      <planeGeometry args={[width, height, widthSegments, heightSegments]} />
      <primitive object={shaderMaterial} attach="material" />
    </mesh>
  );
};

export default BackgroundPlane;
