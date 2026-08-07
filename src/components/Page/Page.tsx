"use client";
import { StoryblokComponent } from "@storyblok/react";
import { storyblokEditable } from "@storyblok/react";
import Background from "../Background/Background";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useProjectTransition } from "@/providers/TransitionProvider";

interface PageProps {
  blok: {
    body?: any[];
    [key: string]: any;
  };
}

const INTRO_PLAYED_KEY = "home-intro-played";

export const Page = ({ blok }: PageProps) => {
  const [loading, setLoading] = useState(true);
  const [skipIntro, setSkipIntro] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);
  const { backTransition, notifyHomeReady } = useProjectTransition();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const lenis = new Lenis({
      lerp: 0.1,
      smoothWheel: true,
      touchMultiplier: 1.5,
    });
    lenisRef.current = lenis;

    lenis.on("scroll", ScrollTrigger.update);

    const update = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(update);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (sessionStorage.getItem(INTRO_PLAYED_KEY)) {
      setSkipIntro(true);
      setLoading(false);
      return;
    }
    const call = gsap.delayedCall(2, () => {
      sessionStorage.setItem(INTRO_PLAYED_KEY, "1");
      setLoading(false);
    });
    return () => {
      call.kill();
    };
  }, []);

  useEffect(() => {
    if (loading) {
      lenisRef.current?.stop();
      return () => {
        lenisRef.current?.start();
      };
    }
  }, [loading]);

  useLayoutEffect(() => {
    if (!backTransition || loading) return;

    if (backTransition.sameProject) {
      window.scrollTo(0, backTransition.scrollY);
      return;
    }

    const row = document.querySelector(
      `[data-project-slug="${backTransition.slug}"]`
    );
    const slide = row?.closest<HTMLElement>(".js-slide") ?? null;
    if (!slide) {
      window.scrollTo(0, backTransition.scrollY);
      return;
    }

    let docTop = 0;
    let el: HTMLElement | null = slide;
    while (el) {
      docTop += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    const stickyTop = parseFloat(slide.style.top) || 0;
    window.scrollTo(0, Math.max(0, docTop - stickyTop));
  }, [backTransition, loading]);

  useEffect(() => {
    if (!backTransition) return;
    lenisRef.current?.stop();
    return () => {
      lenisRef.current?.start();
    };
  }, [backTransition]);

  useEffect(() => {
    if (!backTransition) return;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        const el = document.querySelector(
          `[data-project-slug="${backTransition.slug}"]`
        );
        notifyHomeReady(
          backTransition.slug,
          el ? el.getBoundingClientRect() : null
        );
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [backTransition, notifyHomeReady]);

  return (
    <main {...storyblokEditable(blok)}>
      {/* Deliberately not gated on `loading`: this is the LCP element, so it
          paints immediately while the intro plays over it. */}
      <Background />
      {blok.body?.map((nestedBlok) => (
        <StoryblokComponent blok={nestedBlok} key={nestedBlok._uid} isLoading={loading} skipIntro={skipIntro} />
      ))}
    </main>
  );
};
