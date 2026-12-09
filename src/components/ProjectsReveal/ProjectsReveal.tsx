"use client";
import { storyblokEditable } from "@storyblok/react";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./ProjectsReveal.module.scss";
import type { ProjectLinkType } from "../ProjectLink/ProjectLink";
import { buildSrc, heroSource, MOBILE_MEDIA } from "../CaseStudy/ImageStack";
import { useProjectTransition } from "@/providers/TransitionProvider";
import { listProjects, type ProjectCategory } from "./projects";

gsap.registerPlugin(ScrollTrigger);

/** Size of the closed card, in px (desktop and mobile alike). */
const CARD_WIDTH = 150;
const CARD_HEIGHT = 250;
const CARD_RADIUS = 32;

/**
 * Timeline units. The wrapper's scroll length is derived from them so each
 * phase keeps the same feel whatever the number of projects.
 */
const OPEN = 1; // card grows to full screen
const FADE = 0.35; // layout fades in
const STEP = 0.6; // scroll spent on each project after the first
const HOLD = 0.3; // last project stays before the page moves on
const VH_PER_UNIT = 110;

const pad = (n: number) => String(n).padStart(2, "0");

const linkInfo = (item: ProjectLinkType) => {
  const rawUrl = item.link?.url || item.link?.cached_url || "";
  const isExternal =
    /^(https?:)?\/\//.test(rawUrl) || item.link?.target === "_blank";
  const path = rawUrl.replace(/^\/+/, "").replace(/\/$/, "");
  const href = isExternal ? rawUrl : `/${path}`;
  const slug =
    !isExternal && path.startsWith("projects/")
      ? path.slice("projects/".length)
      : undefined;
  return { rawUrl, isExternal, href, slug };
};

export interface ProjectsRevealProps {
  blok: {
    slides?: ProjectCategory[];
    [key: string]: any;
  };
  isLoading?: boolean;
}

/**
 * Projects space of the home page.
 *
 * 1. Once the word-by-word text is written, a small black card slides up over
 *    it and grows until it fills the viewport (a full-screen layer whose
 *    clip-path the scroll opens, so nothing re-lays out while scrolling).
 * 2. The layout fades in: project info top left, "(WORK) SELECTED /n." in the
 *    middle over a large Dirtyline number, thumbnails on the right edge and
 *    the focused project's big image bottom right.
 * 3. Scrolling on moves the focus from one project to the next; each new big
 *    image is revealed with a clip-path from bottom to top.
 */
