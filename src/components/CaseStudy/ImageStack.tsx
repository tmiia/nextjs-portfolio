"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import styles from "./ImageStack.module.scss";

export type CaseStudyMedia = {
  filename: string;
  alt?: string;
  [key: string]: any;
};

interface ImageStackProps {
  medias: CaseStudyMedia[];
  title: string;
  scrollRef: RefObject<HTMLElement | null>;
  onMainLoad?: (rect: DOMRect) => void;
}

const HOLD_DELAY = 400;
const REVEAL_INTERVAL = 480;

const buildSrc = (filename: string, width = 1600) =>
  filename ? `${filename}/m/${width}x0` : "";

export const ImageStack = ({
  medias,
  title,
  scrollRef,
  onMainLoad,
}: ImageStackProps) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const revealedRef = useRef(1);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const mainLoadedRef = useRef(false);
  const [showHint, setShowHint] = useState(false);

  const hasMultiple = medias.length > 1;

  const handleMainLoad = () => {
    if (mainLoadedRef.current) return;
    mainLoadedRef.current = true;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) onMainLoad?.(rect);
  };

  // Soft-body skew driven by the active project's scroll velocity.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    let last = scrollRef.current?.scrollTop ?? 0;
    let raf = 0;

    const setSkew = gsap.quickTo(el, "skewY", { duration: 0.5, ease: "power3" });
    const setRot = gsap.quickTo(el, "rotation", {
      duration: 0.5,
      ease: "power3",
    });

    const loop = () => {
      const current = scrollRef.current?.scrollTop ?? 0;
      const velocity = current - last;
      last = current;

      // Ignore huge jumps: those are programmatic scrollTop resets (project
      // switch), not real user scrolling, and would trigger a phantom wobble.
      const v = Math.abs(velocity) > 200 ? 0 : velocity;
      const clamped = gsap.utils.clamp(-6, 6, v * 0.02);
      setSkew(clamped);
      setRot(clamped * 0.01);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [scrollRef]);

  // Fire the ready signal even if the image was already cached.
  useEffect(() => {
    const first = imgRefs.current[0];
    if (first?.complete && first.naturalWidth > 0) handleMainLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
      if (intervalTimer.current) clearInterval(intervalTimer.current);
    };
  }, []);

  const revealNext = () => {
    const next = revealedRef.current;
    if (next >= medias.length) {
      if (intervalTimer.current) clearInterval(intervalTimer.current);
      return;
    }

    const img = imgRefs.current[next];
    if (img) {
      const rotation = gsap.utils.random(-8, 8);
      const offset = gsap.utils.random(-12, 12);
      gsap.set(img, { zIndex: 100 + next });
      gsap.fromTo(
        img,
        { opacity: 0, scale: 1.06, rotation: rotation * 0.4 },
        {
          opacity: 1,
          scale: 1,
          rotation,
          x: offset,
          duration: 0.55,
          ease: "power3.out",
        }
      );
    }

    revealedRef.current = next + 1;
  };

  const startHold = () => {
    if (!hasMultiple || revealedRef.current >= medias.length) return;
    holdTimer.current = setTimeout(() => {
      revealNext();
      intervalTimer.current = setInterval(revealNext, REVEAL_INTERVAL);
    }, HOLD_DELAY);
  };

  const endHold = () => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (intervalTimer.current) {
      clearInterval(intervalTimer.current);
      intervalTimer.current = null;
    }
  };

  if (medias.length === 0) return null;

  return (
    <div
      className={styles.wrap}
      ref={wrapRef}
      onPointerEnter={() => hasMultiple && setShowHint(true)}
      onPointerLeave={() => {
        setShowHint(false);
        endHold();
      }}
      onPointerDown={startHold}
      onPointerUp={endHold}
      onPointerCancel={endHold}
    >
      {medias.map((media, i) => (
        <img
          key={media._uid || i}
          ref={(el) => {
            imgRefs.current[i] = el;
          }}
          src={buildSrc(media.filename)}
          alt={media.alt || title}
          className={styles.image}
          data-stack-index={i}
          style={{ zIndex: medias.length - i, opacity: i === 0 ? 1 : 0 }}
          loading={i === 0 ? "eager" : "lazy"}
          draggable={false}
          onLoad={i === 0 ? handleMainLoad : undefined}
        />
      ))}

      {hasMultiple && (
        <span
          className={`${styles.hint} ${showHint ? styles.hintVisible : ""}`}
          aria-hidden
        >
          (maintenir pour voir +)
        </span>
      )}
    </div>
  );
};
