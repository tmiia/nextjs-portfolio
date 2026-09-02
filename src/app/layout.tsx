import type { Metadata } from "next";
import localFont from 'next/font/local'
import "./globals.scss";
import "lenis/dist/lenis.css";
import StoryblokProvider from "../providers/StoryblokProvider";
import TransitionProvider from "../providers/TransitionProvider";
import ThemeSwitcher from "@/components/ThemeSwitcher/ThemeSwitcher";


const Thunder = localFont({
  src: '../../public/fonts/Thunder-VF.woff2',
  variable: '--font-thunder',
})

const Dirtyline = localFont({
  src: '../../public/fonts/Dirtyline.woff2',
  variable: '--font-dirtyline',
})

export const metadata: Metadata = {
  title: "Nehémia Telusma • Creative Technologist",
  description: "Nehémia Telusma, a Creative Technologist based in Paris, looking for opportunities in Creative Technology & Interactive Experiences.",
  metadataBase: new URL('https://www.nehemiatelusma.com'),
  keywords: ['Front End Developer', 'Web Development', 'React', 'NextJS', 'Paris', 'Developer Portfolio', 'Gobelins', 'Nehémia Telusma', 'Interactive Installation', 'Immersive Installation'],
  authors: [{ name: 'Nehémia Telusma' }],
  creator: 'Nehémia Telusma',
  publisher: 'Nehémia Telusma',

  openGraph: {
    type: 'website',
    title: 'Nehémia Telusma • Creative Technologist',
    description: "Nehémia Telusma, a Creative Technologist based in Paris, looking for opportunities in Creative Technology & Interactive Experiences.",
    url: 'https://www.nehemiatelusma.com',
    siteName: 'Nehémia Telusma Portfolio',
    images: [
      {
        url: '/seo/seo_miiadev_portfolio.png',
        width: 1200,
        height: 630,
        alt: 'Nehémia Telusma - Front End Developer Portfolio',
      },
    ],
    locale: 'en_US',
  },

  twitter: {
    card: 'summary_large_image',
    title: 'Nehémia Telusma • Creative Technologist',
    description: "Nehémia Telusma, a Creative Technologist based in Paris, looking for opportunities in Creative Technology & Interactive Experiences.",
    images: ['/seo/seo_miiadev_portfolio.png'],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  alternates: {
    canonical: 'https://www.nehemiatelusma.com',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${Thunder.variable} ${Dirtyline.variable}`}>
        <StoryblokProvider>
          <ThemeSwitcher />
          <TransitionProvider>{children}</TransitionProvider>
        </StoryblokProvider>
      </body>
    </html>
  );
}
