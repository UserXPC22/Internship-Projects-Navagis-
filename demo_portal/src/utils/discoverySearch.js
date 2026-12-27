import { normalizeCategory, resolveCategory } from './categoryUtils.js';

const searchWords = (value) => normalizeCategory(value).split(' ').filter(Boolean);

const toText = (values) => normalizeCategory(values.filter(Boolean).join(' '));

const matchesWords = (words, values) => {
  const text = toText(values);
  return words.every((word) => text.includes(word));
};

const matchesAnyWord = (words, values) => {
  const text = toText(values);
  return words.some((word) => text.includes(word));
};

export function searchCategoriesWithDemos(categories, demos, query) {
  const words = searchWords(query);
  if (!words.length) return categories.map((category) => ({ ...category, matchedDemos: [] }));

  const demosByCategory = new Map();
  demos.forEach((demo) => {
    const name = resolveCategory(demo.category) || demo.category || 'Uncategorized';
    const key = normalizeCategory(name);
    if (!demosByCategory.has(key)) demosByCategory.set(key, []);
    demosByCategory.get(key).push(demo);
  });

  return categories.flatMap((category) => {
    const categoryDemos = demosByCategory.get(normalizeCategory(category.name)) || [];
    const categoryMatches = matchesWords(words, [category.name, category.description]);

    
    const matchedDemos = categoryDemos.filter(
      (demo) =>
        matchesAnyWord(words, [demo.name, demo.description, demo.apis]) &&
        matchesWords(words, [category.name, category.description, demo.name, demo.description, demo.apis])
    );

    return categoryMatches || matchedDemos.length
      ? [{ ...category, matchedDemos }]
      : [];
  });
}