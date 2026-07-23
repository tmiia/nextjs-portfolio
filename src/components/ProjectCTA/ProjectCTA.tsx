"use client";
import styles from "./ProjectCTA.module.scss";

interface ProjectCTAProps {
  href?: string;
  target?: string;
  label?: string;
  visible?: boolean;
}

export const ProjectCTA = ({
  href,
  target,
  label = "Voir le projet",
  visible,
}: ProjectCTAProps) => {
  if (!href) return null;

  return (
    <a
      className={`${styles.cta} ${visible ? styles.visible : ""}`}
      href={href}
      target={target || "_blank"}
      rel="noopener noreferrer"
      aria-label={label}
    >
      {/* Placeholder diagonal arrow — to be swapped for the provided SVG. */}
      <svg
        className={styles.arrow}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <path
          d="M7 17L17 7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M8 7H17V16"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </a>
  );
};
