export function casePath(slug: string, category = "") {
  const query = category ? "?" + new URLSearchParams({ category }) : "";
  return `/project/${encodeURIComponent(slug)}${query}`;
}

export function galleryPath(slug: string, category = "") {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  params.set("project", slug);
  return `/projects?${params}`;
}
