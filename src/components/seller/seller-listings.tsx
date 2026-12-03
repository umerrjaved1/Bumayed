"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PriceDisplay } from "@/components/shared/price-display";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Eye,
  Heart,
  Megaphone,
  MessageCircle,
  Phone,
  Plus,
  Share2,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import type { ListingPublicDto } from "@/modules/listings/types";

/** A row of My listings: the public ad plus what only its owner sees. */
type SellerRow = ListingPublicDto & {
  status: string;
  rejectionReason: string | null;
  actions: ("submit" | "pause" | "reactivate" | "renew" | "sold" | "remove")[];
  editable: boolean;
  stats: {
    views: number;
    calls: number;
    whatsapp: number;
    shares: number;
    saves: number;
  };
};

const STATUS_TONE: Record<
  string,
  "success" | "warning" | "destructive" | "secondary"
> = {
  ACTIVE: "success",
  PENDING: "warning",
  REJECTED: "destructive",
  REMOVED: "destructive",
};

const TABS = [
  "ALL",
  "DRAFT",
  "PENDING",
  "ACTIVE",
  "REJECTED",
  "PAUSED",
  "SOLD",
  "EXPIRED",
] as const;

export function SellerListings() {
  const t = useTranslations("sellerListings");
  const td = useTranslations("dashboard");
  const tn = useTranslations("nav");
  const [tab, setTab] = useState<(typeof TABS)[number]>("ALL");
  const [items, setItems] = useState<SellerRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(
    (status: (typeof TABS)[number]) => {
      startTransition(async () => {
        setError(null);
        try {
          const q = status === "ALL" ? "" : `?status=${status}`;
          const res = await fetch(`/api/seller/listings${q}`);
          const data = await res.json();
          if (!res.ok) {
            setError(data?.error?.message ?? t("error"));
            setItems([]);
            return;
          }
          setItems(data.items ?? []);
        } catch {
          setError(t("error"));
          setItems([]);
        }
      });
    },
    [t],
  );

  // Initial load runs on the client only; tab changes call load() directly.
  useEffect(() => {
    load("ALL");
  }, [load]);

  async function act(id: string, action: string) {
    setError(null);
    const res = await fetch(`/api/seller/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error?.message ?? t("error"));
      return;
    }
    load(tab);
  }

  return (
    <div>
      <PageHeader
        title={t("title")}
        breadcrumb={[
          { label: td("title"), href: "/dashboard" },
          { label: t("title") },
        ]}
        actions={
          <Button
            variant="accent"
            size="lg"
            render={<Link href="/dashboard/listings/new" />}
          >
            <Plus className="size-4" strokeWidth={2.5} aria-hidden />
            {t("new")}
          </Button>
        }
      >
        <div
          role="tablist"
          aria-label={t("title")}
          className="-mx-4 scrollbar-none overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <div className="flex min-w-max gap-1 border-b">
            {TABS.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={tab === s}
                onClick={() => {
                  setTab(s);
                  load(s);
                }}
                className={
                  tab === s
                    ? "-mb-px h-11 border-b-2 border-accent px-3 text-sm font-semibold text-foreground"
                    : "-mb-px h-11 border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                }
              >
                {t(`tabs.${s}`)}
              </button>
            ))}
          </div>
        </div>
      </PageHeader>

      <div className="container-page py-6 sm:py-8">
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {pending && items === null && (
          <ul className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <li
                key={i}
                className="h-24 animate-pulse rounded-xl border bg-muted/60"
              />
            ))}
          </ul>
        )}

        <ul className="space-y-3">
          {(items ?? []).map((l) => (
            <li
              key={l.id}
              className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-semibold">{l.title}</p>
                  <Badge variant={STATUS_TONE[l.status] ?? "secondary"}>
                    {t(`tabs.${l.status}` as "tabs.ALL")}
                  </Badge>
                  <Badge variant="secondary">{tn(l.category as "cars")}</Badge>
                </div>
                <PriceDisplay
                  amount={l.price}
                  currency={l.currency}
                  className="mt-1 block font-heading text-base font-bold text-primary"
                />
                <ul
                  aria-label={t("statsLabel")}
                  className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums"
                >
                  {(
                    [
                      [Eye, "statViews", l.stats.views],
                      [Phone, "statCalls", l.stats.calls],
                      [MessageCircle, "statWhatsapp", l.stats.whatsapp],
                      [Share2, "statShares", l.stats.shares],
                      [Heart, "statSaves", l.stats.saves],
                    ] as const
                  ).map(([Icon, key, value]) => (
                    <li key={key} className="inline-flex items-center gap-1">
                      <Icon className="size-3.5" aria-hidden />
                      {t(key, { count: value })}
                    </li>
                  ))}
                </ul>
                {l.status === "REJECTED" && (
                  <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
                    <p className="font-semibold text-destructive">
                      {t("rejectedReasonLabel")}
                    </p>
                    <p className="mt-0.5 text-foreground">
                      {l.rejectionReason || t("rejectedNoReason")}
                    </p>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2 lg:max-w-md lg:justify-end">
                {l.editable && (
                  <Button
                    size="sm"
                    variant={l.status === "REJECTED" ? "accent" : "default"}
                    render={<Link href={`/dashboard/listings/${l.id}/edit`} />}
                  >
                    {l.status === "REJECTED" ? t("editResubmit") : t("edit")}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href={`/listings/${l.slug}`} />}
                >
                  {t("view")}
                </Button>
                {l.status === "ACTIVE" && (
                  <Button
                    size="sm"
                    variant="outline"
                    render={
                      <Link href={`/dashboard/listings/${l.id}/promote`} />
                    }
                  >
                    {t("promote")}
                  </Button>
                )}
                {(
                  [
                    ["submit", "actions.submit"],
                    ["pause", "actions.pause"],
                    ["reactivate", "actions.reactivate"],
                    ["renew", "actions.renew"],
                    ["sold", "actions.sold"],
                    ["remove", "actions.remove"],
                  ] as const
                )
                  .filter(([action]) => l.actions.includes(action))
                  .map(([action, label]) => (
                    <Button
                      key={action}
                      size="sm"
                      variant={action === "remove" ? "destructive" : "outline"}
                      disabled={pending}
                      onClick={() => act(l.id, action)}
                    >
                      {t(label)}
                    </Button>
                  ))}
              </div>
            </li>
          ))}
        </ul>

        {!pending && items?.length === 0 && (
          <EmptyState
            icon={Megaphone}
            title={td("listingsEmptyTitle")}
            body={td("listingsEmptyBody")}
            actionLabel={td("postAd")}
            actionHref="/dashboard/listings/new"
          />
        )}
      </div>
    </div>
  );
}
