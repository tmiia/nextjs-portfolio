"use client";
import { StoryblokComponent } from "@storyblok/react";
import { storyblokEditable } from "@storyblok/react";
import Background from "../Background/Background";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

interface PageProps {
  blok: {
    body?: any[];
    [key: string]: any;
  };
}

const INTRO_PLAYED_KEY = "home-intro-played";

export const Page = ({ blok }: PageProps) => {
  const [loading, setLoading] = useState(true);
  // When the intro has already played this session (e.g. coming back from a
  // case study), children should render their final state without replaying
  // their entrance animations.
  const [skipIntro, setSkipIntro] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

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

  // The intro loader should only play once per session (first real visit or
  // refresh), not every time the home page remounts — e.g. when coming back
  // from a case study. We flag it in sessionStorage and skip it on return.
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

  return (
    <main {...storyblokEditable(blok)}>
      <Background isLoading={loading} />
      {blok.body?.map((nestedBlok) => (
        <StoryblokComponent blok={nestedBlok} key={nestedBlok._uid} isLoading={loading} skipIntro={skipIntro} />
      ))}
    </main>
  );
};
