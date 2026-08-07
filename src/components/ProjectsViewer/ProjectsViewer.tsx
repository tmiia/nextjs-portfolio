"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { CaseStudy, type CaseStudyType } from "../CaseStudy/CaseStudy";
import { buildSrc } from "../CaseStudy/ImageStack";
import { ProjectCTA } from "../ProjectCTA/ProjectCTA";
import { HomeButton } from "../HomeButton/HomeButton";
import { useProjectTransition } from "@/providers/TransitionProvider";
import { WHEEL_THRESHOLD, TOUCH_THRESHOLD, OVERSCROLL_EVENT } from "./constants";
import styles from "./ProjectsViewer.module.scss";

export type ViewerProject = {
  slug: string;
  content: CaseStudyType;
};

interface ProjectsViewerProps {
  projects: ViewerProject[];
  initialSlug: string;
}

const dispatchOverscroll = (section: HTMLElement | null, amount: number) => {
  section?.dispatchEvent(new CustomEvent(OVERSCROLL_EVENT, { detail: amount }));
};

const mainImageSrc = (project: ViewerProject) => {
  // Prefer an explicit poster (needed for video-first projects, whose base
  // media isn't an image in `medias`); fall back to the first image otherwise.
  const filename =
    project.content?.videoPoster?.filename ||
    project.content?.medias?.[0]?.filename;
  return filename ? buildSrc(filename, 1600) : "";
};

// Switching is always one step, so keeping the two adjacent projects loaded is
// enough for the swap to feel instant without paying for the whole list.
const isNear = (index: number, active: number, count: number) => {
  if (count === 0) return false;
  const distance = Math.abs(index - active);
  return Math.min(distance, count - distance) <= 1;
};

// On-screen box of a project's main image, used to settle overlays onto it.
const mainImageRect = (section: HTMLElement | null): DOMRect | null => {
  const img = section?.querySelector('[data-stack-index="0"]');
  if (!img) return null;
  return img.getBoundingClientRect();
};

// Whichever candidate the project already downloaded — neighbours stay mounted
// thanks to `isNear`, so reusing their resolved URL makes the overlay a cache
// hit instead of a second request for the same picture at another width.
const loadedMainSrc = (section: HTMLElement | null, project: ViewerProject) => {
  const el = section?.querySelector('[data-stack-index="0"]');
  return el instanceof HTMLImageElement
    ? el.currentSrc || el.src
    : mainImageSrc(project);
};

