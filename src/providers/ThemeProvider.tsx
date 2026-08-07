"use client"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { ReactNode } from "react"

// Rendered unconditionally so next-themes can emit its blocking script and set
// data-theme before the first paint. Deferring it to a mount effect meant the
// theme landed after hydration and repainted the whole background.
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="data-theme" defaultTheme="dark" enableSystem={true}>
      {children}
    </NextThemesProvider>
  )
}

export default ThemeProvider
