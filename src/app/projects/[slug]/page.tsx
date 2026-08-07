import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStoryblok } from "@/lib/storyblok";
import { ProjectsViewer, type ViewerProject } from "@/components/ProjectsViewer/ProjectsViewer";
import type { CaseStudyType } from "@/components/CaseStudy/CaseStudy";

const FOLDER = "projects";

type StoryblokStory = {
  slug: string;
  content: CaseStudyType;
  [key: string]: any;
};

type PageParams = { params: Promise<{ slug: string }> };

const slugFromProjectLink = (link?: {
  url?: string;
  cached_url?: string;
}): string | null => {
  const raw = link?.url || link?.cached_url || "";
  const normalized = raw.replace(/^\/+/, "").replace(/\/$/, "");
  if (!normalized.startsWith(`${FOLDER}/`)) return null;
  return normalized.slice(FOLDER.length + 1) || null;
};

/** Walk the home story and collect project slugs in slide / list order. */
const orderFromHome = (home: { content?: { body?: any[] } } | null): string[] => {
  const order: string[] = [];
  const seen = new Set<string>();

  const pushSlug = (slug: string | null) => {
    if (!slug || seen.has(slug)) return;
    seen.add(slug);
    order.push(slug);
  };

  const collectFromLists = (lists: any[] | undefined) => {
    for (const list of lists || []) {
      for (const item of list?.list || []) {
        pushSlug(slugFromProjectLink(item?.link));
      }
    }
  };

  const walk = (bloks: any[] | undefined) => {
    for (const blok of bloks || []) {
      if (!blok || typeof blok !== "object") continue;

      if (blok.component === "slideFolder") {
        for (const slide of blok.slides || []) {
          collectFromLists(slide?.projects);
        }
        continue;
      }

      for (const value of Object.values(blok)) {
        if (Array.isArray(value) && value[0]?._uid) walk(value);
      }
    }
  };

  walk(home?.content?.body);
  return order;
};

const sortByHomeOrder = (
  stories: StoryblokStory[],
  order: string[]
): StoryblokStory[] => {
  if (order.length === 0) return stories;

  const rank = new Map(order.map((slug, i) => [slug, i]));
  return [...stories].sort((a, b) => {
    const ai = rank.has(a.slug) ? rank.get(a.slug)! : Number.MAX_SAFE_INTEGER;
    const bi = rank.has(b.slug) ? rank.get(b.slug)! : Number.MAX_SAFE_INTEGER;
    if (ai !== bi) return ai - bi;
    return 0;
  });
};

const fetchProjects = async (): Promise<StoryblokStory[]> => {
  const storyblokApi = getStoryblok();
  const { data: projectsData } = await storyblokApi.get("cdn/stories", {
    starts_with: `${FOLDER}/`,
    is_startpage: false,
    sort_by: "position:asc",
    version: "published",
  });

  const stories = (projectsData.stories as StoryblokStory[]) || [];

  let order: string[] = [];
  try {
    const { data: homeData } = await storyblokApi.get("cdn/stories/home", {
      version: "published",
    });
    order = orderFromHome(homeData.story ?? null);
  } catch (error) {
    console.error("Error fetching home project order:", error);
  }

  return sortByHomeOrder(stories, order);
};

export async function generateStaticParams() {
  try {
    const stories = await fetchProjects();
    return stories.map((story) => ({ slug: story.slug }));
  } catch (error) {
    console.error("Error generating project params:", error);
    return [];
  }
}

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { slug } = await params;
  try {
    const stories = await fetchProjects();
    const current = stories.find((story) => story.slug === slug);
    const title = current?.content?.title;
    return {
      title: title ? `${title} • Nehémia Telusma` : "Projects • Nehémia Telusma",
    };
  } catch {
    return { title: "Projects • Nehémia Telusma" };
  }
}

const ProjectPage = async ({ params }: PageParams) => {
  const { slug } = await params;

  let stories: StoryblokStory[] = [];
  try {
    stories = await fetchProjects();
  } catch (error) {
    console.error("Error fetching projects:", error);
    notFound();
  }

  if (stories.length === 0 || !stories.some((story) => story.slug === slug)) {
    notFound();
  }

  const projects: ViewerProject[] = stories.map((story) => ({
    slug: story.slug,
    content: story.content,
  }));

  return <ProjectsViewer projects={projects} initialSlug={slug} />;
};

export default ProjectPage;
