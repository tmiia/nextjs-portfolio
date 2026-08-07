'use client'

import { PerspectiveCamera } from "@react-three/drei"
import { Canvas } from "@react-three/fiber"
import React, { type FC } from 'react'

import styles from './BackgroundCanvas.module.scss'
import BackgroundPlane from "../BackgroundPlane/BackgroundPlane"

type Props = {}

const BackgroundCanvas : FC<Props> = () => {
  return (
    <Canvas
      gl={{ alpha: false, antialias: false, powerPreference: 'low-power' }}
      dpr={[1, 1.5]}
      className={styles.canvas}
    >
      <PerspectiveCamera makeDefault={true} position={[0, 0, 5]} />
      <BackgroundPlane />
    </Canvas>
  )
}

export default BackgroundCanvas;
