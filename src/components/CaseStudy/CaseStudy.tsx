"use client";
import { storyblokEditable } from "@storyblok/react";
import { richTextResolver, type StoryblokRichTextNode } from "@storyblok/richtext";
import { forwardRef, useRef } from "react";
import styles from "./CaseStudy.module.scss";
import { ImageStack, type CaseStudyMedia } from "./ImageStack";
import { NextProjectIndicator } from "../NextProjectIndicator/NextProjectIndicator";

type RoleItem = string | { label?: string; value?: string; name?: string; _uid?: string };

export type CaseStudyType = {
  component: string;
  title?: string;
  description?: StoryblokRichTextNode;
  roles?: RoleItem[];
  medias?: CaseStudyMedia[];
  liveUrl?: {
    url?: string;
    cached_url?: string;
    target?: string;
    [key: string]: any;
  };
  _uid?: string;
  [key: string]: any;
};

interface CaseStudyProps {
  blok: CaseStudyType;
  slug: string;
  index: number;
  isActive?: boolean;
  isLast?: boolean;
  onMainImageLoad?: (rect: DOMRect) => void;
}

const getRoleLabel = (role: RoleItem): string => {
  if (typeof role === "string") return role;
  return role.label || role.value || role.name || "";
};

export const CaseStudy = forwardRef<HTMLElement, CaseStudyProps>(
  ({ blok, slug, index, isActive, isLast, onMainImageLoad }, ref) => {
    const scrollRef = useRef<HTMLElement | null>(null);

    const setRefs = (el: HTMLElement | null) => {
      scrollRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    };

    const roles = (blok.roles || [])
      .map(getRoleLabel)
      .filter((label) => label.trim().length > 0);

    const description = blok.description
      ? (richTextResolver().render(blok.description) as string)
      : "";

    return (
      <section
        {...storyblokEditable(blok)}
        className={`js-project ${styles.project} ${isActive ? styles.active : ""}`}
        data-slug={slug}
        data-index={index}
        ref={setRefs}
      >
        <div className={styles.card}>
          <ImageStack
            medias={blok.medias || []}
            title={blok.title || ""}
            scrollRef={scrollRef}
            isActive={isActive}
            onMainLoad={onMainImageLoad}
          />

          <div className={styles.content}>
            <h2 className={styles.title}>{blok.title}</h2>

            {description && (
              <div
                className={styles.description}
                dangerouslySetInnerHTML={{ __html: description }}
              />
            )}

            {roles.length > 0 && (
              <div className={styles.roles}>
                <p className={styles.rolesLabel}>Ce que j&apos;ai fais :</p>
                <ul className={styles.rolesList}>
                  {roles.map((role, i) => (
                    <li key={i}>{role}</li>
                  ))}
                </ul>
              </div>
            )}

            <NextProjectIndicator isLast={isLast} scrollRef={scrollRef} />
          </div>
        </div>
      </section>
    );
  }
);

CaseStudy.displayName = "CaseStudy";
