import type Lenis from "lenis";

/**
 * The page's Lenis instance, so components can scroll through it. A native
 * `window.scrollTo({ behavior: "smooth" })` fights Lenis' own loop and stops
 * short of its target.
 */
let instance: Lenis | null = null;

export const setLenis = (lenis: Lenis | null) => {
  instance = lenis;
};

export const getLenis = () => instance;
