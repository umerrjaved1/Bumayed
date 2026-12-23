"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { isArabic } from "@/lib/locale";
import { usePathname, useRouter } from "@/i18n/navigation";
import { startNavigationProgress } from "@/components/layout/navigation-progress";
import type {
  ListingQuery,
  VehicleCategoryCode,
} from "@/modules/listings/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMIRATES = ["AUH", "DXB", "SHJ", "AJM", "UAQ", "RAK", "FUJ"] as const;
const TRANSMISSIONS = ["automatic", "manual"] as const;
const FUEL_TYPES = ["petrol", "diesel", "hybrid", "electric"] as const;
const REGIONAL_SPECS = ["gcc", "american", "european", "japanese"] as const;
const MOTO_TYPES = [
  "sport",
  "cruiser",
  "touring",
  "adventure",
  "scooter",
] as const;
import {
  PLATE_CODES,
  plateCodeOptions,
  type PlateEmirate,
} from "@/modules/listings/plates";

import {
  ALL_MOBILE_PREFIXES,
  MOBILE_CLASSES,
  MOBILE_OPERATOR_CODES,
  MOBILE_PATTERNS,
  MOBILE_PLANS,
  MOBILE_RULES,
  operatorName,
  toDigits,
} from "@/modules/listings/mobile-numbers";

import {
  BATHROOM_FILTERS,
  BEDROOM_FILTERS,
  COMPLETION_STATUSES,
  FURNISHINGS,
  PROPERTY_TYPE_GROUPS,
  RENT_FREQUENCIES,
  areaUnitFor,
  type PropertyAmenity,
} from "@/modules/listings/property";

/** Amenities offered as quick filters (the most asked-for across the Gulf). */
const FILTER_AMENITIES: PropertyAmenity[] = [
  "maidRoom",
  "majlis",
  "privatePool",
  "sharedPool",
  "privateGarden",
  "balcony",
  "gym",
  "centralAc",
  "coveredParking",
  "seaView",
  "petsAllowed",
];

const ALL_PLATE_CODES = [...new Set(Object.values(PLATE_CODES).flat())];
const PLATE_TYPES = ["private", "motorcycle", "classic"] as const;
const PLATE_DIGITS = ["1", "2", "3", "4", "5"] as const;
const BOAT_TYPES = [
  "yacht",
  "fishing",
  "speedboat",
  "jetski",
  "sailboat",
] as const;

/** A catalog make and its models, for the make and model dropdowns. */
export type MakeOption = { name: string; models: string[] };

/** A region of the browsed country (empty when browsing the whole GCC). */
export type RegionOption = { code: string; nameEn: string; nameAr: string };

type FilterFormProps = {
  category: VehicleCategoryCode;
  makes: MakeOption[];
  regions?: RegionOption[];
  values: ListingQuery;
  onApplied?: () => void; // closes the mobile drawer
};

