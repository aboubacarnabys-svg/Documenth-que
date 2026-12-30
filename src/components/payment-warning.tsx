import { ShieldAlert } from "lucide-react";

export function PaymentWarning({ className = "" }: { className?: string }) {
  return (
    <div
      role="note"
      className={`flex gap-3 rounded-xl border border-warning-foreground/25 bg-warning-soft p-4 text-sm text-warning-foreground ${className}`}
    >
      <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p>
        <strong>Important :</strong> une capture d'écran ou une référence seule ne prouve pas le
        paiement. Aucun document n'est livré avant que l'administrateur ait réellement vérifié
        l'encaissement dans son compte Orange Money. Ce site n'effectue aucun paiement
        automatique.
      </p>
    </div>
  );
}