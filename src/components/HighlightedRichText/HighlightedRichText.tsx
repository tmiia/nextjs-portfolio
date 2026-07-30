"use client";
import { storyblokEditable } from "@storyblok/react";
import styles from "./HighlightedRichText.module.scss";
import { RichText } from "../RichText/RichText";
import { useRef, useEffect } from "react";
import SplitType from "split-type";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StoryblokRichTextNode } from "@storyblok/richtext";
import { useProjectTransition } from "@/providers/TransitionProvider";

gsap.registerPlugin(ScrollTrigger);

export interface HighlightedRichTextProps {
  blok: {
    richtextField?: StoryblokRichTextNode<string>;
    [key: string]: any;
  };
  isLoading: boolean;
}

export const HighlightedRichText = ({ blok, isLoading }: HighlightedRichTextProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const { backTransition } = useProjectTransition();

  useEffect(() => {
    if (isLoading) return;

    let cancelled = false;
    let rafId = 0;
    let splitInstance: SplitType | null = null;
    let timeline: ReturnType<typeof gsap.timeline> | null = null;

    const teardown = () => {
      timeline?.scrollTrigger?.kill();
      timeline?.kill();
      timeline = null;
      splitInstance?.revert();
      splitInstance = null;
    };

    const build = () => {
      if (
        cancelled ||
        !ref.current ||
        !sectionRef.current ||
        !spacerRef.current
      )
        return;

      teardown();

      const el = ref.current;
      const text = new SplitType(el, {
        types: ["words", "chars"],
      });
      splitInstance = text;

      if (text.chars) {
        text.chars.forEach((char) => {
          if (char.innerText === char.innerText.toUpperCase()) {
            char.classList.add(styles.uppercase);
          }
        });
      }

      const words = text.words ?? [];
      imagesRef.current = Array.from(el.querySelectorAll("img"));
      const images = imagesRef.current;

      const targets = [...words, ...images].sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
      );

      gsap.set(words, { opacity: 0 });
      gsap.set(images, { clipPath: "inset(0 50% 0 50% round 999px)" });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 50%",
          endTrigger: spacerRef.current,
          end: "bottom bottom",
          scrub: 1,
        },
      });
      timeline = tl;

      targets.forEach((node) => {
        if (node instanceof HTMLImageElement) {
          tl.to(node, {
            clipPath: "inset(0 0% 0 0% round 999px)",
            duration: 0.4,
            ease: "power2.out",
          });
        } else {
          tl.to(node, { opacity: 1, duration: 0.6, ease: "power2.out" }, "<0.3");
        }
      });

      ScrollTrigger.refresh();
    };

    const schedule = () => {
      rafId = requestAnimationFrame(() => {
        rafId = requestAnimationFrame(build);
      });
    };

    if (document.fonts && document.fonts.status !== "loaded") {
      document.fonts.ready.then(() => {
        if (!cancelled) schedule();
      });
    } else {
      schedule();
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      teardown();
    };
  }, [isLoading, backTransition]);

  if (isLoading) {
    return null;
  }

  return (
    <>
      <section {...storyblokEditable(blok)} className={`js-highlightedRichtext ${styles.section}`} ref={sectionRef}>
        <div ref={ref}>
          <RichText blok={{ content: { richtextField: blok.text } }} />
        </div>
      </section>
      <div ref={spacerRef} className={styles.revealSpacer} aria-hidden="true" />
    </>
  );
};
