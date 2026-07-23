import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStoryblokApi } from "@storyblok/react/rsc";
import { ProjectsViewer, type ViewerProject } from "@/components/ProjectsViewer/ProjectsViewer";
import type { CaseStudyType } from "@/components/CaseStudy/CaseStudy";

const FOLDER = "projects";

type StoryblokStory = {
  slug: string;
  content: CaseStudyType;
  [key: string]: any;
};

type PageParams = { params: Promise<{ slug: string }> };

const fetchProjects = async (): Promise<StoryblokStory[]> => {
  const storyblokApi = getStoryblokApi();
  const { data } = await storyblokApi.get("cdn/stories", {
    starts_with: `${FOLDER}/`,
    is_startpage: false,
    sort_by: "position:asc",
    version: "published",
  });
  return (data.stories as StoryblokStory[]) || [];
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
