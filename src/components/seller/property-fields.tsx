"use client";

import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AREA_UNITS,
  CHEQUE_OPTIONS,
  COMPLETION_STATUSES,
  DEVELOPER_MAX,
  FURNISHINGS,
  OWNERSHIP_TYPES,
  PAYMENT_PLAN_MAX,
  PROPERTY_AMENITIES,
  PROPERTY_TYPE_GROUPS,
  RENT_FREQUENCIES,
  amenitySpecKey,
  areaUnitFor,
  hasFloorLevel,
  hasFurnishing,
  hasPlot,
  hasRooms,
  isPropertyPurpose,
  isPropertyType,
  permitAuthorityFor,
  type AreaUnit,
  type PropertyAmenity,
  type PropertyIssue,
  type PropertyPurpose,
  type PropertyType,
} from "@/modules/listings/property";

/** What the property inputs hold while the seller types (numbers as text). */
export type PropertyFormState = {
  purpose: PropertyPurpose;
  type: PropertyType;
  bedrooms: string;
  bathrooms: string;
  areaValue: string;
  areaUnit: AreaUnit;
  plotValue: string;
  furnishing: string;
  completionStatus: string;
  handoverYear: string;
  paymentPlan: string;
  developer: string;
  ownership: string;
  rentFrequency: string;
  cheques: string;
  securityDeposit: string;
  billsIncluded: boolean;
  parkingSpaces: string;
  floorLevel: string;
  totalFloors: string;
  permitNumber: string;
  brokerBrn: string;
  companyName: string;
  companyOrn: string;
  amenities: PropertyAmenity[];
};

const str = (v: unknown) =>
  typeof v === "number" ? String(v) : typeof v === "string" ? v : "";

/** Form state from stored specs (editing) or sensible Gulf defaults (new ad). */
export function initialPropertyForm(
  specs: Record<string, string | number | boolean> | undefined,
  country: string,
  /** The verified company's name, used until the seller types another. */
  defaultCompany = "",
): PropertyFormState {
  const s = specs ?? {};
  return {
    purpose: isPropertyPurpose(s.propertyPurpose) ? s.propertyPurpose : "rent",
    type: isPropertyType(s.propertyType) ? s.propertyType : "apartment",
    bedrooms: str(s.bedrooms),
    bathrooms: str(s.bathrooms),
    areaValue: str(s.areaValue),
    areaUnit:
      s.areaUnit === "sqft" || s.areaUnit === "sqm"
        ? s.areaUnit
        : areaUnitFor(country),
    plotValue: str(s.plotValue),
    furnishing: str(s.furnishing) || "unfurnished",
    completionStatus: str(s.completionStatus) || "ready",
    handoverYear: str(s.handoverYear),
    paymentPlan: str(s.paymentPlan),
    developer: str(s.developer),
    ownership: str(s.ownership),
    rentFrequency: str(s.rentFrequency) || "yearly",
    cheques: str(s.cheques),
    securityDeposit: str(s.securityDeposit),
    billsIncluded: s.billsIncluded === true,
    parkingSpaces: str(s.parkingSpaces),
    floorLevel: str(s.floorLevel),
    totalFloors: str(s.totalFloors),
    permitNumber: str(s.permitNumber),
    brokerBrn: str(s.brokerBrn),
    companyName: str(s.companyName) || defaultCompany,
    companyOrn: str(s.companyOrn),
    amenities: PROPERTY_AMENITIES.filter((a) => s[amenitySpecKey(a)] === true),
  };
}

/**
 * The specs sent to the server. Fields that do not apply to the purpose or
 * type are left out here, and the server drops them again whatever it gets.
 */
