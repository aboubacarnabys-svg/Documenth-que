import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchDocument, fetchDocuments, fetchHomeDocuments, fetchSiteData } from "./catalog.server";

const uuid = z.string().uuid();

export const getSiteData = createServerFn({ method: "GET" }).handler(async () => fetchSiteData());

export const getHomeDocuments = createServerFn({ method: "GET" }).handler(async () =>
  fetchHomeDocuments(),
);

export const listDocuments = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        q: z.string().trim().max(100).optional(),
        matiere: uuid.optional(),
        type: uuid.optional(),
        niveau: uuid.optional(),
        page: z.number().int().min(1).max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => fetchDocuments(data));

export const getDocument = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().max(60) }).parse(d))
  .handler(async ({ data }) => {
    if (!uuid.safeParse(data.id).success) return null;
    return fetchDocument(data.id);
  });