"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleAlert, Loader2, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { appLocale } from "@/lib/locale";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { PriceDisplay } from "@/components/shared/price-display";

type Status = "INITIATED" | "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "REFUNDED";

const POLL_MS = 2000;
const POLL_TRIES = 30;

const KNOWN_ERRORS = new Set([
  "PAYMENTS_UNAVAILABLE",
  "PAYMENT_CLOSED",
  "PROVIDER_ERROR",
  "NOT_FOUND",
]);

/**
 * Pay button, the wait after coming back from the provider, and the final
 * result. The page never decides a payment went through: it only reads the
 * status that the provider's signed webhook wrote.
 */
export function CheckoutPanel({
  paymentId,
  initialStatus,
  amountAed,
  sandbox,
  returning,
  cancelledOnProvider,
  retryHref,
}: {
  paymentId: string;
  initialStatus: Status;
  amountAed: number;
  sandbox: boolean;
  returning: boolean;
  cancelledOnProvider: boolean;
  retryHref: string;
}) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState<Status>(initialStatus);
  const [busy, setBusy] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const open = status === "INITIATED" || status === "PENDING";
  const waiting = open && returning && !timedOut;
  const tries = useRef(0);

  // Back from the provider: wait for the webhook to confirm.
  useEffect(() => {
    if (!waiting) return;
    let stopped = false;
    const timer = setInterval(async () => {
      tries.current += 1;
      try {
        const res = await fetch(`/api/payments/${paymentId}`, { cache: "no-store" });
        if (res.ok) {
          const body = (await res.json()) as { status: Status };
          if (!stopped && body.status !== "INITIATED" && body.status !== "PENDING") {
            setStatus(body.status);
            router.refresh();
            return;
          }
        }
      } catch {
        /* keep trying */
      }
      if (tries.current >= POLL_TRIES && !stopped) setTimedOut(true);
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [waiting, paymentId, router]);

  async function pay() {
    setBusy(true);
    try {
      const res = await fetch(`/api/payments/${paymentId}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: appLocale(locale) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = body?.error?.code;
        toast.error(KNOWN_ERRORS.has(code) ? t(`errors.${code}`) : t("errors.generic"));
        return;
      }
      if (body.url) {
        window.location.assign(body.url);
        return; // leave the button disabled while the browser navigates
      }
    } catch {
      toast.error(t("errors.generic"));
    }
    setBusy(false);
  }

  async function simulate(outcome: "success" | "fail" | "cancel" | "refund") {
    setBusy(true);
    try {
      const res = await fetch("/api/payments/sandbox/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, outcome }),
      });
      if (!res.ok) {
        toast.error(t("errors.generic"));
        return;
      }
      const statusRes = await fetch(`/api/payments/${paymentId}`, { cache: "no-store" });
      if (statusRes.ok) setStatus(((await statusRes.json()) as { status: Status }).status);
      router.refresh();
    } catch {
      toast.error(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  if (status === "SUCCEEDED") {
    return (
      <div role="status" className="rounded-2xl border border-success/40 bg-success/10 p-5">
        <p className="flex items-center gap-2 font-heading text-lg font-bold text-success">
          <CheckCircle2 className="size-5" aria-hidden /> {t("paidTitle")}
        </p>
        <p className="mt-1 text-sm">{t("paidBody")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button render={<Link href="/dashboard/listings" />}>{t("viewAds")}</Button>
          <Button variant="outline" render={<Link href="/dashboard/payments" />}>
            {t("viewPayments")}
          </Button>
        </div>
      </div>
    );
  }

  if (!open) {
    const key = status === "FAILED" ? "failed" : status === "REFUNDED" ? "refunded" : "cancelled";
    return (
      <div role="status" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
        <p className="flex items-center gap-2 font-heading text-lg font-bold text-destructive">
          <CircleAlert className="size-5" aria-hidden /> {t(`${key}Title`)}
        </p>
        <p className="mt-1 text-sm">{t(`${key}Body`)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {status !== "REFUNDED" && <Button render={<Link href={retryHref} />}>{t("tryAgain")}</Button>}
          <Button variant="outline" render={<Link href="/dashboard/payments" />}>
            {t("viewPayments")}
          </Button>
        </div>
      </div>
    );
  }

  if (waiting) {
    return (
      <div role="status" aria-live="polite" className="rounded-2xl border bg-card p-5">
        <p className="flex items-center gap-2 font-heading text-lg font-bold">
          <Loader2 className="size-5 animate-spin" aria-hidden /> {t("confirmingTitle")}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{t("confirmingBody")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {timedOut && (
        <div role="status" className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <p className="font-semibold">{t("slowTitle")}</p>
          <p className="mt-1 text-muted-foreground">{t("slowBody")}</p>
        </div>
      )}
      {cancelledOnProvider && !timedOut && (
        <p role="status" className="rounded-xl border bg-surface p-3 text-sm text-muted-foreground">
          {t("leftProvider")}
        </p>
      )}

      {sandbox ? (
        <div className="rounded-2xl border border-dashed border-warning bg-warning/5 p-5">
          <p className="font-semibold">{t("sandboxTitle")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t("sandboxBody")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void simulate("success")}>
              {t("success")}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => void simulate("fail")}>
              {t("fail")}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => void simulate("cancel")}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <Button size="lg" className="w-full" disabled={busy} onClick={() => void pay()}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Lock className="size-4" aria-hidden />
            )}
            {t("payButton")}
            <PriceDisplay amount={amountAed} currency="AED" className="text-inherit" />
          </Button>
          <p className="text-center text-xs text-muted-foreground">{t("secureNote")}</p>
        </>
      )}
    </div>
  );
}
