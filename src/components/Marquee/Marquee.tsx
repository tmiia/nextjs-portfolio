"use client";
import { ReactElement, useEffect, useRef } from 'react';
import React from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from './Marquee.module.scss'


interface MarqueeProps {
  children: ReactElement<any>
  speed?: number;
  play?: boolean;
  className?: string;
  container: HTMLElement | null;
}


export const Marquee = ({ children, speed = 0.07, play = true, className, container }: MarqueeProps) => {
  const marquee = useRef<HTMLDivElement>(null);
  const firstTextRef = useRef<HTMLElement[]>([]);
  const secondTextRef = useRef<HTMLElement[]>([]);
  const xPercent = useRef(0);
  const direction = useRef(-1);

  useEffect(() => {
    if (!play) return;

    gsap.registerPlugin(ScrollTrigger);

    let rafId = 0;

    const animation = () => {
      if (xPercent.current <= -100) {
        xPercent.current = 0;
      }

      if (xPercent.current > 0) {
        xPercent.current = -100;
      }

      gsap.set(firstTextRef.current, { xPercent: xPercent.current });
      gsap.set(secondTextRef.current, { xPercent: xPercent.current });

      xPercent.current += speed * direction.current * gsap.ticker.deltaRatio();
      rafId = requestAnimationFrame(animation);
    };

    rafId = requestAnimationFrame(animation);

    const tween = gsap.to(marquee.current, {
      scrollTrigger: {
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.25,
        onUpdate: e => (direction.current = e.direction * -1)
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [play, speed, container]);

  return (
    <div className={`${styles.marquee} ${className}`} ref={marquee}>
      { React.cloneElement(children, {ref: firstTextRef, className: `${children.props.className || ''} ${styles.text}`.trim()}) }
      { React.cloneElement(children, {ref: secondTextRef, className: `${children.props.className || ''} ${styles.text}`.trim()}) }
    </div>
  );
};
