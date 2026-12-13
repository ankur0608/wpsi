import type { NextRequest } from "next/server";
import { Prisma, type StudyResource } from "@prisma/client";
import { getAdminFromRequest } from "./admin-auth";
import { getSignedInUserId, SESSION_COOKIE_NAME } from "./auth";
import { prisma } from "./prisma";
import { coverIcons, formats, languages, type Resource } from "@/data/study-resources";

class CatalogError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

function parseInput(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new CatalogError("Expected a resource.");
  const input = body as Record<string, unknown>;
  function field(key: string, max = 160, optional = false) {
    const value = input[key] ?? (optional ? "" : undefined);
    if (typeof value !== "string" || (!optional && !value.trim()) || value.length > max)
      throw new CatalogError("Check " + key + " (maximum " + max + " characters).");
    return value.trim();
  }
  function number(key: string, min = 0) {
    const value = input[key];
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > 1000000)
      throw new CatalogError("Invalid " + key + ".");
    return value;
  }
  function choice<T extends string>(key: string, options: readonly T[]) {
    const value = options.find(option => option === input[key]);
    if (!value) throw new CatalogError("Invalid " + key + ".");
    return value;
  }
  const kind = choice("kind", ["book", "bundle"] as const);
  if (typeof input.isPublished !== "boolean") throw new CatalogError("Choose a publication status.");
  const base = { kind, title: field("title"), description: field("description", 3000),
    price: number("price"), isPublished: input.isPublished };
  if (kind === "bundle") {
    const items = input.items;
    if (!Array.isArray(items) || items.length < 2 || items.length > 100 ||
        items.some(id => typeof id !== "string" || !id || id.length > 100) || new Set(items).size !== items.length)
      throw new CatalogError("Choose 2 to 100 distinct books.");
    return { ...base, items: items as string[], details: {} };
  }
  const color = field("color");
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new CatalogError("Invalid cover color.");
  const previewUrl = field("previewUrl", 2048, true);
  if (previewUrl && (!URL.canParse(previewUrl) || new URL(previewUrl).protocol !== "https:"))
    throw new CatalogError("Use an HTTPS preview link.");
  const listPrice = number("listPrice");
  if (listPrice < base.price) throw new CatalogError("List price must be at least the selling price.");
  const details = {
    color, previewUrl, listPrice, icon: choice("icon", coverIcons), language: choice("language", languages),
    format: choice("format", formats), pages: number("pages", 1), subject: field("subject"),
    gujaratiTitle: field("gujaratiTitle", 160, true), preview: field("preview", 20000),
    exams: field("exams", 400).split(/[,·]/).map(value => value.trim()).filter(Boolean).join(" · "),
  };
  if (!details.exams) throw new CatalogError("Enter at least one exam.");
  return { ...base, details, items: [] as string[] };
}

function resource(row: StudyResource): Resource {
  const { id, title, price, description, isPublished } = row;
  const base = { id, title, price, description, isPublished };
  return row.kind === "bundle" ? { ...base, kind: "bundle", items: row.items }
    : { ...base, kind: "book", ...row.details as Prisma.JsonObject } as Resource;
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function catalogRequest(request: NextRequest, admin: boolean, id?: string) {
  try {
    if (admin) {
      const user = await getAdminFromRequest(request);
      if (!user) return json({ error: "Sign in to the admin console." }, 401);
      if (user.role !== "SUPER_ADMIN") return json({ error: "Super admin access required." }, 403);
    } else if (!await getSignedInUserId(request.cookies.get(SESSION_COOKIE_NAME)?.value)) {
      return json({ error: "Sign in to view books." }, 401);
    }
    if (request.method === "GET") {
      if (id) {
        const row = await prisma.studyResource.findUnique({ where: { id } });
        return row ? json({ data: resource(row) }) : json({ error: "Resource not found." }, 404);
      }
      const rows = await prisma.studyResource.findMany({
        where: admin ? {} : { isPublished: true }, orderBy: { createdAt: "desc" },
      });
      return json({ data: rows.map(resource) });
    }
    if (!admin) return json({ error: "Admin access required." }, 403);
    const data = request.method === "DELETE" ? null : parseInput(await request.json().catch(() => null));
    // Serialize membership checks with edits to keep published bundles complete.
    const result = await prisma.$transaction(async tx => {
      if (id) {
        const old = await tx.studyResource.findUnique({ where: { id } });
        if (!old) throw new CatalogError("Resource not found.", 404);
        if (data && old.kind !== data.kind) throw new CatalogError("Resource type cannot change.");
        if (old.kind === "book" && !data?.isPublished) {
          const parent = await tx.studyResource.findFirst({
            where: { items: { has: id }, ...(data ? { isPublished: true } : {}) },
          });
          if (parent) throw new CatalogError("Update the bundle “" + parent.title + "” first.", 409);
        }
        if (!data) {
          await tx.studyResource.delete({ where: { id } });
          return null;
        }
      }
      if (!data) throw new CatalogError("Missing resource ID.");
      if (data.kind === "bundle") {
        const count = await tx.studyResource.count({ where: {
          id: { in: data.items }, kind: "book", ...(data.isPublished ? { isPublished: true } : {}),
        } });
        if (count !== data.items.length)
          throw new CatalogError("Select existing books. Published bundles require published books.");
      }
      return id ? tx.studyResource.update({ where: { id }, data }) : tx.studyResource.create({ data });
    }, { isolationLevel: "Serializable" });
    return json({ data: result && resource(result) }, id ? 200 : 201);
  } catch (error) {
    if (error instanceof CatalogError) return json({ error: error.message }, error.status);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
      return json({ error: "Catalog changed. Refresh and try again." }, 409);
    console.error("Study resource request failed", error);
    return json({ error: "Could not access the catalog. Please retry." }, 500);
  }
}
