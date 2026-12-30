/** Head tags shared by the private administrator pages (never indexed). */
export function adminHead(title: string, description: string) {
  const full = `${title} — Administration Documenthèque`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}