"use client";
import Link from "next/link";
import type { MouseEvent } from "react";
import styles from "./HomeButton.module.scss";

interface HomeButtonProps {
  label?: string;
  visible?: boolean;
  onBack?: (event: MouseEvent<HTMLAnchorElement>) => void;
}

export const HomeButton = ({
  label = "Retour à l'accueil",
  visible,
  onBack,
}: HomeButtonProps) => {
  return (
    <Link
      className={`${styles.home} ${visible ? styles.visible : ""}`}
      href="/"
      aria-label={label}
      onClick={onBack}
    >
      <svg
        className={styles.cross}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <path
          d="M6 6L18 18"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M18 6L6 18"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </Link>
  );
};
