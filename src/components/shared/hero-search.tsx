"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Minus, Plus, Search } from "lucide-react";
import { isArabic } from "@/lib/locale";
import { useRouter } from "@/i18n/navigation";
import type { VehicleCategoryCode } from "@/modules/listings/types";
import { startNavigationProgress } from "@/components/layout/navigation-progress";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Category = VehicleCategoryCode;
type Makes = { name: string; models: string[] }[];

const EMPTY = {
  make: "",
  model: "",
  priceMax: "",
  emirate: "",
  keyword: "",
  yearMin: "",
  mileageMax: "",
};

/** The search panel under the home hero: labelled fields, more behind "Advanced". */
export function HeroSearch({
  categories,
  makes,
  regions,
  country,
  currency,
  advancedLabel,
}: {
  categories: Category[];
  /** Makes per category; plates and property have none. */
  makes: Partial<Record<Category, Makes>>;
  regions: { code: string; nameEn: string; nameAr: string }[];
  country?: string;
  currency: string;
  advancedLabel: string;
}) {
  const locale = useLocale();
  const t = useTranslations("common");
  const tf = useTranslations("filters");
  const tn = useTranslations("nav");
  const isMobile = (c: Category) => c === "mobile-numbers";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [category, setCategory] = useState<Category>("cars");
  const [form, setForm] = useState(EMPTY);
  const [advanced, setAdvanced] = useState(false);

  const categoryMakes = makes[category] ?? [];
  const hasMakes = categoryMakes.length > 0;
  const models = categoryMakes.find((m) => m.name === form.make)?.models ?? [];
  const hasMileage = category === "cars" || category === "motorcycles";
  const regionOptions = regions.map((r) => ({
    value: r.code,
    label: isArabic(locale) ? r.nameAr : r.nameEn,
  }));

  function set(key: keyof typeof EMPTY) {
    return (value: string) => setForm((f) => ({ ...f, [key]: value }));
  }
  const digits = (key: "priceMax" | "yearMin" | "mileageMax") => (v: string) =>
    set(key)(v.replace(/\D/g, ""));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Only send what the chosen category shows; hidden fields stay out of the URL.
    const keys: (keyof typeof EMPTY)[] = ["emirate"];
    if (hasMakes) {
      keys.push("make", "model", "priceMax");
      if (advanced) keys.push("keyword", "yearMin");
      if (advanced && hasMileage) keys.push("mileageMax");
    } else {
      keys.push("keyword");
      if (category === "property") keys.push("priceMax");
    }
    const params = new URLSearchParams();
    for (const key of keys) {
      const value = form[key].trim();
      if (value) params.set(key, value);
    }
    const qs = params.toString();
    startNavigationProgress();
    startTransition(() =>
      router.push(qs ? `/${category}?${qs}` : `/${category}`),
    );
  }

  const keywordField = (
    <Field
      id="h-keyword"
      label={isMobile(category) ? tn("mobile-numbers") : tf("keyword")}
    >
      <Input
        id="h-keyword"
        value={form.keyword}
        onChange={(e) => set("keyword")(e.target.value)}
        enterKeyHint="search"
        inputMode={isMobile(category) ? "numeric" : undefined}
        className="h-11"
      />
    </Field>
  );
  const priceField = (
    <Field id="h-priceMax" label={`${tf("priceMaxLabel")} (${currency})`}>
      <Input
        id="h-priceMax"
        inputMode="numeric"
        maxLength={10}
        value={form.priceMax}
        onChange={(e) => digits("priceMax")(e.target.value)}
        className="h-11"
      />
    </Field>
  );

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border bg-card p-4 text-card-foreground shadow-overlay sm:p-5"
    >
      <div
        role="radiogroup"
        aria-label={t("search")}
        className="mb-4 scrollbar-none flex overflow-x-auto border-b"
      >
        {categories.map((c) => {
          const Icon = CATEGORY_ICONS[c];
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={category === c}
              onClick={() => {
                setCategory(c);
                // Makes differ by category.
                setForm((f) => ({ ...f, make: "", model: "" }));
              }}
              className={`inline-flex h-11 min-w-fit flex-1 items-center justify-center gap-2 border-b-2 px-2.5 text-[0.8125rem] font-semibold whitespace-nowrap transition-colors sm:text-sm ${
                category === c
                  ? "border-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="hidden size-4 sm:block" aria-hidden />
              {tn(c)}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
        {hasMakes ? (
          <>
            <PickField
              id="h-make"
              label={tf("make")}
              value={form.make}
              anyLabel={tf("allMakes")}
              onChange={(v) => setForm((f) => ({ ...f, make: v, model: "" }))}
              options={categoryMakes.map((m) => ({
                value: m.name,
                label: m.name,
              }))}
            />
            <PickField
              id="h-model"
              label={tf("model")}
              value={form.model}
              anyLabel={tf("allModels")}
              onChange={set("model")}
              disabled={models.length === 0}
              options={models.map((m) => ({ value: m, label: m }))}
            />
            {priceField}
          </>
        ) : (
          <>
            {keywordField}
            {category === "property" && priceField}
          </>
        )}
        {regionOptions.length > 0 && (
          <PickField
            id="h-emirate"
            label={country === "AE" ? tf("emirate") : tf("region")}
            value={form.emirate}
            anyLabel={country === "AE" ? t("allEmirates") : t("allRegions")}
            onChange={set("emirate")}
            options={regionOptions}
          />
        )}
        <Button
          type="submit"
          variant="accent"
          size="xl"
          className="col-span-2 h-11 self-end lg:col-span-1"
          disabled={pending}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Search className="size-4" aria-hidden />
          )}
          {t("search")}
        </Button>
      </div>

      {hasMakes && (
        <>
          {advanced && (
            <div
              id="h-advanced"
              className="mt-3 grid gap-3 sm:grid-cols-3"
            >
              {keywordField}
              <Field id="h-yearMin" label={tf("yearMin")}>
                <Input
                  id="h-yearMin"
                  inputMode="numeric"
                  maxLength={4}
                  value={form.yearMin}
                  onChange={(e) => digits("yearMin")(e.target.value)}
                  className="h-11"
                />
              </Field>
              {hasMileage && (
                <Field id="h-mileageMax" label={tf("mileageMax")}>
                  <Input
                    id="h-mileageMax"
                    inputMode="numeric"
                    maxLength={7}
                    value={form.mileageMax}
                    onChange={(e) => digits("mileageMax")(e.target.value)}
                    className="h-11"
                  />
                </Field>
              )}
            </div>
          )}
          <button
            type="button"
            aria-expanded={advanced}
            aria-controls={advanced ? "h-advanced" : undefined}
            onClick={() => setAdvanced((a) => !a)}
            className="mt-3 inline-flex h-9 items-center gap-2 text-sm font-semibold"
          >
            {advanced ? (
              <Minus className="size-4" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            {advancedLabel}
          </button>
        </>
      )}
    </form>
  );
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function PickField({
  id,
  label,
  value,
  anyLabel,
  options,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  anyLabel: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <Field id={id} label={label}>
      <Select
        value={value}
        onValueChange={(v) => onChange(v ?? "")}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full data-[size=default]:h-11">
          <SelectValue placeholder={anyLabel}>
            {(v: string) =>
              options.find((o) => o.value === v)?.label ?? anyLabel
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">{anyLabel}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
