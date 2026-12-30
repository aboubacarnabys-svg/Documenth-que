import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { DocumentCover } from "@/components/document-card";
import { OrderDialog } from "@/components/order-dialog";
import { PaymentWarning } from "@/components/payment-warning";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { SiteLayout } from "@/components/site-layout";
import { Badge } from "@/components/ui/badge";
import { formatGNF, whatsappUrl } from "@/lib/format";
import { orderBlockReason } from "@/lib/order-rules";
import { documentQuery, siteQuery } from "@/lib/queries";

export const Route = createFileRoute("/documents/$id")({
  loader: async ({ context, params }) => {
    const [, doc] = await Promise.all([
      context.queryClient.ensureQueryData(siteQuery),
      context.queryClient.ensureQueryData(documentQuery(params.id)),
    ]);
    if (!doc) throw notFound();
    return { title: doc.title, description: doc.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — Documenthèque` : "Document — Documenthèque";
    const description = loaderData?.description || "Document disponible sur Documenthèque.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { name: "twitter:card", content: "summary" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: DocumentPage,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <SiteLayout>
      <RouteNotFound />
    </SiteLayout>
  ),
});

function DocumentPage() {
  const { id } = Route.useParams();
  const { data: site } = useSuspenseQuery(siteQuery);
  const { data: doc } = useSuspenseQuery(documentQuery(id));
  if (!doc) return <RouteNotFound />;
  const blocked = orderBlockReason(doc);

  return (
    <SiteLayout>
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Link to="/catalogue" className="text-sm font-semibold text-primary underline">
          ← Retour au catalogue
        </Link>
        <div className="mt-5 grid gap-8 md:grid-cols-[280px_minmax(0,1fr)]">
          <DocumentCover doc={doc} priority className="mx-auto max-w-[280px]" />
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              {doc.isExample ? (
                <Badge className="bg-warning-soft text-warning-foreground hover:bg-warning-soft">
                  Exemple
                </Badge>
              ) : null}
              {doc.type ? <Badge>{doc.type}</Badge> : null}
              {doc.subject ? <Badge variant="secondary">{doc.subject}</Badge> : null}
              {doc.level ? <Badge variant="outline">{doc.level}</Badge> : null}
            </div>
            <h1 className="mt-3 text-3xl font-extrabold leading-tight">{doc.title}</h1>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Matière</dt>
                <dd className="font-semibold">{doc.subject ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Niveau</dt>
                <dd className="font-semibold">{doc.level ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Type</dt>
                <dd className="font-semibold">{doc.type ?? "—"}</dd>
              </div>
            </dl>
            <p className="mt-5 whitespace-pre-line text-base leading-relaxed">
              {doc.description || "Aucune description pour le moment."}
            </p>
            <p className="mt-6 text-3xl font-extrabold text-primary">{formatGNF(doc.priceGnf)}</p>
            <div className="mt-4">
              {blocked ? (
                <p className="rounded-xl bg-warning-soft p-4 text-sm font-medium text-warning-foreground">
                  {blocked}
                  {doc.isExample ? null : (
                    <>
                      {" "}
                      <a
                        className="underline"
                        href={whatsappUrl(site.settings.whatsappNumber, `Bonjour Documenthèque, quand le document « ${doc.title} » sera-t-il disponible ?`)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Demandez-le-nous sur WhatsApp.
                      </a>
                    </>
                  )}
                </p>
              ) : (
                <OrderDialog doc={doc} whatsappNumber={site.settings.whatsappNumber} />
              )}
            </div>
            <PaymentWarning className="mt-6" />
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}