import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";

import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, PASSWORD_MIN, passwordProblem } from "@/lib/auth-messages";

const DESC = "Connexion à l'espace privé réservé à l'administrateur de Documenthèque.";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Connexion administrateur — Documenthèque" },
      { name: "description", content: DESC },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Connexion administrateur — Documenthèque" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "connexion" | "creation" | "oubli";

function AuthPage() {
  const hydrated = useHydrated();
  const navigate = Route.useNavigate();
  const [mode, setMode] = useState<Mode>("connexion");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Whether the owner's account already exists decides if account creation is offered.
  const adminExists = useQuery({
    queryKey: ["admin-exists"],
    queryFn: async () => {
      const { data, error: e } = await supabase.rpc("admin_exists");
      if (e) throw e;
      return data === true;
    },
  });
  const canCreate = adminExists.data === false;

  // An already signed-in visitor (or one arriving from the confirmation e-mail) goes straight in.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/admin", replace: true });
    });
  }, [navigate]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const confirm = String(fd.get("confirm") ?? "");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Indiquez une adresse e-mail valide.");
    if (mode === "connexion" && !password) return setError("Indiquez votre mot de passe.");
    if (mode === "creation") {
      const problem = passwordProblem(password, confirm);
      if (problem) return setError(problem);
    }
    setBusy(true);
    try {
      if (mode === "connexion") {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) return setError(authErrorMessage(err.message));
        await navigate({ to: "/admin", replace: true });
      } else if (mode === "creation") {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (err) return setError(authErrorMessage(err.message));
        if (data.session) await navigate({ to: "/admin", replace: true });
        else
          setNotice(
            `Un e-mail de confirmation a été envoyé à ${email}. Ouvrez-le et cliquez sur le lien pour activer votre compte administrateur.`,
          );
      } else {
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        setNotice(
          "Si cette adresse correspond au compte administrateur, un e-mail contenant un lien de réinitialisation vient d'être envoyé.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  const titles: Record<Mode, { title: string; intro: string; action: string }> = {
    connexion: {
      title: "Espace administrateur",
      intro: "Connectez-vous avec votre e-mail et votre mot de passe.",
      action: "Se connecter",
    },
    creation: {
      title: "Créer le compte du propriétaire",
      intro:
        "Ce compte sera l'unique administrateur. Après sa confirmation par e-mail, plus aucun compte ne pourra être créé.",
      action: "Créer mon compte",
    },
    oubli: {
      title: "Mot de passe oublié",
      intro: "Indiquez votre e-mail : vous recevrez un lien pour choisir un nouveau mot de passe.",
      action: "Recevoir le lien",
    },
  };
  const t = titles[mode];

  return (
    <AuthCard title={t.title} intro={t.intro}>
      {notice ? (
        <div role="status" className="rounded-xl bg-success-soft p-4 text-sm">
          <MailCheck className="mb-2 size-6 text-success" aria-hidden="true" />
          {notice}
        </div>
      ) : (
        <form onSubmit={onSubmit} method="post" className="grid gap-4" noValidate>
          <div className="grid gap-1.5">
            <Label htmlFor="email">Adresse e-mail</Label>
            <Input id="email" name="email" type="email" autoComplete="email" maxLength={254} className="h-11" />
          </div>
          {mode !== "oubli" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "creation" ? "new-password" : "current-password"}
                maxLength={72}
                className="h-11"
              />
              {mode === "creation" ? (
                <p className="text-xs text-muted-foreground">
                  Au moins {PASSWORD_MIN} caractères. Ne le communiquez à personne.
                </p>
              ) : null}
            </div>
          ) : null}
          {mode === "creation" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="confirm">Confirmez le mot de passe</Label>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" maxLength={72} className="h-11" />
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="h-12 text-base" disabled={!hydrated || busy}>
            {busy ? "Un instant…" : t.action}
          </Button>
        </form>
      )}

      <div className="mt-5 grid gap-2 border-t pt-4 text-sm">
        {mode !== "connexion" ? (
          <button type="button" className="text-left font-medium text-primary underline" onClick={() => switchMode("connexion")}>
            Revenir à la connexion
          </button>
        ) : (
          <button type="button" className="text-left font-medium text-primary underline" onClick={() => switchMode("oubli")}>
            Mot de passe oublié ?
          </button>
        )}
        {canCreate && mode !== "creation" ? (
          <button type="button" className="text-left font-medium text-primary underline" onClick={() => switchMode("creation")}>
            Première utilisation : créer le compte du propriétaire
          </button>
        ) : null}
        {adminExists.data === true ? (
          <p className="text-xs text-muted-foreground">
            Les inscriptions sont fermées : seul l'administrateur peut se connecter.
          </p>
        ) : null}
      </div>
    </AuthCard>
  );
}