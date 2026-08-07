"use client";
import { storyblokEditable } from "@storyblok/react";
import { richTextResolver, type StoryblokRichTextNode } from "@storyblok/richtext";
import { forwardRef, useRef } from "react";
import styles from "./CaseStudy.module.scss";
import { ImageStack, type CaseStudyMedia } from "./ImageStack";
import { NextProjectIndicator } from "../NextProjectIndicator/NextProjectIndicator";

type RoleItem = string | { label?: string; value?: string; name?: string; _uid?: string };

type StoryblokLink = {
  url?: string;
  cached_url?: string;
  target?: string;
  linktype?: string;
  [key: string]: any;
};

type TeamMember = {
  name?: string;
  link?: StoryblokLink;
  _uid?: string;
  [key: string]: any;
};

export type CaseStudyType = {
  component: string;
  title?: string;
  description?: StoryblokRichTextNode;
  roles?: RoleItem[];
  team?: TeamMember[];
  medias?: CaseStudyMedia[];
  videoPoster?: { filename?: string; alt?: string; [key: string]: any };
  videoUrl?: StoryblokLink | string;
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
  isNear?: boolean;
  onMainImageLoad?: (rect: DOMRect) => void;
}

const getRoleLabel = (role: RoleItem): string => {
  const raw =
    typeof role === "string"
      ? role
      : role.name || role.label || role.value || "";
  return raw.replace(/_/g, " ");
};

const getLinkHref = (link?: StoryblokLink): string | undefined => {
  const rawUrl = link?.url || link?.cached_url || "";
  if (!rawUrl) return undefined;
  const isExternal = /^(https?:)?\/\//.test(rawUrl) || link?.target === "_blank";
  return isExternal ? rawUrl : `/${rawUrl.replace(/^\/+/, "")}`;
};

// The video field can be a plain string or a Storyblok link object (type "url").
const getVideoUrl = (value?: StoryblokLink | string): string | undefined => {
  if (!value) return undefined;
  const raw = typeof value === "string" ? value : value.url || value.cached_url || "";
  return raw.trim() || undefined;
};

export const CaseStudy = forwardRef<HTMLElement, CaseStudyProps>(
  ({ blok, slug, index, isActive, isNear, onMainImageLoad }, ref) => {
    const scrollRef = useRef<HTMLElement | null>(null);

    const setRefs = (el: HTMLElement | null) => {
      scrollRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    };

    const roles = (blok.roles || [])
      .map(getRoleLabel)
      .filter((label) => label.trim().length > 0);

    const team = (blok.team || []).filter(
      (member) => (member.name || "").trim().length > 0
    );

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
            isActive={isActive}
            isNear={isNear}
            onMainLoad={onMainImageLoad}
            videoUrl={getVideoUrl(blok.videoUrl)}
            videoPoster={blok.videoPoster?.filename}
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
                <p className={styles.rolesLabel}>My roles</p>
                <ul className={styles.rolesList}>
                  {roles.map((role, i) => (
                    <li key={i}>{role}</li>
                  ))}
                </ul>
              </div>
            )}

            {team.length > 0 && (
              <div className={styles.roles}>
                <ul className={styles.rolesList}>
                  {team.map((member, i) => {
                    const href = getLinkHref(member.link);
                    return (
                      <li key={member._uid || i}>
                        {href ? (
                          <a
                            className={styles.teamLink}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {member.name}
                          </a>
                        ) : (
                          member.name
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Splits its label into per-character spans, so it is only worth
                mounting for the project actually being scrolled. */}
            {isActive !== false && <NextProjectIndicator scrollRef={scrollRef} />}
          </div>
        </div>
      </section>
    );
  }
);

CaseStudy.displayName = "CaseStudy";
