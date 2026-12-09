"use client";
import { storyblokEditable } from "@storyblok/react";
import { useEffect, useRef, useState } from "react";
import type React from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./ProjectsReveal.module.scss";
import type { ProjectLinkType } from "../ProjectLink/ProjectLink";
import { buildSrc, heroSource, MOBILE_MEDIA } from "../CaseStudy/ImageStack";
import { useProjectTransition } from "@/providers/TransitionProvider";
import { listProjects, type ProjectCategory } from "./projects";
import { ProjectTitle } from "./ProjectTitle";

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

/** Duration of one roll of the numbers, and of each step of a longer jump. */
const DIGIT_MS = 900;
const DIGIT_FAST_MS = 420;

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
 * 3. The project column on the right holds every project within the viewport
 *    height; it enters with a bottom-to-top clip-path. Scrolling on moves the
 *    focus down the column, and the focused item grows into the big framed
 *    image.
 */
export const ProjectsReveal = ({ blok, isLoading }: ProjectsRevealProps) => {
  const router = useRouter();
  const { startProjectTransition } = useProjectTransition();

  const wrapperRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const imageRefs = useRef<(HTMLImageElement | null)[]>([]);
  const stepScrollRef = useRef<number[]>([]);

  const projects = listProjects(blok.slides);
  const count = projects.length;
  const [active, setActive] = useState(0);
  // Displayed number: it walks one step at a time towards the focused
  // project, so a jump from 1 to 4 rolls through 2 and 3. Steps are quicker
  // while several remain.
  const [number, setNumber] = useState<{
    current: number;
    prev: number | null;
    duration: number;
  }>({ current: 0, prev: null, duration: DIGIT_MS });
  const lastStepRef = useRef(0);

  useEffect(() => {
    if (number.current === active) return;
    const busyFor =
      number.prev === null
        ? 0
        : Math.max(0, lastStepRef.current + number.duration - performance.now());
    const id = window.setTimeout(() => {
      setNumber((n) => {
        if (n.current === active) return n;
        const dir = active > n.current ? 1 : -1;
        const remaining = Math.abs(active - n.current);
        lastStepRef.current = performance.now();
        return {
          current: n.current + dir,
          prev: n.current,
          duration: remaining > 1 ? DIGIT_FAST_MS : DIGIT_MS,
        };
      });
    }, busyFor);
    return () => window.clearTimeout(id);
  }, [active, number]);

  // Category cross-fades between the previous and the focused project.
  const [category, setCategory] = useState<{
    current: number;
    prev: number | null;
  }>({ current: 0, prev: null });
  useEffect(() => {
    setCategory((c) =>
      c.current === active ? c : { current: active, prev: c.current }
    );
  }, [active]);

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
      // Each item of the column is revealed from bottom to top, the bottom
      // one first.
      const entrance = gsap.timeline({ paused: true }).fromTo(
        itemRefs.current.filter(Boolean),
        { clipPath: "inset(100% 0% 0% 0%)" },
        {
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 1.1,
          ease: "power3.inOut",
          stagger: { each: 0.12, from: "end" },
        }
      );
      let entranceShown = false;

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
          // Entrance of the project column, on a clock rather than on the
          // scroll so a fast scroll still shows it; reversed when scrolling
          // back above the open card.
          const show = tl.time() >= OPEN * 0.85;
          if (show !== entranceShown) {
            entranceShown = show;
            if (show) entrance.play();
            else entrance.reverse();
          }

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

    const img = imageRefs.current[index];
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
            {/* Follows the focused project. The window is fixed and sized
                to the glyph; on each change the digits roll through it
                (up when scrolling down, down when scrolling back). */}
            <span
              className={styles.bigNumber}
              aria-hidden="true"
              style={
                { "--digit-duration": `${number.duration}ms` } as React.CSSProperties
              }
            >
              {number.prev !== null && (
                <span
                  className={`${styles.digit} ${styles.digitOut} ${
                    number.current < number.prev ? styles.reverse : ""
                  }`}
                  key={`out-${number.prev}-${number.current}`}
                >
                  {number.prev + 1}
                </span>
              )}
              <span
                className={`${styles.digit} ${
                  number.prev !== null ? styles.digitIn : ""
                } ${
                  number.prev !== null && number.current < number.prev
                    ? styles.reverse
                    : ""
                }`}
                key={`in-${number.current}`}
              >
                {number.current + 1}
              </span>
            </span>

            <h2 className={styles.heading}>
              <span className={styles.work}>
                (<span className={styles.workInitial}>W</span>ork)
              </span>
              <span className={styles.selected}>Selected /{count}.</span>
            </h2>

            {current && currentLink && (
              <div className={styles.info}>
                {/* Only the digits roll; the brackets stay put. */}
                <span
                  className={styles.index}
                  style={
                    {
                      "--digit-duration": `${number.duration}ms`,
                    } as React.CSSProperties
                  }
                >
                  [
                  <span className={styles.indexWindow}>
                    <span className={styles.indexSizer} aria-hidden="true">
                      {pad(number.current + 1)}
                    </span>
                    {number.prev !== null && (
                      <span
                        className={`${styles.indexDigit} ${styles.digitOut} ${
                          number.current < number.prev ? styles.reverse : ""
                        }`}
                        key={`iout-${number.prev}-${number.current}`}
                        aria-hidden="true"
                      >
                        {pad(number.prev + 1)}
                      </span>
                    )}
                    <span
                      className={`${styles.indexDigit} ${
                        number.prev !== null ? styles.digitIn : ""
                      } ${
                        number.prev !== null && number.current < number.prev
                          ? styles.reverse
                          : ""
                      }`}
                      key={`iin-${number.current}`}
                    >
                      {pad(number.current + 1)}
                    </span>
                  </span>
                  ]
                </span>

                <ProjectTitle
                  key={`title-${active}`}
                  label={current.item.label}
                  href={currentLink.href || undefined}
                  external={currentLink.isExternal}
                  onClick={(e) => open(active, e)}
                />

                <span className={styles.categoryWrap}>
                  {category.prev !== null &&
                    projects[category.prev]?.category && (
                      <span
                        className={`${styles.category} ${styles.categoryOut}`}
                        key={`cout-${category.prev}-${category.current}`}
                        aria-hidden="true"
                      >
                        {projects[category.prev].category}
                      </span>
                    )}
                  {current.category && (
                    <span
                      className={`${styles.category} ${
                        category.prev !== null ? styles.categoryIn : ""
                      }`}
                      key={`cin-${active}`}
                    >
                      {current.category}
                    </span>
                  )}
                </span>
              </div>
            )}

            {brand && (
              <span className={styles.brand} key={`brand-${active}`}>
                {brand}
              </span>
            )}

            {/* Every project fits in the viewport height; the focused one
                grows into the big framed image. */}
            <ul
              className={styles.column}
              style={{ "--n": count } as React.CSSProperties}
            >
              {projects.map(({ item }, i) => {
                const { slug } = linkInfo(item);
                const isActive = i === active;
                return (
                  <li
                    key={item._uid || i}
                    ref={(el) => {
                      itemRefs.current[i] = el;
                    }}
                    className={`${styles.item} ${isActive ? styles.itemActive : ""}`}
                  >
                    <button
                      type="button"
                      className={styles.itemButton}
                      onClick={() => (isActive ? open(i) : goTo(i))}
                      aria-label={
                        isActive
                          ? `Voir ${item.label}`
                          : `${pad(i + 1)} ${item.label}`
                      }
                      aria-current={isActive ? "true" : undefined}
                    >
                      <span className={styles.itemFrame}>
                        {item.media?.filename && (
                          <img
                            ref={(el) => {
                              imageRefs.current[i] = el;
                            }}
                            data-project-slug={slug}
                            src={buildSrc(item.media.filename, 900)}
                            srcSet={[300, 600, 900, 1300]
                              .map(
                                (w) =>
                                  `${buildSrc(item.media.filename, w)} ${w}w`
                              )
                              .join(", ")}
                            sizes="(min-width: 780px) 35vw, 62vw"
                            alt={item.media.alt || ""}
                            loading="lazy"
                          />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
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
