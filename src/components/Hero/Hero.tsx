"use client";
import { storyblokEditable } from "@storyblok/react";
import styles from './Hero.module.scss'
import { MaskedCascadingLetters } from "../MaskedCascadingLetters/MaskedCascadingLetters";
import { FadingReveal } from "../FadingReveal/FadingReveal";
import { CursorImagesTrail, type CursorImagesTraiMediaType } from "../CursorImagesTrail/CursorImagesTrail";
import { useEffect, useRef, useState } from "react";
import { Circle } from "../svgs/Circle/circle";

interface HeroProps {
  blok: {
    name?: string;
    highlightedTitle?: string;
    highlightedSubtitle?: string;
    overview?: string;
    cursorAnim: CursorImagesTraiMediaType[];
    jobTitle?: string;
    jobSituation?: string;
    jobDescription?: string;
    locationName?: string;
    timezone?: string;
  };
  isLoading?: boolean;
  skipIntro?: boolean;
}

export const Hero = ({ blok, isLoading = false, skipIntro = false }: HeroProps) => {
  const [loadingPulse, setLoadingPulse] = useState<number>(0);

  useEffect(() => {
    if (isLoading) {
      const intervalId = setInterval(() => {
        setLoadingPulse((prevPulse) => (prevPulse + 1) % 3);
      }, 400);

      return () => clearInterval(intervalId);
    }
  }, [isLoading]);

  const [time, setTime] = useState<string>('');

  useEffect(() => {
    const timeZone = blok.timezone || 'Europe/Paris';
    const formatter = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    });

    const update = () => setTime(formatter.format(new Date()));
    update();
    const intervalId = setInterval(update, 1000);

    return () => clearInterval(intervalId);
  }, [blok.timezone]);

  const ref = useRef<HTMLElement>(null);

  return (
    <header
      {...storyblokEditable(blok)}
      className={`grid-container ${styles.hero}`}
      ref={ref}
    >
      <div
        className={styles.heroTitles}
        style={{zIndex: isLoading ? 1500 : 1}}
      >
        <MaskedCascadingLetters play={!isLoading} instant={skipIntro}>
          <h1 className={styles.title}>
            {blok.highlightedTitle || ''}
          </h1>
        </MaskedCascadingLetters>

        <div className={styles.bottom}>
          <div className={styles.circleContainer}>
            <Circle
              height={24}
              width={24}
              isFill={loadingPulse === 0}
              play={!isLoading}
              instant={skipIntro}
            />
            <Circle
              height={24}
              width={24}
              isFill={loadingPulse === 1}
              play={!isLoading}
              instant={skipIntro}
            />
            <Circle
              height={24}
              width={24}
              isFill={loadingPulse === 2}
              play={!isLoading}
              instant={skipIntro}
            />
          </div>
          <FadingReveal play={!isLoading} delay={0.8} duration={2.1} instant={skipIntro}>
            <h3 className={styles.subtitle}>
              {blok.highlightedSubtitle || ''}
            </h3>
          </FadingReveal>
        </div>
      </div>
      <FadingReveal play={!isLoading} delay={0.9} duration={1} instant={skipIntro}>
        <p className={styles.heroOverview}>
          {blok.overview || ''}
        </p>
      </FadingReveal>

      <div className={styles.heroInfoPositions}>
        <FadingReveal play={!isLoading} delay={1} duration={1} instant={skipIntro}>
          <div className={styles.heroInfo}>
            <p className={styles.heroInfoTitle}>{blok.jobTitle || ''}</p>
            <p>{blok.jobSituation || ''}</p>
            <p>{blok.jobDescription || ''}</p>
          </div>
        </FadingReveal>
      </div>

      <div className={styles.heroInfoLocations}>
        <FadingReveal play={!isLoading} delay={1.1} duration={1} instant={skipIntro}>
          <div className={styles.heroInfo}>
            <p className={styles.heroInfoTitle}>{blok.locationName || ''}</p>
            <p suppressHydrationWarning>{time}</p>
          </div>
        </FadingReveal>
      </div>

      <CursorImagesTrail
        blok={blok.cursorAnim}
        cursorArea={ref ?? null}
      />
    </header>
  );
};
