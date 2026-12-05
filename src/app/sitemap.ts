import type { MetadataRoute } from 'next';

const BASE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://pardehantic.ir').replace(/\/+$/, '');

type ChangeFrequency = MetadataRoute.Sitemap[number]['changeFrequency'];

type Entry = {
  path: string;
  priority: number;
  changeFrequency: ChangeFrequency;
};

// Public, indexable routes. Paths keep the trailing slash because the site
// runs with `trailingSlash: true`, so the canonical URL of a page ends with '/'.
const routes: Entry[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/catalog/', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/collections/', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/projects/', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/shop/', priority: 0.8, changeFrequency: 'daily' },
  { path: '/about/', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/contact/', priority: 0.6, changeFrequency: 'monthly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  // Evaluated once at build time — the route is prerendered.
  const lastModified = new Date();

  return routes.map((route) => ({
    url: `${BASE}${route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
