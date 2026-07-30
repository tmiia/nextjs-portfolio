"use client";
import { useEffect, useRef, ReactElement, cloneElement } from 'react';
import gsap from 'gsap';
import styles from './FadingReveal.module.scss';

export interface FadingRevealProps {
  children: ReactElement;
  duration?: number;
  delay?: number;
  play: boolean;
  /** Jump straight to the revealed state without playing the fade. */
  instant?: boolean;
}

export const FadingReveal = ({ children, duration = 0.5, delay = 0, play, instant = false }: FadingRevealProps) => {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!play || !ref.current) return;
    if (instant) {
      gsap.set(ref.current, { opacity: 1 });
      return;
    }
    gsap.to(ref.current, {
      opacity: 1,
      duration,
      ease: 'expo.inOut',
      delay
    });
  }, [play, duration, delay, instant]);

  return cloneElement(children, {
    ref,
    className: `${(children.props as { className?: string }).className || ''} ${styles.fadingElt}`.trim()
  } as any);
};
