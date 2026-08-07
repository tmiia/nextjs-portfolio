'use client'

import React, { type FC } from 'react'
import dynamic from 'next/dynamic'
import styles from './Background.module.scss'

// three.js, r3f and drei account for roughly 1 MB of the client bundle. Loading
// the canvas from its own chunk keeps that weight off the routes that never
// render one, and off the critical path of the ones that do.
const BackgroundCanvas = dynamic(
  () => import('../threejs/BackgroundCanvas/BackgroundCanvas'),
  { ssr: false }
)

type Props = {
  columns?: number
}

const Background: FC<Props> = ({ columns = 4 }: Props) => {
  return (
    <div className={styles.backgroundContainer}>
      <BackgroundCanvas />
      <div className={`grid-container ${styles.colsContainer}`}>
        {Array.from({ length: columns }).map((_, index) => (
          <div key={index} className={`${index % 2 === 0 ? `${styles.lg}` : ''} ${styles.grainyCol}`}/>
        ))}
      </div>
      <div className={`grid-container ${styles.colsContainer}`}>
        {Array.from({ length: columns }).map((_, index) => (
          <div key={index} className={`${index % 2 === 0 ? `${styles.lg}` : ''} ${styles.grainyCol}`}/>
        ))}
      </div>
    </div>
  )
}

export default Background
