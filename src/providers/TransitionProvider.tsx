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
  imgSrc: string;
  hiSrc: string;
  /** Same candidates the destination hero will offer, so both resolve to one file. */
  hiSrcSet?: string;
  hiSizes?: string;
  rect: DOMRect;
  slug: string;
};

type EntryInfo = { slug: string; scrollY: number };
type BackInfo = {
  slug: string;
  scrollY: number;
  sameProject: boolean;
};

type TransitionContextValue = {
  startProjectTransition: (params: StartParams) => void;
  startBackTransition: (params: StartParams) => void;
  notifyProjectReady: (slug: string, rect: DOMRect) => void;
  notifyHomeReady: (slug: string, rect: DOMRect | null) => void;
  pendingSlug: string | null;
  backTransition: BackInfo | null;
};

const TransitionContext = createContext<TransitionContextValue | null>(null);

/**
 * Pull the destination hero into the HTTP cache. A detached image is enough,
 * and it starts inside the click handler rather than waiting for the overlay to
 * render — which the mobile path never does, since it shows a veil instead.
 */
const warmHero = ({ hiSrc, hiSrcSet, hiSizes }: StartParams) => {
  if (!hiSrcSet && !hiSrc) return;
  const img = new Image();
  // `sizes` has to be set before `srcset` or the candidate picked is the wrong one.
  if (hiSizes) img.sizes = hiSizes;
  if (hiSrcSet) img.srcset = hiSrcSet;
  else img.src = hiSrc;
};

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
type Mode = "forward" | "back";

