import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, PASSWORD_MIN, passwordProblem } from "@/lib/auth-messages";

const DESC = "Choisissez un nouveau mot de passe pour l'espace administrateur de Documenthèque.";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — Documenthèque" },
      { name: "description", content: DESC },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Nouveau mot de passe — Documenthèque" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const hydrated = useHydrated();
  const navigate = Route.useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The link in the e-mail opens a temporary session; without it the page cannot change anything.
  const session = useQuery({
    queryKey: ["recovery-session"],
    queryFn: async () => (await supabase.auth.getSession()).data.session !== null,
    gcTime: 0,
  });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    const problem = passwordProblem(password, String(fd.get("confirm") ?? ""));
    if (problem) return setError(problem);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) return setError(authErrorMessage(err.message));
      await navigate({ to: "/admin", replace: true });
    } finally {
      setBusy(false);
    }
  }

  if (session.data === false) {
    return (
      <AuthCard title="Lien invalide ou expiré" intro="Ce lien de réinitialisation ne fonctionne plus.">
        <Button asChild className="h-11 w-full">
          <Link to="/auth">Demander un nouveau lien</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Nouveau mot de passe" intro="Choisissez le mot de passe de votre espace administrateur.">
      <form onSubmit={onSubmit} method="post" className="grid gap-4" noValidate>
        <div className="grid gap-1.5">
          <Label htmlFor="password">Nouveau mot de passe</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" maxLength={72} className="h-11" />
          <p className="text-xs text-muted-foreground">Au moins {PASSWORD_MIN} caractères.</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirm">Confirmez le mot de passe</Label>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" maxLength={72} className="h-11" />
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="h-12 text-base" disabled={!hydrated || busy || session.data !== true}>
          {busy ? "Un instant…" : "Enregistrer le mot de passe"}
        </Button>
      </form>
    </AuthCard>
  );
}