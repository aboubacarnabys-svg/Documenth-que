import { describe, expect, it } from "vitest";

import { authErrorMessage, passwordProblem } from "@/lib/auth-messages";

describe("règles du mot de passe administrateur", () => {
  it("refuse un mot de passe de moins de 8 caractères", () => {
    expect(passwordProblem("abc1234", "abc1234")).toMatch(/au moins 8/);
  });
  it("refuse deux saisies différentes", () => {
    expect(passwordProblem("abcd12345", "abcd12346")).toMatch(/identiques/);
  });
  it("accepte 8 caractères identiques dans les deux champs", () => {
    expect(passwordProblem("abcd1234", "abcd1234")).toBeNull();
  });
  it("explique que les inscriptions sont fermées quand un administrateur existe", () => {
    expect(authErrorMessage("Database error saving new user")).toMatch(/fermée/);
  });
});