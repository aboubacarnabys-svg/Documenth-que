import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, LogOut } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// Everything under this folder is the private administrator area. The session lives in the
// browser, so the check runs there; the database enforces the administrator role on every
// read and write regardless of what this screen shows.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    return { adminEmail: data.user.email ?? "", isAdmin: isAdmin === true };
  },
  component: AdminLayout,
});

const SECTIONS = [
  { to: "/admin/documents", label: "Documents" },
  { to: "/admin/commandes", label: "Commandes" },
] as const;

function AdminLayout() {
  const { adminEmail, isAdmin } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">Accès refusé</h1>
        <p className="mt-2 text-muted-foreground">
          Le compte {adminEmail} n'est pas l'administrateur de Documenthèque.
        </p>
        <Button className="mt-6" onClick={() => void signOut()}>
          Se déconnecter
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <Logo inverted />
            <p className="truncate text-xs text-primary-foreground/75">Administration — {adminEmail}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="secondary" size="sm" className="hidden sm:inline-flex">
              <Link to="/">
                <ExternalLink aria-hidden="true" />
                Voir le site
              </Link>
            </Button>
            <Button variant="brand" size="sm" onClick={() => void signOut()}>
              <LogOut aria-hidden="true" />
              Se déconnecter
            </Button>
          </div>
        </div>
        <nav aria-label="Navigation de l'administration" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
          <Link
            to="/admin"
            className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-primary-foreground/85 hover:bg-primary-foreground/10"
            activeProps={{ className: "bg-primary-foreground/15 text-primary-foreground" }}
            activeOptions={{ exact: true }}
          >
            Tableau de bord
          </Link>
          {SECTIONS.map((s) => (
            <Link
              key={s.to}
              to={s.to}
              className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-primary-foreground/85 hover:bg-primary-foreground/10"
              activeProps={{ className: "bg-primary-foreground/15 text-primary-foreground" }}
            >
              {s.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}