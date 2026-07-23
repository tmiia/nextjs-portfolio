"use client";
import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import SplitType from "split-type";
import { WHEEL_THRESHOLD, OVERSCROLL_EVENT } from "../ProjectsViewer/constants";
import styles from "./NextProjectIndicator.module.scss";

interface NextProjectIndicatorProps {
  isLast?: boolean;
  scrollRef: RefObject<HTMLElement | null>;
}

export const NextProjectIndicator = ({
  isLast,
  scrollRef,
}: NextProjectIndicatorProps) => {
  const ref = useRef<HTMLParagraphElement>(null);

  const label = isLast
    ? "Scroll to go back to the first project"
    : "Scroll to see the next project";

  useEffect(() => {
    const el = ref.current;
    const scroller = scrollRef.current;
    if (!el || !scroller) return;

    const split = new SplitType(el, { types: "chars" });
    const chars = split.chars || [];

    gsap.set(chars, { opacity: 0.25, fontWeight: 200 });

    // Overscroll accumulated past the bottom edge (fed by ProjectsViewer). The
    // reveal spans the whole scrollable content plus this switch distance, so it
    // fills up exactly as the next project is triggered.
    let overscroll = 0;

    const apply = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      const denom = max + WHEEL_THRESHOLD;
      const progress = gsap.utils.clamp(
        0,
        1,
        (scroller.scrollTop + overscroll) / denom
      );
      const active = Math.round(progress * chars.length);
      chars.forEach((char, i) => {
        const on = i < active;
        gsap.set(char, {
          opacity: on ? 1 : 0.25,
          fontWeight: on ? 200 : 100,
        });
      });
    };

    const onScroll = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      // Leaving the bottom edge cancels any pending overscroll reveal.
      if (scroller.scrollTop < max - 1) overscroll = 0;
      apply();
    };

    const onOverscroll = (e: Event) => {
      overscroll = (e as CustomEvent<number>).detail || 0;
      apply();
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener(OVERSCROLL_EVENT, onOverscroll);
    apply();

    return () => {
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener(OVERSCROLL_EVENT, onOverscroll);
      split.revert();
    };
  }, [label, scrollRef]);

  return (
    <p className={styles.indicator} ref={ref}>
      {label}
    </p>
  );
};
