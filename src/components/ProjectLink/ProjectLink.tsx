"use client";
import { storyblokEditable } from "@storyblok/react";
import styles from './ProjectLink.module.scss'
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { Link } from "../Link/Link";
import { buildSrc, heroSource, MOBILE_MEDIA } from "../CaseStudy/ImageStack";
import { useProjectTransition } from "@/providers/TransitionProvider";

export type ProjectLinkType = {
  component: string;
  label: string;
  link: {
    id?: string;
    url?: string;
    cached_url?: string;
    linktype?: string;
    target?: string;
  };
  media: {
    filename: string;
    [key: string]: any;
  };
  [key: string]: any;
}

interface ProjectLinkProps {
  blok: ProjectLinkType
}

export const ProjectLink = ({ blok }: ProjectLinkProps) => {
  const router = useRouter();
  const { startProjectTransition } = useProjectTransition();
  const ref = useRef<HTMLAnchorElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const lastPositionRef = useRef({ x: 0, y: 0 });
  const rotationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isHovering, setIsHovering] = useState(false);

  const rawUrl = blok.link?.url || blok.link?.cached_url || "";
  const isExternal =
    /^(https?:)?\/\//.test(rawUrl) || blok.link?.target === "_blank";
  const normalizedPath = rawUrl.replace(/^\/+/, "").replace(/\/$/, "");
  const href = isExternal ? rawUrl : `/${normalizedPath}`;
  const projectSlug =
    !isExternal && normalizedPath.startsWith("projects/")
      ? normalizedPath.slice("projects/".length)
      : undefined;

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (isExternal || !rawUrl) return;
    event.preventDefault();

    // Desktop animates the hovered preview image into the detail page. On
    // mobile there is no hover (zero-size preview), so the provider plays a
    // clip-path veil instead — we just need to fire the transition.
    if (normalizedPath.startsWith("projects/")) {
      const slug = normalizedPath.slice("projects/".length);
      const rect = imgRef.current?.getBoundingClientRect();
      const hasPreview = !!rect && rect.width > 0;
      const isMobile =
        typeof window !== "undefined" &&
        window.matchMedia("(max-width: 780px)").matches;

      if (slug && (hasPreview || isMobile)) {
        // The candidates the case study hero will offer, so the overlay warms
        // the very file the destination asks for instead of a second one. The
        // breakpoint has to match ImageStack's, not the provider's.
        const filename = blok.media?.filename;
        const hero = filename
          ? heroSource(filename, window.matchMedia(MOBILE_MEDIA).matches)
          : null;
        const hiSrc = filename ? buildSrc(filename, 1600) : "";
        const imgSrc = imgRef.current?.currentSrc || imgRef.current?.src || hiSrc;

        startProjectTransition({
          imgSrc,
          hiSrc,
          hiSrcSet: hero?.srcSet,
          hiSizes: hero?.sizes,
          rect: hasPreview ? rect! : new DOMRect(),
          slug,
        });
        return;
      }
    }

    router.push(href);
  };

  useEffect(() => {
    const canHover =
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!canHover) return;

    if (ref.current) {
      const mouseEnter = () => {
        setIsHovering(true);
      };

      const mouseMove = (e: any) => {
        const { clientX, clientY } = e;
        const { width, height, top, left } = ref.current?.getBoundingClientRect() || {};
        if (!left || !top) return;

        const x = clientX + 150;
        const y = clientY - (top + 50);

        const moveX = clientX - lastPositionRef.current.x;
        const rotation = moveX > 0 ? 10 : moveX < 0 ? -10 : 0;

        lastPositionRef.current = { x: clientX, y: clientY };

        gsap.to(imgRef.current, {
          x: x,
          y: y,
          scale: 1,
          rotation: rotation,
          ease: "power2.out"
        });

        if (rotationTimeoutRef.current) {
          clearTimeout(rotationTimeoutRef.current);
        }

        rotationTimeoutRef.current = setTimeout(() => {
          if (imgRef.current) {
            gsap.to(imgRef.current, {
              rotation: 0,
              duration: 0.5,
              ease: "power2.out"
            });
          }
        }, 300);
      }

      const mouseLeave = () => {
        setIsHovering(false);
        gsap.to(imgRef.current, { scale: 0, rotation: 0 });


        if (rotationTimeoutRef.current) {
          clearTimeout(rotationTimeoutRef.current);
          rotationTimeoutRef.current = null;
        }
      }

      ref.current.addEventListener('mouseenter', mouseEnter);
      ref.current.addEventListener('mousemove', mouseMove);
      ref.current.addEventListener('mouseleave', mouseLeave);

      return () => {
        ref.current?.removeEventListener('mouseenter', mouseEnter);
        ref.current?.removeEventListener('mousemove', mouseMove);
        ref.current?.removeEventListener('mouseleave', mouseLeave);

        if (rotationTimeoutRef.current) {
          clearTimeout(rotationTimeoutRef.current);
        }
      };
    }
  }, []);

  return (
    <figcaption
      className={styles.linkContainer}
      ref={ref}
      data-project-slug={projectSlug}
    >
      <Link
        blok={blok}
        href={href}
        onClick={handleClick}
        className={`${styles.link} ${isHovering ? styles.linkHover : ''}`}
      />
      {blok.media?.filename && (
        <img
          src={buildSrc(blok.media.filename, 600)}
          srcSet={[300, 600, 900]
            .map((w) => `${buildSrc(blok.media.filename, w)} ${w}w`)
            .join(", ")}
          sizes="300px"
          className={styles.image}
          ref={imgRef}
          alt={blok.media.alt || ''}
          loading="lazy"
        />
      )}
    </figcaption>
  );
};