export const ProjectsViewer = ({ projects, initialSlug }: ProjectsViewerProps) => {
  const initialIndex = Math.max(
    0,
    projects.findIndex((project) => project.slug === initialSlug)
  );

  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const activeIndexRef = useRef(initialIndex);
  activeIndexRef.current = activeIndex;

  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const lockRef = useRef(false);
  const accumRef = useRef(0);
  // Re-evaluates whether the active project sits at an edge (and (de)attaches the
  // wheel interceptor accordingly). Set up inside the wheel effect below.
  const recheckEdgeRef = useRef<() => void>(() => {});

  const { notifyProjectReady, startBackTransition, pendingSlug } =
    useProjectTransition();

  const goHome = useCallback(() => {
    if (lockRef.current) return;
    const index = activeIndexRef.current;
    const project = projects[index];
    const section = sectionRefs.current[index];
    const rect = mainImageRect(section);
    const imgSrc = loadedMainSrc(section, project);

    startBackTransition({
      imgSrc,
      hiSrc: imgSrc,
      rect: rect ?? new DOMRect(),
      slug: project?.slug ?? "",
    });
  }, [projects, startBackTransition]);

  const handleBack = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      goHome();
    },
    [goHome]
  );

  // Buttons animate in only once we're actually looking at the page: either on a
  // direct load/refresh (no pending transition) or once the entry transition
  // from the home page has finished and cleared its pending slug.
  const [buttonsVisible, setButtonsVisible] = useState(false);
  useEffect(() => {
    if (!pendingSlug) setButtonsVisible(true);
  }, [pendingSlug]);

  const [localOverlay, setLocalOverlay] = useState<{
    src: string;
    target: number;
  } | null>(null);
  const localImgRef = useRef<HTMLImageElement>(null);

  const isTransitioning = !!pendingSlug || !!localOverlay;

  useLayoutEffect(() => {
    lockRef.current = isTransitioning;

    for (const section of sectionRefs.current) {
      if (!section) continue;
      if (isTransitioning) {
        section.style.overflowY = "hidden";
        section.scrollTop = 0;
      } else {
        section.style.overflowY = "";
      }
    }
  }, [isTransitioning]);

  useEffect(() => {
    if (!isTransitioning) return;

    const block = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener("wheel", block, { passive: false });
    window.addEventListener("touchmove", block, { passive: false });
    return () => {
      window.removeEventListener("wheel", block);
      window.removeEventListener("touchmove", block);
    };
  }, [isTransitioning]);

  const goTo = useCallback(
    (rawTarget: number) => {
      if (lockRef.current) return;
      const count = projects.length;
      if (count === 0) return;
      // Wrap around so the list loops (last -> first and first -> last).
      const target = ((rawTarget % count) + count) % count;
      if (target === activeIndexRef.current) return;
      lockRef.current = true;
      accumRef.current = 0;
      setLocalOverlay({
        src: loadedMainSrc(sectionRefs.current[target], projects[target]),
        target,
      });
    },
    [projects]
  );

  // Keyboard: Escape closes the case study, arrows move prev/next.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lockRef.current) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        goHome();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(activeIndexRef.current + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(activeIndexRef.current - 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goHome, goTo]);

  // Inter-project transition: next image covers fullscreen, active project is
  // swapped underneath, then the image clips open to reveal it.
  useLayoutEffect(() => {
    if (!localOverlay || !localImgRef.current) return;

    const el = localImgRef.current;
    const { target } = localOverlay;

    // Reset the buttons so they replay the fade/scale-in once the new project
    // is revealed, just like the entry transition.
    setButtonsVisible(false);

    gsap.set(el, {
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      opacity: 0,
      scale: 1.03,
      borderRadius: 0,
    });

    const finish = () => {
      setLocalOverlay(null);
      setButtonsVisible(true);
    };

    const tl = gsap.timeline();
    tl.to(el, { opacity: 1, scale: 1, duration: 0.35, ease: "power2.out" })
      .add(() => {
        setActiveIndex(target);
        const section = sectionRefs.current[target];
        if (section) {
          section.scrollTop = 0;
          dispatchOverscroll(section, 0);
        }
      })
      .add(() => {
        // Settle the fullscreen overlay onto the new project's real image box
        // so the handoff to the live image has no jump.
        const rect = mainImageRect(sectionRefs.current[target]);
        if (!rect) {
          finish();
          return;
        }
        gsap.to(el, {
          top: Math.round(rect.top),
          left: Math.round(rect.left),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
          borderRadius: 12,
          duration: 0.7,
          ease: "power3.inOut",
          onComplete: finish,
        });
      }, "+=0.05");

    return () => {
      tl.kill();
    };
  }, [localOverlay]);

  // Wheel handling. The overscroll-to-switch behaviour only needs to intercept
  // the wheel *at the top/bottom edge*. So we keep normal, mid-content scrolling
  // fully native (compositor-driven, no main-thread blocking) and only attach a
  // non-passive wheel listener while the active project sits at an edge. A
  // passive, capturing scroll listener toggles it. This kills the scroll jank
  // caused by a permanent non-passive wheel listener on window.
  useEffect(() => {
    const getActive = () => sectionRefs.current[activeIndexRef.current];
    let attached = false;

    const edgeState = (el: HTMLElement) => ({
      atTop: el.scrollTop <= 0,
      atBottom: el.scrollTop + el.clientHeight >= el.scrollHeight - 1,
    });

    const onEdgeWheel = (e: WheelEvent) => {
      if (lockRef.current) {
        e.preventDefault();
        return;
      }
      const el = getActive();
      if (!el) return;
      const { atTop, atBottom } = edgeState(el);

      if (e.deltaY > 0 && atBottom) {
        e.preventDefault();
        accumRef.current += e.deltaY;
        // Drive the indicator's letter reveal with the same accumulation that
        // triggers the switch, so it completes exactly when we change project.
        dispatchOverscroll(el, Math.min(accumRef.current, WHEEL_THRESHOLD));
        if (accumRef.current > WHEEL_THRESHOLD) goTo(activeIndexRef.current + 1);
      } else if (e.deltaY < 0 && atTop) {
        e.preventDefault();
        accumRef.current += -e.deltaY;
        if (accumRef.current > WHEEL_THRESHOLD) goTo(activeIndexRef.current - 1);
      } else {
        // Scrolling back into the content: hand control to native scrolling.
        if (accumRef.current !== 0) dispatchOverscroll(el, 0);
        accumRef.current = 0;
        detach();
      }
    };

    // --- Touch (mobile) ------------------------------------------------------
    // Touch scrolling emits no wheel events, so the switch-on-overscroll logic
    // above never fires on mobile. We mirror it here: a permanent *passive*
    // touch tracker accumulates finger travel past an edge (perf-safe, never
    // blocks scrolling), while a non-passive edge touchmove — attached only when
    // parked at an edge — suppresses the native rubber-band so the drag feels
    // like it's driving the transition instead of bouncing back.
    let touchPrevY = 0;
    let touchTracking = false;
    // Set by the passive tracker; read by the non-passive edge handler to decide
    // whether to preventDefault. The passive listener is registered first, so it
    // updates this before the edge handler runs for the same event.
    let suppressTouch = false;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchPrevY = e.touches[0].clientY;
      touchTracking = true;
      suppressTouch = false;
    };

    const onTouchTrack = (e: TouchEvent) => {
      if (!touchTracking || lockRef.current) return;
      const el = getActive();
      if (!el || e.touches.length !== 1) return;
      const y = e.touches[0].clientY;
      const deltaY = touchPrevY - y; // >0 => dragging up (scrolling down)
      touchPrevY = y;
      const { atTop, atBottom } = edgeState(el);

      if (deltaY > 0 && atBottom) {
        suppressTouch = true;
        accumRef.current += deltaY;
        dispatchOverscroll(
          el,
          Math.min(accumRef.current / TOUCH_THRESHOLD, 1) * WHEEL_THRESHOLD
        );
        if (accumRef.current > TOUCH_THRESHOLD) goTo(activeIndexRef.current + 1);
      } else if (deltaY < 0 && atTop) {
        suppressTouch = true;
        accumRef.current += -deltaY;
        if (accumRef.current > TOUCH_THRESHOLD) goTo(activeIndexRef.current - 1);
      } else {
        suppressTouch = false;
        if (accumRef.current !== 0) dispatchOverscroll(el, 0);
        accumRef.current = 0;
      }
    };

    const onTouchEnd = () => {
      touchTracking = false;
      suppressTouch = false;
      // Released without switching: relax the indicator back to rest.
      if (accumRef.current !== 0 && !lockRef.current) {
        const el = getActive();
        if (el) dispatchOverscroll(el, 0);
        accumRef.current = 0;
      }
    };

    const onEdgeTouch = (e: TouchEvent) => {
      if (lockRef.current || suppressTouch) e.preventDefault();
    };

    const attach = () => {
      if (attached) return;
      attached = true;
      window.addEventListener("wheel", onEdgeWheel, { passive: false });
      window.addEventListener("touchmove", onEdgeTouch, { passive: false });
    };

    const detach = () => {
      if (!attached) return;
      attached = false;
      window.removeEventListener("wheel", onEdgeWheel);
      window.removeEventListener("touchmove", onEdgeTouch);
    };

    // Attach the interceptor only when parked at an edge; otherwise stay native.
    const recheck = () => {
      const el = getActive();
      if (!el) return;
      const { atTop, atBottom } = edgeState(el);
      if (atTop || atBottom) {
        attach();
      } else {
        detach();
        if (accumRef.current !== 0) {
          dispatchOverscroll(el, 0);
          accumRef.current = 0;
        }
      }
    };
    recheckEdgeRef.current = recheck;

    // Capturing so we catch scroll from the (non-bubbling) inner .project scroller.
    window.addEventListener("scroll", recheck, { passive: true, capture: true });
    // Passive touch tracker is always on (never blocks scrolling) and keeps the
    // finger position / overscroll accumulation in sync regardless of edge state.
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchTrack, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    recheck();

    return () => {
      detach();
      window.removeEventListener("scroll", recheck, true);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchTrack);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      recheckEdgeRef.current = () => {};
    };
  }, [goTo]);

  // After a project switch we land at the top edge (no scroll event fires for a
  // fresh scroller), so re-evaluate the edge state to re-arm the interceptor.
  useEffect(() => {
    recheckEdgeRef.current();
  }, [activeIndex]);

  // Reflect the active project in the URL without a real navigation.
  useEffect(() => {
    const project = projects[activeIndex];
    if (!project) return;
    const url = `/projects/${project.slug}`;
    if (window.location.pathname !== url) {
      window.history.replaceState(null, "", url);
    }
  }, [activeIndex, projects]);

  const activeLiveUrl = projects[activeIndex]?.content?.liveUrl;
  const ctaHref = activeLiveUrl?.url || activeLiveUrl?.cached_url;

  return (
    <main className={styles.viewer}>
      {projects.map((project, index) => (
        <CaseStudy
          key={project.slug}
          blok={project.content}
          slug={project.slug}
          index={index}
          isActive={index === activeIndex}
          isNear={isNear(index, activeIndex, projects.length)}
          onMainImageLoad={(rect) => notifyProjectReady(project.slug, rect)}
          ref={(el) => {
            sectionRefs.current[index] = el;
          }}
        />
      ))}

      {localOverlay && (
        <div className={styles.localLayer} aria-hidden>
          <img
            ref={localImgRef}
            src={localOverlay.src || undefined}
            alt=""
            className={styles.localImage}
          />
        </div>
      )}

      <HomeButton visible={buttonsVisible} onBack={handleBack} />

      <ProjectCTA
        href={ctaHref}
        target={activeLiveUrl?.target}
        visible={buttonsVisible}
      />
    </main>
  );
};