export function propertyFormToSpecs(
  f: PropertyFormState,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {
    propertyPurpose: f.purpose,
    propertyType: f.type,
    areaUnit: f.areaUnit,
  };
  const num = (key: string, v: string) => {
    if (v.trim() !== "") out[key] = Number(v);
  };
  num("areaValue", f.areaValue);
  if (hasRooms(f.type)) {
    num("bedrooms", f.bedrooms);
    num("bathrooms", f.bathrooms);
  }
  if (hasFurnishing(f.type) && f.furnishing) out.furnishing = f.furnishing;
  if (hasPlot(f.type)) num("plotValue", f.plotValue);
  if (hasFloorLevel(f.type)) num("floorLevel", f.floorLevel);
  num("totalFloors", f.totalFloors);
  num("parkingSpaces", f.parkingSpaces);
  if (f.purpose === "sale") {
    out.completionStatus = f.completionStatus || "ready";
    if (f.ownership) out.ownership = f.ownership;
    if (f.completionStatus === "off_plan") {
      num("handoverYear", f.handoverYear);
      if (f.paymentPlan.trim()) out.paymentPlan = f.paymentPlan.trim();
    }
  } else {
    out.rentFrequency = f.rentFrequency || "yearly";
    if (f.rentFrequency === "yearly") num("cheques", f.cheques);
    num("securityDeposit", f.securityDeposit);
    out.billsIncluded = f.billsIncluded;
  }
  if (f.developer.trim()) out.developer = f.developer.trim();
  if (f.permitNumber.trim()) out.permitNumber = f.permitNumber.trim();
  if (f.brokerBrn.trim()) out.brokerBrn = f.brokerBrn.trim();
  if (f.companyName.trim()) out.companyName = f.companyName.trim();
  if (f.companyOrn.trim()) out.companyOrn = f.companyOrn.trim();
  for (const a of f.amenities) out[amenitySpecKey(a)] = true;
  return out;
}

/** Translation key (in the "property" namespace) for a validation problem. */
export function propertyIssueKey(issue: PropertyIssue): string {
  return `errors.${issue}`;
}

const SELECT =
  "flex h-9 w-full rounded-lg border bg-transparent px-3 text-sm";
const digits = (v: string, max = 9) => v.replace(/\D/g, "").slice(0, max);

