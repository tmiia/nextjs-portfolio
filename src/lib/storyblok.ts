import { storyblokInit, apiPlugin, getStoryblokApi } from "@storyblok/react/rsc";
import { Page } from "@/components/Page/Page";
import { Hero } from "@/components/Hero/Hero";
import { CursorImagesTrail } from "@/components/CursorImagesTrail/CursorImagesTrail";
import { HighlightedRichText } from "@/components/HighlightedRichText/HighlightedRichText";
import { RichText } from "@/components/RichText/RichText";
import { ProjectsReveal } from "@/components/ProjectsReveal/ProjectsReveal";
import { Footer } from "@/components/Footer/Footer";
import { StickySect } from "@/components/StickySect/StickySect";
import { CaseStudy } from "@/components/CaseStudy/CaseStudy";

let initialized = false;

const ensureStoryblokInit = () => {
  if (initialized) return;

  storyblokInit({
    accessToken: process.env.NEXT_PUBLIC_STORYBLOK_API_TOKEN,
    use: [apiPlugin],
    apiOptions: {
      region: "eu",
    },
    components: {
      page: Page,
      hero: Hero,
      cursorImagesTrail: CursorImagesTrail,
      stickySect: StickySect,
      richText: RichText,
      highlightedRichText: HighlightedRichText,
      slideFolder: ProjectsReveal,
      footer: Footer,
      caseStudy: CaseStudy,
    },
  });

  initialized = true;
};

export const getStoryblok = () => {
  ensureStoryblokInit();
  return getStoryblokApi();
};
