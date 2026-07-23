"use client";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import styles from "./TransitionProvider.module.scss";

type StartParams = {
  /** Low-res preview src, already cached, used for an instant start. */
  imgSrc: string;
  /** High-res src (same URL the destination loads) faded in on top. */
  hiSrc: string;
  rect: DOMRect;
  slug: string;
};

type TransitionContextValue = {
  /** Entry transition from the home page (preview image grows, then reveals). */
  startProjectTransition: (params: StartParams) => void;
  /**
   * Destination signals it is mounted and its main image is loaded, passing the
   * on-screen rect of that image so the overlay can settle onto it seamlessly.
   * No-op if no transition is pending.
   */
  notifyProjectReady: (slug: string, rect: DOMRect) => void;
  pendingSlug: string | null;
};

const TransitionContext = createContext<TransitionContextValue | null>(null);

export const useProjectTransition = () => {
  const ctx = useContext(TransitionContext);
  if (!ctx) {
    throw new Error(
      "useProjectTransition must be used within a TransitionProvider"
    );
  }
  return ctx;
};

type Phase = "idle" | "cover" | "waiting" | "reveal";

const COVER_DURATION = 0.85;
const COVER_EASE = "power4.out";
const REVEAL_DURATION = 0.75;
const REVEAL_EASE = "power3.inOut";
const HIRES_FADE = 0.35;

// Mobile: a plain veil wipes upward. It rises from the bottom to cover the
// screen (cover), then keeps going up and off the top to reveal the
// destination (reveal). No image, no geometry handoff — just clip-path.
const MOBILE_QUERY = "(max-width: 780px)";
const VEIL_COVER_DURATION = 0.5;
const VEIL_REVEAL_DURATION = 0.5;
const VEIL_EASE = "power3.inOut";
const CLIP_HIDDEN_BOTTOM = "inset(100% 0% 0% 0%)";
const CLIP_FULL = "inset(0% 0% 0% 0%)";
const CLIP_HIDDEN_TOP = "inset(0% 0% 100% 0%)";

export const TransitionProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const [overlay, setOverlay] = useState<StartParams | null>(null);
  const overlayRef = useRef<StartParams | null>(null);
  overlayRef.current = overlay;

  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const hiRef = useRef<HTMLImageElement>(null);
  const phaseRef = useRef<Phase>("idle");
  const destRectRef = useRef<DOMRect | null>(null);

  // Track small screens so we can swap the image transition for a lightweight
  // clip-path veil. Kept in a ref too for use inside stable callbacks.
  const [isMobile, setIsMobile] = useState(false);
  const isMobileRef = useRef(false);
  useLayoutEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY);
    const update = () => {
      isMobileRef.current = mql.matches;
      setIsMobile(mql.matches);
    };
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  const cleanup = useCallback(() => {
    phaseRef.current = "idle";
    destRectRef.current = null;
    setOverlay(null);
    setPendingSlug(null);
  }, []);

  const startProjectTransition = useCallback((params: StartParams) => {
    destRectRef.current = null;
    setPendingSlug(params.slug);
    setOverlay(params);
  }, []);

  // Phase 3 (reveal): settle the fullscreen overlay onto the destination image's
  // real box (FLIP), so the handoff to the live image is pixel-seamless.
  const reveal = useCallback(() => {
    // Mobile: keep wiping upward, off the top edge, to reveal the new page.
    if (isMobileRef.current) {
      const veil = veilRef.current;
      if (!veil) {
        cleanup();
        return;
      }
      phaseRef.current = "reveal";
      gsap.to(veil, {
        clipPath: CLIP_HIDDEN_TOP,
        duration: VEIL_REVEAL_DURATION,
        ease: VEIL_EASE,
        onComplete: cleanup,
      });
      return;
    }

    const box = boxRef.current;
    const rect = destRectRef.current;
    if (!box) {
      cleanup();
      return;
    }
    phaseRef.current = "reveal";

    // Fallback: if we never learned the destination geometry, just fade out.
    if (!rect) {
      gsap.to(box, {
        opacity: 0,
        duration: REVEAL_DURATION * 0.5,
        ease: "power2.out",
        onComplete: cleanup,
      });
      return;
    }

    gsap.to(box, {
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      borderRadius: 12,
      duration: REVEAL_DURATION,
      ease: REVEAL_EASE,
      onComplete: cleanup,
    });
  }, [cleanup]);

  const notifyProjectReady = useCallback(
    (slug: string, rect: DOMRect) => {
      if (phaseRef.current === "waiting" && overlayRef.current?.slug === slug) {
        destRectRef.current = rect;
        reveal();
      }
    },
    [reveal]
  );

  // Phase 1 (cover): grow the preview image to fullscreen, then navigate.
  // Phase 2 (waiting): hold until the destination reports it is ready.
  // Phase 3 (reveal): handled by `reveal()` once notified.
  useLayoutEffect(() => {
    if (!overlay) return;
    const { slug } = overlay;

    // Mobile: open the veil from the center to the edges, then navigate.
    if (isMobileRef.current) {
      const veil = veilRef.current;
      if (!veil) return;
      phaseRef.current = "cover";
      gsap.set(veil, { clipPath: CLIP_HIDDEN_BOTTOM });

      const tl = gsap.timeline();
      tl.to(veil, {
        clipPath: CLIP_FULL,
        duration: VEIL_COVER_DURATION,
        ease: VEIL_EASE,
      }).add(() => {
        phaseRef.current = "waiting";
        routerRef.current.push(`/projects/${slug}`);
      });

      const failSafe = setTimeout(() => {
        if (phaseRef.current === "waiting") reveal();
      }, 5000);

      return () => {
        tl.kill();
        clearTimeout(failSafe);
      };
    }

    if (!boxRef.current) return;
    const box = boxRef.current;
    const { rect } = overlay;
    phaseRef.current = "cover";

    // If the high-res image is already cached, show it right away.
    if (hiRef.current?.complete && hiRef.current.naturalWidth > 0) {
      gsap.set(hiRef.current, { opacity: 1 });
    }

    gsap.set(box, {
      position: "fixed",
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      opacity: 1,
      borderRadius: 8,
    });

    const tl = gsap.timeline();
    tl.to(box, {
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      borderRadius: 0,
      duration: COVER_DURATION,
      ease: COVER_EASE,
    }).add(() => {
      phaseRef.current = "waiting";
      routerRef.current.push(`/projects/${slug}`);
    });

    // Safety net: reveal even if the ready signal never arrives.
    const failSafe = setTimeout(() => {
      if (phaseRef.current === "waiting") reveal();
    }, 5000);

    return () => {
      tl.kill();
      clearTimeout(failSafe);
    };
  }, [overlay, reveal]);

  return (
    <TransitionContext.Provider
      value={{ startProjectTransition, notifyProjectReady, pendingSlug }}
    >
      {children}
      {overlay && (
        <div className={styles.layer} aria-hidden>
          {isMobile ? (
            <div ref={veilRef} className={styles.veil} />
          ) : (
            <div ref={boxRef} className={styles.box}>
              <img src={overlay.imgSrc} alt="" className={styles.image} />
              <img
                ref={hiRef}
                src={overlay.hiSrc}
                alt=""
                className={styles.image}
                style={{ opacity: 0 }}
                onLoad={(e) =>
                  gsap.to(e.currentTarget, {
                    opacity: 1,
                    duration: HIRES_FADE,
                    ease: "power1.out",
                  })
                }
              />
            </div>
          )}
        </div>
      )}
    </TransitionContext.Provider>
  );
};

export default TransitionProvider;