/** Specs step of the wizard for a property ad. */
export function PropertyFields({
  value: f,
  onChange,
  yearBuilt,
  onYearBuiltChange,
}: {
  value: PropertyFormState;
  onChange: (next: PropertyFormState) => void;
  yearBuilt: string;
  onYearBuiltChange: (v: string) => void;
}) {
  const t = useTranslations("property");
  const set = <K extends keyof PropertyFormState>(
    key: K,
    v: PropertyFormState[K],
  ) => onChange({ ...f, [key]: v });
  const unit = t(`unit.${f.areaUnit}`);
  const thisYear = new Date().getFullYear();

  return (
    <div className="space-y-5">
      {/* Sale or rent */}
      <div
        role="radiogroup"
        aria-label={t("purposeLabel")}
        className="grid grid-cols-2 gap-1 rounded-lg border p-1"
      >
        {(["sale", "rent"] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={f.purpose === p}
            onClick={() => set("purpose", p)}
            className={
              f.purpose === p
                ? "h-9 rounded-md bg-primary text-sm font-semibold text-primary-foreground"
                : "h-9 rounded-md text-sm font-medium text-muted-foreground hover:bg-muted"
            }
          >
            {t(`purpose.${p}`)}
          </button>
        ))}
      </div>

      <Field label={t("typeLabel")} htmlFor="p-type">
        <select
          id="p-type"
          className={SELECT}
          value={f.type}
          onChange={(e) => set("type", e.target.value as PropertyType)}
        >
          {Object.entries(PROPERTY_TYPE_GROUPS).map(([group, types]) => (
            <optgroup key={group} label={t(`typeGroup.${group}`)}>
              {types.map((v) => (
                <option key={v} value={v}>
                  {t(`type.${v}`)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>

      {hasRooms(f.type) && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("bedrooms")} htmlFor="p-beds">
            <select
              id="p-beds"
              className={SELECT}
              value={f.bedrooms}
              onChange={(e) => set("bedrooms", e.target.value)}
            >
              <option value="">—</option>
              <option value="0">{t("studio")}</option>
              {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("bathrooms")} htmlFor="p-baths">
            <select
              id="p-baths"
              className={SELECT}
              value={f.bathrooms}
              onChange={(e) => set("bathrooms", e.target.value)}
            >
              <option value="">—</option>
              {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <Field label={`${t("area")} (${unit})`} htmlFor="p-area">
          <Input
            id="p-area"
            inputMode="numeric"
            value={f.areaValue}
            onChange={(e) => set("areaValue", digits(e.target.value))}
            placeholder={f.areaUnit === "sqft" ? "1200" : "150"}
          />
        </Field>
        <div
          role="radiogroup"
          aria-label={t("unitLabel")}
          className="flex h-9 rounded-lg border p-0.5"
        >
          {AREA_UNITS.map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={f.areaUnit === u}
              onClick={() => set("areaUnit", u)}
              className={
                f.areaUnit === u
                  ? "rounded-md bg-muted px-2.5 text-xs font-semibold"
                  : "px-2.5 text-xs text-muted-foreground"
              }
            >
              {t(`unit.${u}`)}
            </button>
          ))}
        </div>
      </div>

      {hasPlot(f.type) && (
        <Field label={`${t("plot")} (${unit})`} htmlFor="p-plot">
          <Input
            id="p-plot"
            inputMode="numeric"
            value={f.plotValue}
            onChange={(e) => set("plotValue", digits(e.target.value))}
          />
        </Field>
      )}

      {hasFurnishing(f.type) && (
        <Field label={t("furnishingLabel")} htmlFor="p-furnishing">
          <select
            id="p-furnishing"
            className={SELECT}
            value={f.furnishing}
            onChange={(e) => set("furnishing", e.target.value)}
          >
            {FURNISHINGS.map((v) => (
              <option key={v} value={v}>
                {t(`furnishing.${v}`)}
              </option>
            ))}
          </select>
        </Field>
      )}

      {f.purpose === "sale" ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("completionLabel")} htmlFor="p-completion">
              <select
                id="p-completion"
                className={SELECT}
                value={f.completionStatus}
                onChange={(e) => set("completionStatus", e.target.value)}
              >
                {COMPLETION_STATUSES.map((v) => (
                  <option key={v} value={v}>
                    {t(`completion.${v}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("ownershipLabel")} htmlFor="p-ownership">
              <select
                id="p-ownership"
                className={SELECT}
                value={f.ownership}
                onChange={(e) => set("ownership", e.target.value)}
              >
                <option value="">—</option>
                {OWNERSHIP_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(`ownership.${v}`)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {f.completionStatus === "off_plan" && (
            <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2">
              <Field label={t("handoverYear")} htmlFor="p-handover">
                <select
                  id="p-handover"
                  className={SELECT}
                  value={f.handoverYear}
                  onChange={(e) => set("handoverYear", e.target.value)}
                >
                  <option value="">—</option>
                  {Array.from({ length: 11 }, (_, i) => String(thisYear + i)).map(
                    (y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ),
                  )}
                </select>
              </Field>
              <Field label={t("paymentPlan")} htmlFor="p-plan">
                <Input
                  id="p-plan"
                  value={f.paymentPlan}
                  maxLength={PAYMENT_PLAN_MAX}
                  onChange={(e) => set("paymentPlan", e.target.value)}
                  placeholder={t("paymentPlanPlaceholder")}
                />
              </Field>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("rentFrequencyLabel")} htmlFor="p-rentFreq">
              <select
                id="p-rentFreq"
                className={SELECT}
                value={f.rentFrequency}
                onChange={(e) => set("rentFrequency", e.target.value)}
              >
                {RENT_FREQUENCIES.map((v) => (
                  <option key={v} value={v}>
                    {t(`rentFrequency.${v}`)}
                  </option>
                ))}
              </select>
            </Field>
            {f.rentFrequency === "yearly" && (
              <Field label={t("cheques")} htmlFor="p-cheques">
                <select
                  id="p-cheques"
                  className={SELECT}
                  value={f.cheques}
                  onChange={(e) => set("cheques", e.target.value)}
                >
                  <option value="">—</option>
                  {CHEQUE_OPTIONS.map((n) => (
                    <option key={n} value={String(n)}>
                      {t("chequesCount", { count: n })}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          <Field label={t("securityDeposit")} htmlFor="p-deposit">
            <Input
              id="p-deposit"
              inputMode="numeric"
              value={f.securityDeposit}
              onChange={(e) => set("securityDeposit", digits(e.target.value))}
            />
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={f.billsIncluded}
              onChange={(e) => set("billsIncluded", e.target.checked)}
            />
            <span>
              {t("billsIncluded")}
              <span className="block text-xs text-muted-foreground">
                {t("billsIncludedHint")}
              </span>
            </span>
          </label>
        </>
      )}

      <div className="grid grid-cols-3 gap-3">
        {hasFloorLevel(f.type) && (
          <Field label={t("floorLevel")} htmlFor="p-floor">
            <Input
              id="p-floor"
              inputMode="numeric"
              value={f.floorLevel}
              onChange={(e) => set("floorLevel", digits(e.target.value, 3))}
              placeholder={t("groundHint")}
            />
          </Field>
        )}
        <Field label={t("totalFloors")} htmlFor="p-floors">
          <Input
            id="p-floors"
            inputMode="numeric"
            value={f.totalFloors}
            onChange={(e) => set("totalFloors", digits(e.target.value, 3))}
          />
        </Field>
        <Field label={t("parking")} htmlFor="p-parking">
          <Input
            id="p-parking"
            inputMode="numeric"
            value={f.parkingSpaces}
            onChange={(e) => set("parkingSpaces", digits(e.target.value, 2))}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t("yearBuilt")} htmlFor="p-year">
          <Input
            id="p-year"
            inputMode="numeric"
            value={yearBuilt}
            onChange={(e) => onYearBuiltChange(digits(e.target.value, 4))}
            placeholder={String(thisYear - 5)}
          />
        </Field>
        <Field label={t("developer")} htmlFor="p-developer">
          <Input
            id="p-developer"
            value={f.developer}
            maxLength={DEVELOPER_MAX}
            onChange={(e) => set("developer", e.target.value)}
          />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          {t("amenitiesLabel")}
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {PROPERTY_AMENITIES.map((a) => {
            const on = f.amenities.includes(a);
            return (
              <button
                key={a}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  set(
                    "amenities",
                    on
                      ? f.amenities.filter((x) => x !== a)
                      : [...f.amenities, a],
                  )
                }
                className={
                  on
                    ? "h-8 rounded-full border border-primary bg-primary/10 px-3 text-xs font-semibold text-primary"
                    : "h-8 rounded-full border px-3 text-xs font-medium text-muted-foreground hover:bg-muted"
                }
              >
                {t(`amenity.${a}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

/**
 * Permit and broker declaration, shown on the location step once the country
 * and emirate are known. In the UAE the permit (which depends on the emirate),
 * the broker's BRN, and the company name and ORN are all required and shown on
 * the ad. Elsewhere only the country's own permit is asked for.
 */
export function DeclarationFields({
  country,
  emirateCode,
  value,
  onChange,
}: {
  country: string;
  emirateCode: string;
  value: PropertyFormState;
  onChange: (patch: Partial<PropertyFormState>) => void;
}) {
  const t = useTranslations("property");
  const uae = country === "AE";
  const authority = permitAuthorityFor(emirateCode);
  return (
    <fieldset className="space-y-4 rounded-lg border p-4">
      <legend className="px-1 text-sm font-semibold">
        {t("declaration.title")}
      </legend>
      {uae && (
        <p className="text-xs text-muted-foreground">
          {t("declaration.intro")}
        </p>
      )}
      <Field
        label={
          uae
            ? `${t(`permit.labelEmirate.${authority}`)} *`
            : t(`permit.label.${country}`)
        }
        htmlFor="p-permit"
      >
        <Input
          id="p-permit"
          value={value.permitNumber}
          maxLength={40}
          required={uae}
          onChange={(e) => onChange({ permitNumber: e.target.value })}
        />
        <p className="text-xs text-muted-foreground">
          {uae
            ? t(`permit.hintEmirate.${authority}`)
            : t(`permit.hint.${country}`)}
        </p>
      </Field>
      {uae && (
        <>
          <Field label={`${t("declaration.brn")} *`} htmlFor="p-brn">
            <Input
              id="p-brn"
              value={value.brokerBrn}
              maxLength={20}
              required
              onChange={(e) => onChange({ brokerBrn: e.target.value })}
            />
          </Field>
          <Field label={`${t("declaration.company")} *`} htmlFor="p-company">
            <Input
              id="p-company"
              value={value.companyName}
              maxLength={80}
              required
              onChange={(e) => onChange({ companyName: e.target.value })}
            />
          </Field>
          <Field label={`${t("declaration.orn")} *`} htmlFor="p-orn">
            <Input
              id="p-orn"
              value={value.companyOrn}
              maxLength={20}
              required
              onChange={(e) => onChange({ companyOrn: e.target.value })}
            />
          </Field>
        </>
      )}
    </fieldset>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
