import type { ProjectLinkType } from "../ProjectLink/ProjectLink";

/**
 * Shape of the `slideFolder` blok in Storyblok. The CMS still stores projects
 * grouped by category (one "slide" per category); the home page no longer
 * shows the categories, it flattens them into a single list.
 */
export type ProjectCategory = {
  title?: string;
  projects?: Array<{ list?: ProjectLinkType[]; [key: string]: any }>;
  [key: string]: any;
};

/**
 * Categories left out of the home page for now. Matched against the slide
 * title in Storyblok, case and accents ignored. Remove an entry here (or
 * delete the slide in Storyblok) to change what shows up.
 */
export const HIDDEN_CATEGORIES = ["design", "multimedia"];

const normalize = (value = "") =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

const isHidden = (category: ProjectCategory) =>
  HIDDEN_CATEGORIES.includes(normalize(category.title));

const linkKey = (item: ProjectLinkType) =>
  item.link?.url || item.link?.cached_url || item._uid || item.label;

export type ProjectEntry = {
  item: ProjectLinkType;
  /** Title of the Storyblok slide the project sits in. */
  category: string;
};

/** Every project of the visible categories, in CMS order, without duplicates. */
export const flattenProjects = (categories: ProjectCategory[] = []): ProjectLinkType[] =>
  listProjects(categories).map((entry) => entry.item);

export const listProjects = (
  categories: ProjectCategory[] = []
): ProjectEntry[] => {
  const visible = categories.filter((c) => !isHidden(c));
  // Never end up with an empty projects space because of the filter.
  const source = visible.length > 0 ? visible : categories;

  const seen = new Set<string>();
  const out: ProjectEntry[] = [];
  for (const category of source) {
    for (const group of category.projects || []) {
      for (const item of group?.list || []) {
        const key = linkKey(item);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push({ item, category: category.title || "" });
      }
    }
  }
  return out;
};
