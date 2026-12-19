export const dynamic = "force-static";

const siteUrl = "https://fingoose.com";
const lastModified = new Date("2026-10-11T00:00:00.000Z");

const routes = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/resources/", changeFrequency: "monthly", priority: 0.9 },
  { path: "/course/", changeFrequency: "monthly", priority: 0.9 },
  { path: "/resources/curriculum/", changeFrequency: "monthly", priority: 0.85 },
  { path: "/resources/books/", changeFrequency: "monthly", priority: 0.85 },
  { path: "/resources/autism-kit/", changeFrequency: "monthly", priority: 0.7 },
  { path: "/resources/autism-kit/lessons/", changeFrequency: "monthly", priority: 0.5 },
  { path: "/resources/workshops/", changeFrequency: "monthly", priority: 0.85 },
  { path: "/resources/games/", changeFrequency: "monthly", priority: 0.75, modified: "2026-12-19T00:00:00.000Z" },
  { path: "/resources/games/golden-egg-showdown/", changeFrequency: "monthly", priority: 0.7, modified: "2026-12-19T00:00:00.000Z" },
  { path: "/impact/", changeFrequency: "monthly", priority: 0.8 },
  { path: "/about/", changeFrequency: "monthly", priority: 0.75 },
  { path: "/team/victor-pan/", changeFrequency: "yearly", priority: 0.7, modified: "2026-09-17T00:00:00.000Z" },
  { path: "/join-us/", changeFrequency: "monthly", priority: 0.75 },
  { path: "/contact/", changeFrequency: "yearly", priority: 0.6 }
];

export default function sitemap() {
  return routes.map(({ path, changeFrequency, priority, modified }) => ({
    url: `${siteUrl}${path}`,
    lastModified: modified ? new Date(modified) : lastModified,
    changeFrequency,
    priority
  }));
}