export function FilterForm({
  category,
  makes,
  regions = [],
  values,
  onApplied,
}: FilterFormProps) {
  const locale = useLocale();
  const t = useTranslations("filters");
  const tp = useTranslations("plates");
  const tpr = useTranslations("property");
  const tm = useTranslations("mobile");
  const te = useTranslations("emirates");
  const router = useRouter();
  const pathname = usePathname();

  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    keyword: values.keyword ?? "",
    make: values.make ?? "",
    model: values.model ?? "",
    priceMin: values.priceMin?.toString() ?? "",
    priceMax: values.priceMax?.toString() ?? "",
    yearMin: values.yearMin?.toString() ?? "",
    yearMax: values.yearMax?.toString() ?? "",
    mileageMax: values.mileageMax?.toString() ?? "",
    emirate: values.emirate ?? "",
    condition: values.condition ?? "",
    sellerType: values.sellerType ?? "",
    transmission: values.transmission ?? "",
    fuelType: values.fuelType ?? "",
    regionalSpec: values.regionalSpec ?? "",
    motoType: values.motoType ?? "",
    boatType: values.boatType ?? "",
    plateEmirate: values.plateEmirate ?? "",
    plateType: values.plateType ?? "",
    plateDigits: values.plateDigits ?? "",
    plateCode: values.plateCode ?? "",
    numberContains: values.numberContains ?? "",
    numberEnds: values.numberEnds ?? "",
    operator: values.operator ?? "",
    numberPrefix: values.numberPrefix ?? "",
    mobilePlan: values.mobilePlan ?? "",
    numberClass: values.numberClass ?? "",
    pattern: values.pattern ?? "",
    purpose: values.purpose ?? "",
    propertyType: values.propertyType ?? "",
    beds: values.beds ?? "",
    bathsMin: values.bathsMin?.toString() ?? "",
    areaMin: values.areaMin?.toString() ?? "",
    areaMax: values.areaMax?.toString() ?? "",
    furnishing: values.furnishing ?? "",
    completion: values.completion ?? "",
    rentFrequency: values.rentFrequency ?? "",
    amenities: (values.amenities ?? []).join(","),
  });
  const selectedAmenities = form.amenities ? form.amenities.split(",") : [];
  function toggleAmenity(a: string) {
    const next = selectedAmenities.includes(a)
      ? selectedAmenities.filter((x) => x !== a)
      : [...selectedAmenities, a];
    setForm((f) => ({ ...f, amenities: next.join(",") }));
  }

  function set(key: keyof typeof form) {
    return (value: string) => setForm((f) => ({ ...f, [key]: value }));
  }

  function apply(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(form)) {
      if (value) params.set(key, value);
    }
    if (values.sort !== "newest") params.set("sort", values.sort);
    keepCountry(params);
    startNavigationProgress();
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
    onApplied?.();
  }

  /** A ?country= in the address (for example "all") is part of what is being browsed. */
  function keepCountry(params: URLSearchParams) {
    const country = new URLSearchParams(window.location.search).get("country");
    if (country) params.set("country", country);
  }

  function reset() {
    startNavigationProgress();
    // Reset clears the filters but keeps the sort order the user picked.
    const params = new URLSearchParams();
    if (values.sort !== "newest") params.set("sort", values.sort);
    keepCountry(params);
    const qs = params.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname));
    onApplied?.();
  }

  const isPlates = category === "plates";
  const isProperty = category === "property";
  const isMobile = category === "mobile-numbers";
  // Operators and prefixes of the browsed country; everything for the whole GCC.
  const mobileRules = values.country ? MOBILE_RULES[values.country] : null;
  const areaUnit = tpr(`unit.${areaUnitFor(values.country)}`);
  const selectedModels =
    makes.find((m) => m.name.toLowerCase() === form.make.toLowerCase())
      ?.models ?? [];
  const hasMileage = category === "cars" || category === "motorcycles";

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      {isMobile && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {(["numberContains", "numberEnds"] as const).map((key) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`f-${key}`}>{tm(key)}</Label>
                <Input
                  id={`f-${key}`}
                  inputMode="numeric"
                  maxLength={15}
                  dir="ltr"
                  value={form[key]}
                  placeholder={key === "numberEnds" ? "7777" : "123"}
                  onChange={(e) => set(key)(toDigits(e.target.value))}
                />
              </div>
            ))}
          </div>
          <FilterSelect
            id="f-operator"
            label={tm("operator")}
            value={form.operator}
            anyLabel={t("any")}
            onChange={set("operator")}
            options={(mobileRules?.operators ?? MOBILE_OPERATOR_CODES).map(
              (v) => ({ value: v, label: operatorName(v, locale) }),
            )}
          />
          <div className="grid grid-cols-2 gap-2">
            <FilterSelect
              id="f-numberPrefix"
              label={tm("prefix")}
              value={form.numberPrefix}
              anyLabel={t("any")}
              onChange={set("numberPrefix")}
              options={(mobileRules?.prefixes ?? ALL_MOBILE_PREFIXES).map(
                (v) => ({ value: v, label: v }),
              )}
            />
            <FilterSelect
              id="f-mobilePlan"
              label={tm("planLabel")}
              value={form.mobilePlan}
              anyLabel={t("any")}
              onChange={set("mobilePlan")}
              options={MOBILE_PLANS.map((v) => ({
                value: v,
                label: tm(`plan.${v}`),
              }))}
            />
          </div>
          <FilterSelect
            id="f-numberClass"
            label={tm("classLabel")}
            value={form.numberClass}
            anyLabel={t("any")}
            onChange={set("numberClass")}
            options={MOBILE_CLASSES.map((v) => ({
              value: v,
              label: tm(`class.${v}`),
            }))}
          />
          <FilterSelect
            id="f-pattern"
            label={tm("patternLabel")}
            value={form.pattern}
            anyLabel={t("any")}
            onChange={set("pattern")}
            options={MOBILE_PATTERNS.map((v) => ({
              value: v,
              label: tm(`pattern.${v}`),
            }))}
          />
        </>
      )}

      {!isMobile && (
      <div className="space-y-1.5">
        <Label htmlFor="f-keyword">
          {isPlates
            ? tp("searchNumber")
            : isProperty
              ? tpr("searchLabel")
              : t("keyword")}
        </Label>
        <Input
          id="f-keyword"
          value={form.keyword}
          onChange={(e) => set("keyword")(e.target.value)}
          placeholder={
            isPlates
              ? tp("searchNumberPlaceholder")
              : isProperty
                ? tpr("searchPlaceholder")
                : t("keywordPlaceholder")
          }
          inputMode={isPlates ? "numeric" : undefined}
        />
      </div>
      )}

      {isPlates && (
        <>
          <FilterSelect
            id="f-plateEmirate"
            label={tp("emirate")}
            value={form.plateEmirate}
            anyLabel={t("allEmirates")}
            onChange={set("plateEmirate")}
            options={EMIRATES.map((c) => ({ value: c, label: te(c) }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <FilterSelect
              id="f-plateCode"
              label={tp("code")}
              value={form.plateCode}
              anyLabel={t("any")}
              onChange={set("plateCode")}
              options={(form.plateEmirate
                ? plateCodeOptions(form.plateEmirate as PlateEmirate, form.plateCode)
                : ALL_PLATE_CODES
              ).map((c) => ({ value: c, label: c }))}
            />
            <FilterSelect
              id="f-plateDigits"
              label={tp("digits")}
              value={form.plateDigits}
              anyLabel={t("any")}
              onChange={set("plateDigits")}
              options={PLATE_DIGITS.map((d) => ({
                value: d,
                label: tp("digitsCount", { count: Number(d) }),
              }))}
            />
          </div>
          <FilterSelect
            id="f-plateType"
            label={tp("typeLabel")}
            value={form.plateType}
            anyLabel={t("any")}
            onChange={set("plateType")}
            options={PLATE_TYPES.map((v) => ({
              value: v,
              label: tp(`type.${v}`),
            }))}
          />
        </>
      )}

      {isProperty && (
        <>
          <div
            role="radiogroup"
            aria-label={tpr("purposeLabel")}
            className="grid grid-cols-3 gap-1 rounded-lg border p-1"
          >
            {(["", "sale", "rent"] as const).map((v) => (
              <button
                key={v || "any"}
                type="button"
                role="radio"
                aria-checked={form.purpose === v}
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    purpose: v,
                    // Off-plan is a sale thing, rent frequency a rental thing.
                    completion: v === "rent" ? "" : f.completion,
                    rentFrequency: v === "sale" ? "" : f.rentFrequency,
                  }))
                }
                className={
                  form.purpose === v
                    ? "h-8 rounded-md bg-primary text-sm font-semibold text-primary-foreground"
                    : "h-8 rounded-md text-sm font-medium text-muted-foreground hover:bg-muted"
                }
              >
                {v === "" ? t("any") : tpr(`purposeShort.${v}`)}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-propertyType">{tpr("typeLabel")}</Label>
            <Select
              value={form.propertyType}
              onValueChange={(v) => set("propertyType")(v ?? "")}
            >
              <SelectTrigger id="f-propertyType" className="w-full">
                <SelectValue placeholder={tpr("allTypes")}>
                  {(v: string) => (v ? tpr(`type.${v}`) : tpr("allTypes"))}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{tpr("allTypes")}</SelectItem>
                {Object.entries(PROPERTY_TYPE_GROUPS).map(([group, types]) => (
                  <SelectGroup key={group}>
                    <SelectLabel>{tpr(`typeGroup.${group}`)}</SelectLabel>
                    {types.map((v) => (
                      <SelectItem key={v} value={v}>
                        {tpr(`type.${v}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FilterSelect
              id="f-beds"
              label={tpr("bedrooms")}
              value={form.beds}
              anyLabel={t("any")}
              onChange={set("beds")}
              options={BEDROOM_FILTERS.map((v) => ({
                value: v,
                label:
                  v === "0"
                    ? tpr("studio")
                    : v === "7"
                      ? tpr("sevenPlus")
                      : v,
              }))}
            />
            <FilterSelect
              id="f-bathsMin"
              label={tpr("bathrooms")}
              value={form.bathsMin}
              anyLabel={t("any")}
              onChange={set("bathsMin")}
              options={BATHROOM_FILTERS.map((v) => ({
                value: v,
                label: `${v}+`,
              }))}
            />
          </div>
        </>
      )}

      {makes.length > 0 && (
        <>
          <FilterSelect
            id="f-make"
            label={t("make")}
            value={form.make}
            anyLabel={t("allMakes")}
            // A new make has different models, so the model choice is cleared.
            onChange={(v) => setForm((f) => ({ ...f, make: v, model: "" }))}
            options={makes.map((m) => ({ value: m.name, label: m.name }))}
          />
          {selectedModels.length > 0 && (
            <FilterSelect
              id="f-model"
              label={t("model")}
              value={form.model}
              anyLabel={t("allModels")}
              onChange={set("model")}
              options={selectedModels.map((m) => ({ value: m, label: m }))}
            />
          )}
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="f-priceMin">
            {t("priceMinLabel")} ({values.currency})
          </Label>
          <Input
            id="f-priceMin"
            inputMode="numeric"
            maxLength={10}
            value={form.priceMin}
            onChange={(e) => set("priceMin")(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-priceMax">
            {t("priceMaxLabel")} ({values.currency})
          </Label>
          <Input
            id="f-priceMax"
            inputMode="numeric"
            maxLength={10}
            value={form.priceMax}
            onChange={(e) => set("priceMax")(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        {isProperty && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="f-areaMin">
                {tpr("areaMin")} ({areaUnit})
              </Label>
              <Input
                id="f-areaMin"
                inputMode="numeric"
                maxLength={9}
                value={form.areaMin}
                onChange={(e) =>
                  set("areaMin")(e.target.value.replace(/\D/g, ""))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-areaMax">
                {tpr("areaMax")} ({areaUnit})
              </Label>
              <Input
                id="f-areaMax"
                inputMode="numeric"
                maxLength={9}
                value={form.areaMax}
                onChange={(e) =>
                  set("areaMax")(e.target.value.replace(/\D/g, ""))
                }
              />
            </div>
          </>
        )}
        {!isPlates && !isProperty && !isMobile && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="f-yearMin">{t("yearMin")}</Label>
              <Input
                id="f-yearMin"
                inputMode="numeric"
                value={form.yearMin}
                onChange={(e) =>
                  set("yearMin")(e.target.value.replace(/\D/g, ""))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-yearMax">{t("yearMax")}</Label>
              <Input
                id="f-yearMax"
                inputMode="numeric"
                value={form.yearMax}
                onChange={(e) =>
                  set("yearMax")(e.target.value.replace(/\D/g, ""))
                }
              />
            </div>
          </>
        )}
      </div>

      {hasMileage && (
        <div className="space-y-1.5">
          <Label htmlFor="f-mileageMax">{t("mileageMax")}</Label>
          <Input
            id="f-mileageMax"
            inputMode="numeric"
            value={form.mileageMax}
            onChange={(e) =>
              set("mileageMax")(e.target.value.replace(/\D/g, ""))
            }
          />
        </div>
      )}

      {!isPlates && !isMobile && (
        <>
          {regions.length > 0 && (
            <FilterSelect
              id="f-emirate"
              label={values.country === "AE" ? t("emirate") : t("region")}
              value={form.emirate}
              anyLabel={
                values.country === "AE" ? t("allEmirates") : t("allRegions")
              }
              onChange={set("emirate")}
              options={regions.map((r) => ({
                value: r.code,
                label: isArabic(locale) ? r.nameAr : r.nameEn,
              }))}
            />
          )}

          {!isProperty && (
            <FilterSelect
              id="f-condition"
              label={t("condition")}
              value={form.condition}
              anyLabel={t("any")}
              onChange={set("condition")}
              options={[
                { value: "new", label: t("new") },
                { value: "used", label: t("used") },
              ]}
            />
          )}
        </>
      )}

      {isProperty && (
        <>
          <FilterSelect
            id="f-furnishing"
            label={tpr("furnishingLabel")}
            value={form.furnishing}
            anyLabel={t("any")}
            onChange={set("furnishing")}
            options={FURNISHINGS.map((v) => ({
              value: v,
              label: tpr(`furnishing.${v}`),
            }))}
          />
          {form.purpose !== "rent" && (
            <FilterSelect
              id="f-completion"
              label={tpr("completionLabel")}
              value={form.completion}
              anyLabel={t("any")}
              onChange={set("completion")}
              options={COMPLETION_STATUSES.map((v) => ({
                value: v,
                label: tpr(`completion.${v}`),
              }))}
            />
          )}
          {form.purpose !== "sale" && (
            <FilterSelect
              id="f-rentFrequency"
              label={tpr("rentFrequencyLabel")}
              value={form.rentFrequency}
              anyLabel={t("any")}
              onChange={set("rentFrequency")}
              options={RENT_FREQUENCIES.map((v) => ({
                value: v,
                label: tpr(`rentFrequency.${v}`),
              }))}
            />
          )}
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-sm font-medium">
              {tpr("amenitiesLabel")}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {FILTER_AMENITIES.map((a) => {
                const on = selectedAmenities.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleAmenity(a)}
                    className={
                      on
                        ? "h-8 rounded-full border border-primary bg-primary/10 px-3 text-xs font-semibold text-primary"
                        : "h-8 rounded-full border px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
                    }
                  >
                    {tpr(`amenity.${a}`)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </>
      )}

      <FilterSelect
        id="f-sellerType"
        label={t("sellerType")}
        value={form.sellerType}
        anyLabel={t("any")}
        onChange={set("sellerType")}
        options={[
          { value: "individual", label: t("individual") },
          { value: "dealer", label: t("dealer") },
        ]}
      />

      {category === "cars" && (
        <>
          <Separator className="my-1" />
          <FilterSelect
            id="f-transmission"
            label={t("transmission")}
            value={form.transmission}
            anyLabel={t("any")}
            onChange={set("transmission")}
            options={TRANSMISSIONS.map((v) => ({ value: v, label: t(v) }))}
          />
          <FilterSelect
            id="f-fuelType"
            label={t("fuelType")}
            value={form.fuelType}
            anyLabel={t("any")}
            onChange={set("fuelType")}
            options={FUEL_TYPES.map((v) => ({ value: v, label: t(v) }))}
          />
          <FilterSelect
            id="f-regionalSpec"
            label={t("regionalSpec")}
            value={form.regionalSpec}
            anyLabel={t("any")}
            onChange={set("regionalSpec")}
            options={REGIONAL_SPECS.map((v) => ({ value: v, label: t(v) }))}
          />
        </>
      )}

      {category === "motorcycles" && (
        <FilterSelect
          id="f-motoType"
          label={t("motoType")}
          value={form.motoType}
          anyLabel={t("any")}
          onChange={set("motoType")}
          options={MOTO_TYPES.map((v) => ({ value: v, label: t(v) }))}
        />
      )}

      {category === "boats" && (
        <FilterSelect
          id="f-boatType"
          label={t("boatType")}
          value={form.boatType}
          anyLabel={t("any")}
          onChange={set("boatType")}
          options={BOAT_TYPES.map((v) => ({ value: v, label: t(v) }))}
        />
      )}

      <div className="flex gap-2 pt-2 max-lg:sticky max-lg:bottom-0 max-lg:-mx-4 max-lg:border-t max-lg:bg-popover max-lg:px-4 max-lg:py-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button
          type="submit"
          size="lg"
          className="flex-1 max-lg:h-11"
          disabled={pending}
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {t("apply")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="max-lg:h-11"
          onClick={reset}
          disabled={pending}
        >
          {t("reset")}
        </Button>
      </div>
    </form>
  );
}

function FilterSelect({
  id,
  label,
  value,
  anyLabel,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  anyLabel: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={(v) => onChange(v ?? "")}>
        <SelectTrigger id={id} className="w-full">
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
    </div>
  );
}
