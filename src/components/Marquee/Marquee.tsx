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

    const targets = [firstTextRef.current, secondTextRef.current].filter(Boolean) as unknown as HTMLElement[];
    if (!targets.length) return;

    // Force a GPU layer (translate3d) so the huge text is composited instead of repainted every frame.
    gsap.set(targets, { force3D: true, xPercent: xPercent.current });
    const setX = gsap.quickSetter(targets, 'xPercent');

    // Run on GSAP's ticker (same loop as Lenis/ScrollTrigger) instead of a separate rAF.
    const tick = () => {
      xPercent.current += speed * direction.current * gsap.ticker.deltaRatio();

      if (xPercent.current <= -100) xPercent.current += 100;
      if (xPercent.current > 0) xPercent.current -= 100;

      setX(xPercent.current);
    };

    // Only animate while the marquee is on screen.
    let running = false;
    const start = () => { if (!running) { gsap.ticker.add(tick); running = true; } };
    const stop = () => { if (running) { gsap.ticker.remove(tick); running = false; } };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) start();
      else stop();
    });
    if (marquee.current) observer.observe(marquee.current);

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
      stop();
      observer.disconnect();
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
