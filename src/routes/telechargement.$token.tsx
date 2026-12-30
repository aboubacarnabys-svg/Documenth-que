import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, LockKeyhole } from "lucide-react";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { getDownloadInfo, requestDownload } from "@/lib/orders.functions";

export const Route = createFileRoute("/telechargement/$token")({
  loader: ({ params }) => getDownloadInfo({ data: { token: params.token } }),
  head: () => ({ meta: [
    { title: "Télécharger votre document — Documenthèque" },
    { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: DownloadPage,
});

function DownloadPage() {
  const { token } = Route.useParams();
  const info = Route.useLoaderData();
  const request = useServerFn(requestDownload);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      const result = await request({ data: { token } });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      window.location.assign(result.url);
    } catch {
      setError("Le téléchargement a échoué. Vérifiez votre connexion puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 py-10 text-center">
    <Logo />
    {!info.found ? <section className="mt-8 rounded-2xl border bg-card p-6"><LockKeyhole className="mx-auto size-9 text-muted-foreground" aria-hidden="true" /><h1 className="mt-3 text-2xl font-extrabold">Lien introuvable</h1><p className="mt-2 text-muted-foreground">Vérifiez le lien reçu ou contactez Documenthèque sur WhatsApp.</p></section> : <section className="mt-8 w-full rounded-2xl border bg-card p-6 text-left">
      <p className="text-sm font-semibold text-muted-foreground">Commande {info.orderNumber}</p>
      <h1 className="mt-1 text-2xl font-extrabold">{info.title}</h1>
      {info.denial ? <p role="status" className="mt-5 rounded-lg border border-brand bg-brand-soft p-4 text-sm">{info.denial}</p> : <><p className="mt-4 text-sm text-muted-foreground">Ce lien est personnel, expire le {new Date(info.expiresAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Conakry" })} et permet encore {info.remaining} téléchargement(s).</p><Button className="mt-5 w-full" size="lg" variant="brand" disabled={busy} onClick={() => void download()}><Download className="mr-2 size-4" aria-hidden="true" />{busy ? "Préparation du fichier…" : "Télécharger le document"}</Button></>}
      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
    </section>}
    <Button asChild variant="link" className="mt-4"><Link to="/">Retour à Documenthèque</Link></Button>
  </main>;
}