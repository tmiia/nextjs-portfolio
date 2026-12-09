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
  const direction = useRef(-1);

  useEffect(() => {
    if (!play) return;

    gsap.registerPlugin(ScrollTrigger);

    const targets = [firstTextRef.current, secondTextRef.current].filter(Boolean) as unknown as HTMLElement[];
    if (!targets.length) return;

    // The loop runs as a Web Animation on `transform` only, so the browser plays it on
    // the compositor thread. A JS loop (rAF / gsap.ticker) shares the main thread with
    // Lenis, ScrollTrigger and the WebGL background, and stuttered on mobile while scrolling.
    // `speed` keeps its old meaning: xPercent per 60fps frame.
    const duration = 100 / (speed * 60) * 1000;
    const animations = targets.map(el =>
      el.animate(
        [{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(-100%, 0, 0)' }],
        { duration, iterations: Infinity, easing: 'linear' }
      )
    );
    // Start far from 0 so playing backwards (scroll up) never reaches the start and finishes.
    animations.forEach(a => (a.currentTime = duration * 10000));

    const setDirection = (dir: number) => {
      if (dir === direction.current) return;
      direction.current = dir;
      animations.forEach(a => a.updatePlaybackRate(dir < 0 ? 1 : -1));
    };
    direction.current = -1;

    // Pause while off screen.
    const observer = new IntersectionObserver(([entry]) => {
      animations.forEach(a => (entry.isIntersecting ? a.play() : a.pause()));
    });
    if (marquee.current) observer.observe(marquee.current);

    const tween = gsap.to(marquee.current, {
      scrollTrigger: {
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.25,
        onUpdate: e => setDirection(e.direction * -1)
      }
    });

    return () => {
      observer.disconnect();
      animations.forEach(a => a.cancel());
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