export const ProjectsReveal = ({ blok, isLoading }: ProjectsRevealProps) => {
  const router = useRouter();
  const { startProjectTransition, backTransition } = useProjectTransition();

  const wrapperRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previewRefs = useRef<(HTMLImageElement | null)[]>([]);
  const stepScrollRef = useRef<number[]>([]);
  const shownRef = useRef(0);
  const instantRef = useRef(!!backTransition);

  const projects = listProjects(blok.slides);
  const count = projects.length;
  const [active, setActive] = useState(0);

  const introEnd = OPEN + FADE;
  const total = introEnd + Math.max(0, count - 1) * STEP + HOLD;
  const wrapperHeight = `${100 + total * VH_PER_UNIT}vh`;

  // Scroll: open the card, fade the layout in, then step through projects.
  useEffect(() => {
    if (isLoading) return;
    const wrapper = wrapperRef.current;
    const card = cardRef.current;
    const content = contentRef.current;
    if (!wrapper || !card || !content) return;

    const closedClip = () => {
      const x = Math.max(0, (window.innerWidth - CARD_WIDTH) / 2);
      const y = Math.max(0, (window.innerHeight - CARD_HEIGHT) / 2);
      return `inset(${y}px ${x}px ${y}px ${x}px round ${CARD_RADIUS}px)`;
    };

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: wrapper,
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
          invalidateOnRefresh: true,
          onRefresh: (self) => {
            // Scroll position at which each project is in focus: used by the
            // thumbnails and by the back transition from a case study.
            const range = self.end - self.start;
            stepScrollRef.current = projects.map(
              (_, i) => self.start + ((introEnd + i * STEP) / total) * range
            );
            const bySlug: Record<string, number> = {};
            projects.forEach(({ item }, i) => {
              const { slug } = linkInfo(item);
              if (slug) bySlug[slug] = Math.round(stepScrollRef.current[i]) + 1;
            });
            wrapper.dataset.steps = JSON.stringify(bySlug);
          },
        },
        onUpdate: () => {
          const t = tl.time() - introEnd;
          const index =
            t <= 0 ? 0 : Math.min(count - 1, Math.round(t / STEP));
          setActive(index);
        },
      });

      tl.fromTo(
        card,
        { clipPath: closedClip },
        {
          clipPath: "inset(0px 0px 0px 0px round 0px)",
          duration: OPEN,
          ease: "power2.inOut",
        }
      )
        .fromTo(
          content,
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: FADE, ease: "power2.out" }
        )
        .to({}, { duration: Math.max(0, count - 1) * STEP + HOLD });
    }, wrapper);

    return () => ctx.revert();
    // `projects` is derived from the blok; its length is what matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, count, introEnd, total]);

  // Coming back from a case study, the page jumps straight to the project:
  // show its image at once instead of replaying every reveal on the way.
  useEffect(() => {
    if (!backTransition) return;
    instantRef.current = true;
    const id = window.setTimeout(() => {
      instantRef.current = false;
    }, 1500);
    return () => window.clearTimeout(id);
  }, [backTransition]);

  // Big image of the focused project: revealed from bottom to top, above the
  // previous one, which stays visible underneath until it is covered.
  useEffect(() => {
    const prev = shownRef.current;
    const next = previewRefs.current[active];
    shownRef.current = active;
    if (!next) return;

    previewRefs.current.forEach((img, i) => {
      if (!img || i === active || i === prev) return;
      gsap.set(img, { clipPath: "inset(100% 0% 0% 0%)", zIndex: 0 });
    });

    if (instantRef.current || prev === active) {
      gsap.set(next, { clipPath: "inset(0% 0% 0% 0%)", zIndex: 2 });
      return;
    }

    const prevImg = previewRefs.current[prev];
    if (prevImg) gsap.set(prevImg, { zIndex: 1 });
    gsap.killTweensOf(next);
    gsap.fromTo(
      next,
      { clipPath: "inset(100% 0% 0% 0%)", zIndex: 2 },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 0.9,
        ease: "power3.inOut",
        onComplete: () => {
          if (prevImg && shownRef.current !== prev) {
            gsap.set(prevImg, { clipPath: "inset(100% 0% 0% 0%)", zIndex: 0 });
          }
        },
      }
    );
  }, [active]);

  const goTo = (index: number) => {
    const y = stepScrollRef.current[index];
    if (y === undefined) return;
    window.scrollTo({ top: y + 1, behavior: "smooth" });
  };

  const open = (index: number, event?: React.MouseEvent) => {
    const { item } = projects[index];
    const { rawUrl, isExternal, href, slug } = linkInfo(item);
    if (!rawUrl || isExternal) return;
    event?.preventDefault();

    const img = previewRefs.current[index];
    const filename = item.media?.filename;
    if (slug && img && filename) {
      const hero = heroSource(filename, window.matchMedia(MOBILE_MEDIA).matches);
      const hiSrc = buildSrc(filename, 1600);
      startProjectTransition({
        imgSrc: img.currentSrc || img.src || hiSrc,
        hiSrc,
        hiSrcSet: hero.srcSet,
        hiSizes: hero.sizes,
        rect: img.getBoundingClientRect(),
        slug,
      });
      return;
    }
    router.push(href);
  };

  if (isLoading) return null;

  const current = projects[active];
  const currentLink = current ? linkInfo(current.item) : null;
  const brand: string | undefined =
    current?.item.brand || current?.item.client || undefined;

  return (
    <div
      {...storyblokEditable(blok)}
      ref={wrapperRef}
      className={`js-projects-reveal ${styles.wrapper}`}
      style={{ height: wrapperHeight }}
      id="projects"
    >
      <div className={styles.stage}>
        <div ref={cardRef} className={styles.card}>
          <div ref={contentRef} className={styles.content}>
            <span className={styles.bigNumber} aria-hidden="true">
              {count}
            </span>

            <h2 className={styles.heading}>
              <span className={styles.work}>(Work)</span>
              <span className={styles.selected}>Selected /{count}.</span>
            </h2>

            {current && currentLink && (
              <div className={styles.info} key={active}>
                <span className={styles.index}>[{pad(active + 1)}]</span>
                <a
                  href={currentLink.href || undefined}
                  target={currentLink.isExternal ? "_blank" : undefined}
                  rel={currentLink.isExternal ? "noreferrer" : undefined}
                  className={styles.projectTitle}
                  onClick={(e) => open(active, e)}
                >
                  {current.item.label}
                </a>
                {current.category && (
                  <span className={styles.category}>{current.category}</span>
                )}
              </div>
            )}

            {brand && (
              <span className={styles.brand} key={`brand-${active}`}>
                {brand}
              </span>
            )}

            <ul className={styles.thumbs}>
              {projects.map(({ item }, i) => (
                <li key={item._uid || i}>
                  <button
                    type="button"
                    className={`${styles.thumb} ${
                      i === active ? styles.thumbActive : ""
                    }`}
                    onClick={() => goTo(i)}
                    aria-label={`${pad(i + 1)} ${item.label}`}
                    aria-current={i === active ? "true" : undefined}
                  >
                    {item.media?.filename && (
                      <img
                        src={buildSrc(item.media.filename, 300)}
                        srcSet={[200, 300, 450]
                          .map((w) => `${buildSrc(item.media.filename, w)} ${w}w`)
                          .join(", ")}
                        sizes="(min-width: 780px) 11vw, 22vw"
                        alt=""
                        loading="lazy"
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>

            <button
              type="button"
              className={styles.preview}
              onClick={() => open(active)}
              aria-label={current ? `Voir ${current.item.label}` : undefined}
            >
              <span className={styles.previewInner}>
                {projects.map(({ item }, i) => {
                  const { slug } = linkInfo(item);
                  return item.media?.filename ? (
                    <img
                      key={item._uid || i}
                      ref={(el) => {
                        previewRefs.current[i] = el;
                      }}
                      data-project-slug={slug}
                      className={styles.previewImage}
                      src={buildSrc(item.media.filename, 900)}
                      srcSet={[600, 900, 1300]
                        .map((w) => `${buildSrc(item.media.filename, w)} ${w}w`)
                        .join(", ")}
                      sizes="(min-width: 780px) 25vw, 50vw"
                      alt={item.media.alt || ""}
                      loading="lazy"
                      style={{
                        clipPath:
                          i === 0 ? "inset(0% 0% 0% 0%)" : "inset(100% 0% 0% 0%)",
                      }}
                    />
                  ) : null;
                })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/** Scroll position at which a project is in focus, read by the back transition. */
export const projectScrollY = (wrapper: HTMLElement, slug: string) => {
  const raw = wrapper.dataset.steps;
  if (!raw) return null;
  const steps = JSON.parse(raw) as Record<string, number>;
  return steps[slug] ?? null;
};