const COVER_DURATION = 0.85;
const COVER_EASE = "power4.out";
const REVEAL_DURATION = 0.75;
const REVEAL_EASE = "power3.inOut";
const HIRES_FADE = 0.35;
const PREVIEW_WIDTH = 300;
const PREVIEW_RATIO = 16 / 9;
const BACK_SHRINK_DURATION = 0.6;
const BACK_SHRINK_EASE = "power3.inOut";
const BACK_POOF_DURATION = 0.35;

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
  const [backTransition, setBackTransition] = useState<BackInfo | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const hiRef = useRef<HTMLImageElement>(null);
  const phaseRef = useRef<Phase>("idle");
  const modeRef = useRef<Mode>("forward");
  const destRectRef = useRef<DOMRect | null>(null);
  const entryRef = useRef<EntryInfo | null>(null);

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
    modeRef.current = "forward";
    destRectRef.current = null;
    setOverlay(null);
    setPendingSlug(null);
    setBackTransition(null);
  }, []);

  const startProjectTransition = useCallback((params: StartParams) => {
    destRectRef.current = null;
    modeRef.current = "forward";
    entryRef.current = { slug: params.slug, scrollY: window.scrollY };

    // The cover animation owns the next ~850ms whatever happens. Kick the route
    // payload and the hero off now so they land inside that window instead of
    // starting once it ends.
    routerRef.current.prefetch(`/projects/${params.slug}`);
    warmHero(params);

    setPendingSlug(params.slug);
    setOverlay(params);
  }, []);

  const reveal = useCallback(() => {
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

  const backReveal = useCallback(() => {
    const box = boxRef.current;
    const rect = destRectRef.current;
    if (!box) {
      cleanup();
      return;
    }
    phaseRef.current = "reveal";

    if (!rect) {
      gsap.to(box, {
        opacity: 0,
        duration: REVEAL_DURATION * 0.5,
        ease: "power2.out",
        onComplete: cleanup,
      });
      return;
    }

    const thumbW = PREVIEW_WIDTH;
    const thumbH = PREVIEW_WIDTH / PREVIEW_RATIO;
    const left = rect.left + rect.width / 2 - thumbW / 2;
    const top = rect.top + rect.height / 2 - thumbH / 2;

    const tl = gsap.timeline({ onComplete: cleanup });
    tl.to(box, {
      top,
      left,
      width: thumbW,
      height: thumbH,
      borderRadius: 8,
      rotation: -5,
      duration: BACK_SHRINK_DURATION,
      ease: BACK_SHRINK_EASE,
    }).to(
      box,
      {
        scale: 0,
        opacity: 0,
        transformOrigin: "center center",
        duration: BACK_POOF_DURATION,
        ease: "power2.in",
      },
      "+=0.05"
    );
  }, [cleanup]);

  const notifyProjectReady = useCallback(
    (slug: string, rect: DOMRect) => {
      if (
        modeRef.current === "forward" &&
        phaseRef.current === "waiting" &&
        overlayRef.current?.slug === slug
      ) {
        destRectRef.current = rect;
        reveal();
      }
    },
    [reveal]
  );

  const notifyHomeReady = useCallback(
    (slug: string, rect: DOMRect | null) => {
      if (
        modeRef.current === "back" &&
        phaseRef.current === "waiting" &&
        overlayRef.current?.slug === slug
      ) {
        destRectRef.current = rect;
        if (isMobileRef.current) reveal();
        else backReveal();
      }
    },
    [reveal, backReveal]
  );

  const startBackTransition = useCallback((params: StartParams) => {
    const entry = entryRef.current;

    if (!entry) {
      routerRef.current.push("/");
      return;
    }

    // Mobile veils for 500ms before pushing; the home payload can be fetched
    // during that window rather than after it.
    routerRef.current.prefetch("/");

    if (isMobileRef.current) {
      destRectRef.current = null;
      modeRef.current = "back";
      setPendingSlug(params.slug);
      setBackTransition({
        slug: params.slug,
        scrollY: entry.scrollY,
        sameProject: entry.slug === params.slug,
      });
      setOverlay(params);
      return;
    }

    if (params.rect.width === 0) {
      routerRef.current.push("/");
      return;
    }

    destRectRef.current = null;
    modeRef.current = "back";
    setPendingSlug(params.slug);
    setBackTransition({
      slug: params.slug,
      scrollY: entry.scrollY,
      sameProject: entry.slug === params.slug,
    });
    setOverlay(params);
  }, []);

  useLayoutEffect(() => {
    if (!overlay) return;
    const { slug } = overlay;

    if (isMobileRef.current) {
      const veil = veilRef.current;
      if (!veil) return;
      const isBack = modeRef.current === "back";
      phaseRef.current = "cover";
      gsap.set(veil, { clipPath: CLIP_HIDDEN_BOTTOM });

      const tl = gsap.timeline();
      tl.to(veil, {
        clipPath: CLIP_FULL,
        duration: VEIL_COVER_DURATION,
        ease: VEIL_EASE,
      }).add(() => {
        phaseRef.current = "waiting";
        if (isBack) routerRef.current.push("/", { scroll: false });
        else routerRef.current.push(`/projects/${slug}`);
      });

      const failSafe = setTimeout(() => {
        if (phaseRef.current === "waiting") reveal();
      }, 5000);

      return () => {
        tl.kill();
        clearTimeout(failSafe);
      };
    }

    if (modeRef.current === "back") {
      const box = boxRef.current;
      if (!box) return;
      const { rect } = overlay;
      phaseRef.current = "cover";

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
        borderRadius: 12,
      });

      phaseRef.current = "waiting";
      routerRef.current.push("/", { scroll: false });

      const failSafe = setTimeout(() => {
        if (phaseRef.current === "waiting") backReveal();
      }, 5000);

      return () => {
        clearTimeout(failSafe);
      };
    }

    if (!boxRef.current) return;
    const box = boxRef.current;
    const { rect } = overlay;
    phaseRef.current = "cover";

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

    const failSafe = setTimeout(() => {
      if (phaseRef.current === "waiting") reveal();
    }, 5000);

    return () => {
      tl.kill();
      clearTimeout(failSafe);
    };
  }, [overlay, reveal, backReveal]);

  return (
    <TransitionContext.Provider
      value={{
        startProjectTransition,
        startBackTransition,
        notifyProjectReady,
        notifyHomeReady,
        pendingSlug,
        backTransition,
      }}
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
                srcSet={overlay.hiSrcSet}
                sizes={overlay.hiSizes}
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
