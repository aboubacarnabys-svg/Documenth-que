import { describe, expect, it } from "vitest";

import { coverProblem, documentProblem, parsePrice, pdfProblem } from "@/lib/document-rules";

describe("règles d'enregistrement d'un document", () => {
  it("accepte un prix entier en GNF, avec ou sans espaces", () => {
    expect(parsePrice("40000")).toBe(40000);
    expect(parsePrice("40 000")).toBe(40000);
    expect(parsePrice("0")).toBe(0);
  });

  it("refuse un prix négatif, décimal, vide ou non numérique", () => {
    for (const bad of ["-5", "12,5", "", "abc", "40000 GNF", "999999999"]) {
      expect(parsePrice(bad)).toBeNull();
    }
  });

  it("exige un titre et un prix valide", () => {
    expect(documentProblem({ title: "  ", description: "", price: "40000" })).toMatch(/titre/);
    expect(documentProblem({ title: "CP1", description: "", price: "gratuit" })).toMatch(/prix/);
    expect(documentProblem({ title: "CP1", description: "", price: "40 000" })).toBeNull();
  });

  it("n'accepte qu'un PDF de 50 Mo au plus", () => {
    expect(pdfProblem({ type: "application/pdf", size: 50 * 1024 * 1024 })).toBeNull();
    expect(pdfProblem({ type: "application/pdf", size: 50 * 1024 * 1024 + 1 })).toMatch(/50 Mo/);
    expect(pdfProblem({ type: "application/msword", size: 10 })).toMatch(/PDF/);
  });

  it("n'accepte qu'une couverture JPG, PNG ou WebP de 5 Mo au plus", () => {
    expect(coverProblem({ type: "image/webp", size: 1000 })).toBeNull();
    expect(coverProblem({ type: "image/gif", size: 1000 })).toMatch(/JPG/);
    expect(coverProblem({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toMatch(/5 Mo/);
  });
});