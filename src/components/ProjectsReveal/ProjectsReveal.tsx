"use client";
import { storyblokEditable } from "@storyblok/react";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import styles from "./ProjectsReveal.module.scss";
import { ProjectLink } from "../ProjectLink/ProjectLink";
import { flattenProjects, type ProjectCategory } from "./projects";

gsap.registerPlugin(ScrollTrigger);

/** Size of the closed card, in px (desktop and mobile alike). */
const CARD_WIDTH = 150;
const CARD_HEIGHT = 250;
const CARD_RADIUS = 16;

export interface ProjectsRevealProps {
  blok: {
    slides?: ProjectCategory[];
    [key: string]: any;
  };
  isLoading?: boolean;
}

/**
 * Intro of the projects space: once the word-by-word text is written, a small
 * black card slides up over it, then grows until it fills the viewport and
 * becomes the projects space.
 *
 * The card is a full-viewport layer clipped down to CARD_WIDTH × CARD_HEIGHT;
 * the scroll scrubs the clip-path open. Animating clip-path instead of
 * width/height keeps it on the compositor and avoids re-laying out the list.
 */
export const ProjectsReveal = ({ blok, isLoading }: ProjectsRevealProps) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const projects = flattenProjects(blok.slides);

  useEffect(() => {
    if (isLoading) return;
    const wrapper = wrapperRef.current;
    const card = cardRef.current;
    const outline = outlineRef.current;
    const content = contentRef.current;
    if (!wrapper || !card || !outline || !content) return;

    // `grow` widens the shape by that many px on each side (for the outline).
    const closedClip = (grow = 0) => () => {
      const x = Math.max(0, (window.innerWidth - CARD_WIDTH) / 2 - grow);
      const y = Math.max(0, (window.innerHeight - CARD_HEIGHT) / 2 - grow);
      return `inset(${y}px ${x}px ${y}px ${x}px round ${CARD_RADIUS + grow}px)`;
    };
    const openClip = "inset(0px 0px 0px 0px round 0px)";

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: wrapper,
          start: "top top",
          end: "bottom bottom",
          scrub: 1,
          invalidateOnRefresh: true,
        },
      });

      tl.fromTo(
        card,
        { clipPath: closedClip() },
        { clipPath: openClip, duration: 1, ease: "power2.inOut" }
      )
        .fromTo(
          outline,
          { clipPath: closedClip(1), autoAlpha: 1 },
          { clipPath: openClip, autoAlpha: 0, duration: 1, ease: "power2.inOut" },
          0
        )
        .fromTo(
          content,
          { autoAlpha: 0, y: 40 },
          { autoAlpha: 1, y: 0, duration: 0.35, ease: "power2.out" },
          "-=0.1"
        )
        // Short hold so the list is readable before the page moves on.
        .to({}, { duration: 0.25 });
    }, wrapper);

    return () => ctx.revert();
  }, [isLoading]);

  if (isLoading) return null;

  return (
    <div
      {...storyblokEditable(blok)}
      ref={wrapperRef}
      className={`js-projects-reveal ${styles.wrapper}`}
      id="projects"
    >
      <div className={styles.stage}>
        <div ref={outlineRef} className={styles.outline} aria-hidden="true" />
        <div ref={cardRef} className={styles.card}>
          <div ref={contentRef} className={styles.content}>
            <header className={styles.header}>
              <h2 className={styles.title}>Projets</h2>
              <span className={styles.count}>
                {String(projects.length).padStart(2, "0")}
              </span>
            </header>

            <ul className={styles.list}>
              {projects.map((item, index) => (
                <li key={item._uid || index} className={styles.item}>
                  <span className={styles.index}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <ProjectLink blok={item} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
