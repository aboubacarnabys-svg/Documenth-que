// Rules checked before a document is saved by the administrator (safe to import anywhere).
import { COVER_MAX_BYTES, PDF_MAX_BYTES } from "./format";

export const COVER_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PRICE_MAX_GNF = 100_000_000;
export const TITLE_MAX = 150;
export const DESCRIPTION_MAX = 2000;

type FileInfo = { type: string; size: number };

/** "40 000" -> 40000 ; null when it is not a whole, positive amount. */
export function parsePrice(raw: string): number | null {
  const cleaned = raw.replace(/[\s\u00a0\u202f]/g, "");
  if (!/^\d{1,9}$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value <= PRICE_MAX_GNF ? value : null;
}

export function documentProblem(input: { title: string; description: string; price: string }): string | null {
  const title = input.title.trim();
  if (!title) return "Indiquez le titre du document.";
  if (title.length > TITLE_MAX) return `Le titre ne doit pas dépasser ${TITLE_MAX} caractères.`;
  if (input.description.length > DESCRIPTION_MAX) {
    return `La description ne doit pas dépasser ${DESCRIPTION_MAX} caractères.`;
  }
  if (parsePrice(input.price) === null) {
    return "Indiquez le prix en GNF, en chiffres uniquement (exemple : 40000).";
  }
  return null;
}

export function pdfProblem(file: FileInfo): string | null {
  if (file.type !== "application/pdf") return "Le fichier du document doit être un PDF.";
  if (file.size > PDF_MAX_BYTES) return "Le PDF ne doit pas dépasser 50 Mo.";
  return null;
}

export function coverProblem(file: FileInfo): string | null {
  if (!(COVER_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "L'image de couverture doit être au format JPG, PNG ou WebP.";
  }
  if (file.size > COVER_MAX_BYTES) return "L'image de couverture ne doit pas dépasser 5 Mo.";
  return null;
}