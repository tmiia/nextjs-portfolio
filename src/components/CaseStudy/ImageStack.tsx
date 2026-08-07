"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  isActive?: boolean;
  /**
   * Active project or one of its immediate neighbours. Only these are worth
   * fetching: the viewer keeps every project mounted, and hidden sections still
   * cover the viewport, so the lazy-loading heuristic would download all of them.
   */
  isNear?: boolean;
  onMainLoad?: (rect: DOMRect) => void;
  videoUrl?: string;
  videoPoster?: string;
}


// Capped at 2560: above that the extra pixels are invisible even on a retina
// laptop, and the files grow much faster than the perceived sharpness.
const DESKTOP_WIDTHS = [640, 1024, 1440, 1920, 2560];
const MOBILE_WIDTHS = [480, 640, 828, 1080, 1290];
const MOBILE_RATIO = 3 / 4;
const QUALITY = 80;

const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogg|ogv)(\?.*)?$/i;

const isVideo = (filename?: string) => !!filename && VIDEO_EXT.test(filename);

// `format(webp)` is not optional: without it Storyblok returns the source PNG,
// which is an order of magnitude heavier for the same pixels.
export const buildSrc = (filename: string, width = 1600, ratio?: number) => {
  if (!filename) return "";
  const height = ratio ? Math.round(width / ratio) : 0;
  const crop = ratio ? "/smart" : "";
  return `${filename}/m/${width}x${height}${crop}/filters:quality(${QUALITY}):format(webp)`;
};

const buildSrcSet = (
  filename: string,
  widths: number[] = DESKTOP_WIDTHS,
  ratio?: number
) =>
  filename
    ? widths.map((w) => `${buildSrc(filename, w, ratio)} ${w}w`).join(", ")
    : undefined;

export const MOBILE_MEDIA = "(max-width: 779px)";
const DESKTOP_MEDIA = "(min-width: 780px)";
const MOBILE_SIZES = "calc(100vw - 1.5rem)";
const DESKTOP_SIZES = "calc(100vw - 4rem)";

/**
 * The srcset/sizes pair the hero media resolves to. Exported so the transition
 * overlay can warm the exact file the case study is about to request: any other
 * width would be a second download rather than a prefetch.
 */
export const heroSource = (filename: string, mobile = false) =>
  mobile
    ? { srcSet: buildSrcSet(filename, MOBILE_WIDTHS, MOBILE_RATIO), sizes: MOBILE_SIZES }
    : { srcSet: buildSrcSet(filename, DESKTOP_WIDTHS), sizes: DESKTOP_SIZES };

