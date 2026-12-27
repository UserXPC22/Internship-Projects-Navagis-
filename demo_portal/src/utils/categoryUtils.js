import { CATEGORIES } from '../constants/categoryData.js';


export const DEFAULT_CATEGORY_IMAGE = '/Navagis-Default-Thumbnail.png';
export const DEFAULT_CATEGORY_DESCRIPTION = 'Explore live demos in this category.';


export const normalizeCategory = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function resolveCategory(raw) {
  const typed = normalizeCategory(raw);
  if (!typed) return null;

  const exact = CATEGORIES.find((c) => normalizeCategory(c.name) === typed);
  return exact?.name || null;
}

export function getExtraCategories(demos) {
  const seen = new Set();
  const extras = [];

  demos.forEach((demo) => {
    const raw = String(demo.category || '').trim();
    if (!raw || resolveCategory(raw)) return;

    const key = normalizeCategory(raw);
    if (seen.has(key)) return;
    seen.add(key);

    extras.push({
      name: raw,
      image: DEFAULT_CATEGORY_IMAGE,
      description: DEFAULT_CATEGORY_DESCRIPTION,
    });
  });

  return extras;
}
