"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { CaseStudy, type CaseStudyType } from "../CaseStudy/CaseStudy";
import { ProjectCTA } from "../ProjectCTA/ProjectCTA";
import { HomeButton } from "../HomeButton/HomeButton";
import { useProjectTransition } from "@/providers/TransitionProvider";
import { WHEEL_THRESHOLD, OVERSCROLL_EVENT } from "./constants";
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
  const filename = project.content?.medias?.[0]?.filename;
  return filename ? `${filename}/m/1600x0` : "";
};

// On-screen box of a project's main image, used to settle overlays onto it.
// Flatten the soft-body skew first so we measure the real (untransformed) box.
const mainImageRect = (section: HTMLElement | null): DOMRect | null => {
  const img = section?.querySelector('[data-stack-index="0"]');
  if (!img) return null;
  if (img.parentElement) gsap.set(img.parentElement, { skewY: 0, rotation: 0 });
  return img.getBoundingClientRect();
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

  const { notifyProjectReady, pendingSlug } = useProjectTransition();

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
      setLocalOverlay({ src: mainImageSrc(projects[target]), target });
    },
    [projects]
  );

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
      lockRef.current = false;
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

  // Wheel: scroll within the active project; overscroll at edges changes project.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (lockRef.current) {
        e.preventDefault();
        return;
      }
      const el = sectionRefs.current[activeIndexRef.current];
      if (!el) return;

      const atTop = el.scrollTop <= 0;
      const atBottom =
        el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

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
        if (accumRef.current !== 0) dispatchOverscroll(el, 0);
        accumRef.current = 0;
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [goTo]);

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
          isLast={index === projects.length - 1}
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
            src={localOverlay.src}
            alt=""
            className={styles.localImage}
          />
        </div>
      )}

      <HomeButton visible={buttonsVisible} />

      <ProjectCTA
        href={ctaHref}
        target={activeLiveUrl?.target}
        visible={buttonsVisible}
      />
    </main>
  );
};
