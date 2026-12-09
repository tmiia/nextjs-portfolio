"use client";
import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import SplitType from "split-type";
import styles from "./ProjectsReveal.module.scss";

interface ProjectTitleProps {
  label: string;
  href?: string;
  external?: boolean;
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Project title that appears line by line: the text is split into its
 * rendered lines, each line slides up out of its own mask, with a light
 * stagger. Mounted once per project (keyed by the parent), so every change
 * of focus plays the entrance.
 */
export const ProjectTitle = ({ label, href, external, onClick }: ProjectTitleProps) => {
  const ref = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    let split: SplitType | null = null;
    let tween: gsap.core.Tween | null = null;

    const build = (animate: boolean) => {
      tween?.kill();
      split?.revert();
      split = new SplitType(el, { types: "lines", tagName: "span" });
      const lines = split.lines ?? [];
      // Each line gets its own mask so it rises from just under itself.
      lines.forEach((line) => {
        const mask = document.createElement("span");
        mask.className = styles.titleMask;
        line.parentNode?.insertBefore(mask, line);
        mask.appendChild(line);
      });
      if (!animate) return;
      tween = gsap.fromTo(
        lines,
        { yPercent: 110 },
        {
          yPercent: 0,
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.08,
        }
      );
    };

    build(true);

    // Lines depend on the width: split again (without replaying) on resize.
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => build(false));
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(frame);
      tween?.kill();
      split?.revert();
    };
  }, [label]);

  return (
    <a
      ref={ref}
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className={styles.projectTitle}
      onClick={onClick}
    >
      {label}
    </a>
  );
};
