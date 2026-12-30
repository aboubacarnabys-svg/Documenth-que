import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { normalizePhone } from "./format";

const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => {
    const d = normalizePhone(v);
    return d.length >= 8 && d.length <= 15;
  }, "Numéro de téléphone invalide");

const token = z.string().regex(/^[a-f0-9]{64}$/);

export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        documentId: z.string().uuid(),
        customerName: z.string().trim().min(2).max(80),
        customerPhone: phone,
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { createOrderRecord } = await import("./orders.server");
    return createOrderRecord(data);
  });

export const submitPaymentProof = createServerFn({ method: "POST" })
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Formulaire invalide");
    const file = d.get("file");
    return z
      .object({
        orderNumber: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^DOC-[A-Z0-9]{6}$/),
        customerPhone: phone,
        amountGnf: z.coerce.number().int().min(1).max(100_000_000),
        reference: z.string().trim().min(3).max(60),
        file: z.instanceof(File).nullable(),
      })
      .parse({
        orderNumber: d.get("orderNumber"),
        customerPhone: d.get("customerPhone"),
        amountGnf: d.get("amountGnf"),
        reference: d.get("reference"),
        file: file instanceof File && file.size > 0 ? file : null,
      });
  })
  .handler(async ({ data }) => {
    const { recordPaymentProof } = await import("./orders.server");
    return recordPaymentProof(data);
  });

export const getDownloadInfo = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ token: z.string().max(100) }).parse(d))
  .handler(async ({ data }) => {
    if (!token.safeParse(data.token).success) return { found: false as const };
    const { readDownloadInfo } = await import("./orders.server");
    return readDownloadInfo(data.token);
  });

export const requestDownload = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token }).parse(d))
  .handler(async ({ data }) => {
    const { issueDownloadUrl } = await import("./orders.server");
    return issueDownloadUrl(data.token);
  });