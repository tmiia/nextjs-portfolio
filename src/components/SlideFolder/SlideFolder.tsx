"use client";
import { storyblokEditable } from "@storyblok/react";
import styles from './SlideFolder.module.scss'
import { Slide, type SlideType } from "../Slide/Slide";

export interface SlideFolderProps {
  blok: {
    slides: SlideType[];
    [key: string]: any;
  },
  isLoading?: boolean;
}

export const SlideFolder = ({ blok, isLoading }: SlideFolderProps) => {
  if (isLoading) {
    return null
  }

  return (
    <section
      {...storyblokEditable(blok)}
      className={`grid-container ${styles.section}`}
    >
      {blok.slides.map((slide: SlideType, index: number) => (
        <Slide blok={slide} key={index} index={index} />
      ))}
    </section>
  );
};
