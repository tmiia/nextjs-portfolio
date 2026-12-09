'use client'

import React, { type FC, useEffect, useState } from 'react'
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

// Wait for the page to load and the main thread to go idle before pulling in
// three.js and compiling the shader, so it no longer competes with the first
// render and hydration.
const useIdleReady = () => {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let idleId: number | undefined
    let timeoutId: ReturnType<typeof setTimeout> | undefined

    const schedule = () => {
      if ('requestIdleCallback' in window) {
        idleId = window.requestIdleCallback(() => setReady(true), { timeout: 2000 })
      } else {
        timeoutId = setTimeout(() => setReady(true), 200)
      }
    }

    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })

    return () => {
      window.removeEventListener('load', schedule)
      if (idleId !== undefined) window.cancelIdleCallback(idleId)
      if (timeoutId !== undefined) clearTimeout(timeoutId)
    }
  }, [])

  return ready
}

const Background: FC<Props> = ({ columns = 4 }: Props) => {
  const canvasReady = useIdleReady()

  return (
    <div className={styles.backgroundContainer}>
      {canvasReady && <BackgroundCanvas />}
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
