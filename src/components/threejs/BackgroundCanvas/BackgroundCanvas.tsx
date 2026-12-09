'use client'

import { PerspectiveCamera } from "@react-three/drei"
import { Canvas } from "@react-three/fiber"
import React, { type FC } from 'react'

import styles from './BackgroundCanvas.module.scss'
import BackgroundPlane from "../BackgroundPlane/BackgroundPlane"

type Props = {}

// On phones the gradient is soft enough that a 1x canvas looks the same and
// costs up to ~2x fewer pixels per frame than 1.5x.
const MAX_DPR =
  typeof window !== 'undefined' && window.matchMedia('(max-width: 780px)').matches ? 1 : 1.5

const BackgroundCanvas : FC<Props> = () => {
  return (
    <Canvas
      gl={{ alpha: false, antialias: false, powerPreference: 'low-power' }}
      dpr={[1, MAX_DPR]}
      className={styles.canvas}
    >
      <PerspectiveCamera makeDefault={true} position={[0, 0, 5]} />
      <BackgroundPlane />
    </Canvas>
  )
}

export default BackgroundCanvas;
