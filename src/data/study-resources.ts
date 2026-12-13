export const formats = ["PDF", "Ebook", "Physical"] as const;
export const languages = ["Gujarati", "English"] as const;
export const coverIcons = ["school", "atom", "bank", "chart", "clock", "computer", "globe", "leaf", "map", "orbit"] as const;

type Base = { id: string; title: string; description: string; price: number; isPublished: boolean };
export type Book = Base & {
  kind: "book";
  gujaratiTitle: string;
  subject: string;
  language: typeof languages[number];
  format: typeof formats[number];
  listPrice: number;
  color: string;
  icon: typeof coverIcons[number];
  exams: string;
  pages: number;
  preview: string;
  previewUrl: string;
};
export type Bundle = Base & { kind: "bundle"; items: string[] };
export type Resource = Book | Bundle;

export const memberIds = (resource: Resource) => resource.kind === "bundle" ? resource.items : [resource.id];

export function createCatalog(resources: Resource[]) {
  const byId = new Map(resources.map(item => [item.id, item]));
  const getResource = (id: string) => byId.get(id);
  function resourceItems(ids: string[]) {
    return ids.map(getResource).filter((item): item is Book => item?.kind === "book");
  }
  return {
    books: resources.filter(item => item.kind === "book"),
    bundles: resources.filter(item => item.kind === "bundle"),
    getResource, resourceItems,
  };
}
