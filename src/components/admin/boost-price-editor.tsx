"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Row = { type: string; priceAed: number; durationDays: number; isActive: boolean };

/** Edit one boost tier's price, duration and availability. Saved changes apply to new purchases only. */
export function BoostPriceEditor({ row }: { row: Row }) {
  const t = useTranslations("admin");
  const tp = useTranslations("promote");
  const router = useRouter();
  const [price, setPrice] = useState(String(row.priceAed));
  const [days, setDays] = useState(String(row.durationDays));
  const [active, setActive] = useState(row.isActive);
  const [busy, setBusy] = useState(false);

  const priceNum = Number(price);
  const daysNum = Number(days);
  const valid =
    Number.isInteger(priceNum) && priceNum >= 1 && Number.isInteger(daysNum) && daysNum >= 1;
  const dirty =
    priceNum !== row.priceAed || daysNum !== row.durationDays || active !== row.isActive;

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/commercial", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: row.type,
          priceAed: priceNum,
          durationDays: daysNum,
          isActive: active,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error?.message ?? t("errorGeneric"));
        return;
      }
      toast.success(t("boostPriceSaved"));
      router.refresh();
    } catch {
      toast.error(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  const id = `boost-${row.type}`;
  return (
    <li className="flex flex-wrap items-end gap-3 px-4 py-3">
      <p className="min-w-28 flex-1 font-medium">{tp(`types.${row.type}`)}</p>
      <div className="grid gap-1">
        <Label htmlFor={`${id}-price`} className="text-xs">
          {t("boostPrice")}
        </Label>
        <Input
          id={`${id}-price`}
          type="number"
          inputMode="numeric"
          min={1}
          className="w-28"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`${id}-days`} className="text-xs">
          {t("boostDays")}
        </Label>
        <Input
          id={`${id}-days`}
          type="number"
          inputMode="numeric"
          min={1}
          className="w-24"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
      </div>
      <label className="flex h-9 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
        />
        {t("boostOnSale")}
      </label>
      <Button size="sm" disabled={busy || !valid || !dirty} onClick={() => void save()}>
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {t("save")}
      </Button>
    </li>
  );
}
