import { queryOptions } from "@tanstack/react-query";
import { getDocument, getHomeDocuments, getSiteData, listDocuments } from "./catalog.functions";
import { getDownloadInfo } from "./orders.functions";

export type CatalogSearch = {
  q?: string;
  matiere?: string;
  type?: string;
  niveau?: string;
  page?: number;
};

const FIVE_MIN = 5 * 60 * 1000;

export const siteQuery = queryOptions({
  queryKey: ["site"],
  queryFn: () => getSiteData(),
  staleTime: FIVE_MIN,
});

export const homeQuery = queryOptions({
  queryKey: ["documents", "home"],
  queryFn: () => getHomeDocuments(),
  staleTime: FIVE_MIN,
});

export const catalogQuery = (search: CatalogSearch) =>
  queryOptions({
    queryKey: ["documents", "list", search],
    queryFn: () => listDocuments({ data: search }),
    staleTime: FIVE_MIN,
  });

export const documentQuery = (id: string) =>
  queryOptions({
    queryKey: ["documents", "detail", id],
    queryFn: () => getDocument({ data: { id } }),
    staleTime: FIVE_MIN,
  });

export const downloadInfoQuery = (token: string) =>
  queryOptions({
    queryKey: ["download", token],
    queryFn: () => getDownloadInfo({ data: { token } }),
  });