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

    // Only opacity is animated (composited, no reflow). fontWeight is left to
    // CSS so scrolling never triggers a text layout pass.
    chars.forEach((char) => {
      char.style.opacity = "0.25";
    });

    // Overscroll accumulated past the bottom edge (fed by ProjectsViewer). The
    // reveal spans the whole scrollable content plus this switch distance, so it
    // fills up exactly as the next project is triggered.
    let overscroll = 0;
    // Number of chars currently lit; used to only touch the ones that change.
    let lastActive = 0;
    let raf = 0;

    const apply = () => {
      raf = 0;
      const max = scroller.scrollHeight - scroller.clientHeight;
      const denom = max + WHEEL_THRESHOLD;
      const progress = gsap.utils.clamp(
        0,
        1,
        (scroller.scrollTop + overscroll) / denom
      );
      const active = Math.round(progress * chars.length);
      if (active === lastActive) return;

      if (active > lastActive) {
        for (let i = lastActive; i < active; i++) {
          if (chars[i]) chars[i].style.opacity = "1";
        }
      } else {
        for (let i = active; i < lastActive; i++) {
          if (chars[i]) chars[i].style.opacity = "0.25";
        }
      }
      lastActive = active;
    };

    // Coalesce bursts of scroll/overscroll events into a single write per frame.
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    const onScroll = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      // Leaving the bottom edge cancels any pending overscroll reveal.
      if (scroller.scrollTop < max - 1) overscroll = 0;
      schedule();
    };

    const onOverscroll = (e: Event) => {
      overscroll = (e as CustomEvent<number>).detail || 0;
      schedule();
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener(OVERSCROLL_EVENT, onOverscroll);
    apply();

    return () => {
      if (raf) cancelAnimationFrame(raf);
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