export const ImageStack = ({
  medias,
  title,
  isActive,
  isNear,
  onMainLoad,
  videoUrl,
  videoPoster,
}: ImageStackProps) => {
  // Rendered outside the projects viewer (e.g. straight from Storyblok) there is
  // no active/near notion, so everything loads.
  const active = isActive ?? true;
  const near = isNear ?? active;

  // A video URL, when present, takes the base slot (index 0) of the stack.
  const items: CaseStudyMedia[] = videoUrl
    ? [{ filename: videoUrl }, ...medias]
    : medias;

  // The stack behind the base media is only reachable by clicking the active
  // project, so it never needs to exist anywhere else.
  const rendered = active ? items : near ? items.slice(0, 1) : [];

  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRefs = useRef<(HTMLImageElement | HTMLVideoElement | null)[]>([]);
  const revealedRef = useRef(1);
  const mainLoadedRef = useRef(false);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const setCursorX = useRef<((v: number) => void) | null>(null);
  const setCursorY = useRef<((v: number) => void) | null>(null);
  const cursorVisibleRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);

  const hasMultiple = items.length > 1;

  useEffect(() => setMounted(true), []);

  const handleMainLoad = () => {
    if (mainLoadedRef.current) return;
    mainLoadedRef.current = true;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) onMainLoad?.(rect);
  };

  // Fire the ready signal even if the media was already cached.
  useEffect(() => {
    const first = imgRefs.current[0];
    if (
      first instanceof HTMLImageElement &&
      first.complete &&
      first.naturalWidth > 0
    ) {
      handleMainLoad();
    } else if (first instanceof HTMLVideoElement && first.readyState >= 2) {
      handleMainLoad();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Set up the cursor-following label once it's mounted (in the body portal).
  // Everything (position + visibility) is driven through GSAP so there's no
  // clash between GSAP's transform writes and CSS transforms.
  useEffect(() => {
    const el = cursorRef.current;
    if (!el) return;
    gsap.set(el, { scale: 0.8, autoAlpha: 0, x: 0, y: 0 });
    setCursorX.current = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
    setCursorY.current = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
  }, [mounted]);

  const showCursor = (e: React.PointerEvent) => {
    const el = cursorRef.current;
    // Skip touch pointers: on mobile the static hint handles the messaging and
    // we don't want the follow label popping up on tap.
    if (e.pointerType === "touch") return;
    if (!hasMultiple || !el || cursorVisibleRef.current) return;
    cursorVisibleRef.current = true;
    gsap.set(el, { x: e.clientX, y: e.clientY });
    gsap.to(el, { autoAlpha: 1, scale: 1, duration: 0.3, ease: "power3.out" });
  };

  const moveCursor = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    if (!cursorVisibleRef.current) {
      showCursor(e);
      return;
    }
    setCursorX.current?.(e.clientX);
    setCursorY.current?.(e.clientY);
  };

  const hideCursor = () => {
    const el = cursorRef.current;
    if (!el) return;
    cursorVisibleRef.current = false;
    gsap.to(el, { autoAlpha: 0, scale: 0.8, duration: 0.25, ease: "power3.out" });
  };

  // Collapse the stack back to just the base image.
  const resetStack = () => {
    for (let i = 1; i < items.length; i++) {
      const img = imgRefs.current[i];
      if (img) {
        gsap.set(img, {
          opacity: 0,
          x: 0,
          rotation: 0,
          scale: 1,
          zIndex: items.length - i,
        });
      }
    }
    revealedRef.current = 1;
  };

  // Reset to the first image whenever we switch projects — no stack state is
  // carried over from one project to another.
  useEffect(() => {
    resetStack();
    setHintDismissed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  // Only the project on screen plays. Left to `autoPlay` alone every mounted
  // project would stream its video at once.
  useEffect(() => {
    const media = imgRefs.current[0];
    if (!(media instanceof HTMLVideoElement)) return;
    if (active) media.play().catch(() => {});
    else media.pause();
  }, [active]);

  const revealNext = () => {
    const next = revealedRef.current;

    if (next >= items.length) {
      resetStack();
      // Back to the base image: show the hint again so it's clear the stack
      // can be cycled through once more.
      setHintDismissed(false);
      return;
    }

    // Hide the hint as soon as the user starts revealing images.
    setHintDismissed(true);

    const img = imgRefs.current[next];
    if (img) {
      const rotation = gsap.utils.random(-2.5, 2.5);
      const offset = gsap.utils.random(-6, 6);
      gsap.set(img, { zIndex: 100 + next });
      gsap.fromTo(
        img,
        { opacity: 0, scale: 1.03, rotation: rotation * 0.4 },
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

  if (items.length === 0) return null;

  return (
    <div
      className={`${styles.wrap} ${hasMultiple ? styles.interactive : ""}`}
      ref={wrapRef}
      onPointerEnter={showCursor}
      onPointerLeave={hideCursor}
      onPointerMove={moveCursor}
      onClick={() => hasMultiple && revealNext()}
    >
      {rendered.map((media, i) => {
        // Only the base media (index 0) can be a video; the rest stay images.
        if (i === 0 && isVideo(media.filename)) {
          return (
            <video
              key={media._uid || i}
              ref={(el) => {
                imgRefs.current[i] = el;
              }}
              src={media.filename}
              poster={videoPoster ? buildSrc(videoPoster) : undefined}
              className={styles.image}
              data-stack-index={i}
              style={{
                zIndex: items.length - i,
                opacity: 1,
                backgroundColor: "var(--background-color)",
              }}
              autoPlay={active}
              muted
              loop
              playsInline
              preload={active ? "auto" : "metadata"}
              draggable={false}
              onLoadedData={handleMainLoad}
            />
          );
        }

        return (
          <picture key={media._uid || i} className={styles.picture}>
            <source
              media={MOBILE_MEDIA}
              srcSet={buildSrcSet(media.filename, MOBILE_WIDTHS, MOBILE_RATIO)}
              sizes={MOBILE_SIZES}
            />
            <source
              media={DESKTOP_MEDIA}
              srcSet={buildSrcSet(media.filename)}
              sizes={DESKTOP_SIZES}
            />
            <img
              ref={(el) => {
                imgRefs.current[i] = el;
              }}
              src={buildSrc(media.filename)}
              alt={media.alt || title}
              className={styles.image}
              data-stack-index={i}
              style={{ zIndex: items.length - i, opacity: i === 0 ? 1 : 0 }}
              loading={active && i === 0 ? "eager" : "lazy"}
              fetchPriority={active && i === 0 ? "high" : "auto"}
              draggable={false}
              onLoad={i === 0 ? handleMainLoad : undefined}
            />
          </picture>
        );
      })}

      {hasMultiple && (
        <span
          className={`${styles.hint} ${hintDismissed ? styles.hintHidden : ""}`}
          aria-hidden
        >
          [tap to see more]
        </span>
      )}

      {hasMultiple &&
        mounted &&
        createPortal(
          <span ref={cursorRef} className={styles.cursor} aria-hidden>
            [click to see more]
          </span>,
          document.body
        )}
    </div>
  );
};
