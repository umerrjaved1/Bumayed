"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { isArabic } from "@/lib/locale";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { VehicleCategoryCode } from "@/modules/listings/types";
import { PhoneField } from "@/components/auth/phone-field";
import { formatMoney, maxPriceFor } from "@/lib/currency";
import { gccByCode, type GccCode } from "@/lib/gcc";
import { isValidPhone, normalizePhoneInput } from "@/modules/auth/phone";
import {
  PLATE_CODE_RE,
  PLATE_EMIRATES,
  PLATE_NUMBER_RE,
  PLATE_TYPES,
  PLATE_CODES,
  plateCodeOptions,
  normalizePlateNumber,
  plateTitle,
  type PlateEmirate,
  type PlateType,
} from "@/modules/listings/plates";
import { PlateBadge, plateEmirateName } from "@/components/shared/plate-badge";
import { parsePropertySpecs } from "@/modules/listings/property";
import { MobileNumberBadge } from "@/components/shared/mobile-number-badge";
import {
  formatMobile,
  isValidMobile,
  MOBILE_CLASSES,
  MOBILE_PLANS,
  MOBILE_RULES,
  normalizeMobileNumber,
  operatorName,
  type MobileClass,
  type MobileOperator,
  type MobilePlan,
} from "@/modules/listings/mobile-numbers";
import {
  DeclarationFields,
  PropertyFields,
  initialPropertyForm,
  propertyFormToSpecs,
  propertyIssueKey,
  type PropertyFormState,
} from "./property-fields";
import { X } from "lucide-react";
import type { EditableListing } from "@/modules/listings/seller-service";
import { GCC_COUNTRIES } from "@/lib/gcc";
import { DescriptionGuide, DESCRIPTION_MAX } from "./description-guide";

/** Splits a stored +E.164 number into a GCC dialling code and the rest. */
function splitPhone(e164: string, fallbackDial: string) {
  const digits = e164.replace(/^\+/, "");
  const match = GCC_COUNTRIES.find((c) => digits.startsWith(c.dial));
  return match
    ? { dial: match.dial, national: digits.slice(match.dial.length) }
    : { dial: fallbackDial, national: "" };
}

type MakeOpt = {
  id: string;
  nameEn: string;
  models: {
    id: string;
    nameEn: string;
    trims: { id: string; nameEn: string }[];
  }[];
};

const STEPS = [
  "category",
  "specs",
  "details",
  "price",
  "photos",
  "video",
  "preview",
  "submit",
] as const;

type Step = (typeof STEPS)[number];

type WizardRegion = {
  code: string;
  nameEn: string;
  nameAr: string;
  cities: { id: string; nameEn: string; nameAr: string }[];
};
type WizardCountry = { code: GccCode; nameEn: string; nameAr: string };

/** Select value meaning "not in the list: I will type it". */
const OTHER = "__other__";

export function ListingWizard({
  defaultCountry = "AE",
  initial,
  propertyAccess = { allowed: false, companyName: "" },
}: {
  /** Country pre-selected for the ad (the one the seller is browsing). */
  defaultCountry?: GccCode;
  /**
   * Real estate is for verified companies and brokers only. `companyName`
   * prefills the declaration.
   */
  propertyAccess?: { allowed: boolean; companyName: string };
  /** An existing draft or rejected ad to edit and (re)submit. */
  initial?: EditableListing;
}) {
  const editing = !!initial;
  /** Editing an ad that already left draft (live, paused or waiting for review). */
  const pendingEdit = initial?.status === "PENDING";
  const liveEdit =
    pendingEdit || initial?.status === "ACTIVE" || initial?.status === "PAUSED";
  const locale = useLocale();
  const t = useTranslations("wizard");
  const te = useTranslations("emirates");
  const tf = useTranslations("filters");
  const tp = useTranslations("plates");
  const tpr = useTranslations("property");
  const tm = useTranslations("mobile");
  const router = useRouter();

  const [stepIndex, setStepIndex] = useState(0);
  const step: Step = STEPS[stepIndex]!;
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [listingId, setListingId] = useState<string | null>(
    initial?.id ?? null,
  );
  const [images, setImages] = useState<{ id: string; url: string }[]>(
    initial?.images ?? [],
  );

  const [category, setCategory] = useState<VehicleCategoryCode>(
    initial?.category ?? "cars",
  );
  const [makes, setMakes] = useState<MakeOpt[]>([]);
  const [makeId, setMakeId] = useState(initial?.makeId ?? "");
  const [modelId, setModelId] = useState(initial?.modelId ?? "");
  // Typed by the seller when they pick "Other" (make or model not in the list).
  const [customMake, setCustomMake] = useState(initial?.customMake ?? "");
  const [customModel, setCustomModel] = useState(initial?.customModel ?? "");
  const [trimId, setTrimId] = useState(initial?.trimId ?? "");
  const [year, setYear] = useState(
    initial?.year || String(new Date().getFullYear() - 1),
  );
  const [mileageKm, setMileageKm] = useState(initial?.mileageKm ?? "");
  const [transmission, setTransmission] = useState(
    initial?.transmission ?? "automatic",
  );
  const [fuelType, setFuelType] = useState(initial?.fuelType ?? "petrol");
  const [regionalSpec, setRegionalSpec] = useState(
    initial?.regionalSpec ?? "gcc",
  );
  const [condition, setCondition] = useState(initial?.condition ?? "used");
  const [motoType, setMotoType] = useState(initial?.motoType ?? "cruiser");
  const [boatType, setBoatType] = useState(initial?.boatType ?? "yacht");
  const [plateEmirate, setPlateEmirate] = useState<PlateEmirate>(
    (initial?.plateEmirate as PlateEmirate) ?? "DXB",
  );
  const [plateCode, setPlateCode] = useState(initial?.plateCode ?? "");
  const [plateNumber, setPlateNumber] = useState(initial?.plateNumber ?? "");
  const [plateType, setPlateType] = useState<PlateType>(
    (initial?.plateType as PlateType) ?? "private",
  );
  // What the seller types; normalised against the ad's country when used.
  const [mobileInput, setMobileInput] = useState(
    initial?.mobileNumber
      ? formatMobile(initial.mobileNumber, initial.country as GccCode)
      : "",
  );
  const [operatorChoice, setOperatorChoice] = useState(
    initial?.mobileOperator ?? "",
  );
  const [mobilePlan, setMobilePlan] = useState<MobilePlan>(
    (initial?.mobilePlan as MobilePlan) ?? "prepaid",
  );
  const [mobileClass, setMobileClass] = useState<MobileClass>(
    (initial?.mobileClass as MobileClass) ?? "regular",
  );
  const [mobileOwnership, setMobileOwnership] = useState(
    initial?.mobileOwnership ?? false,
  );
  const [property, setProperty] = useState<PropertyFormState>(() =>
    initialPropertyForm(
      initial?.propertySpecs,
      initial?.country ?? defaultCountry,
      propertyAccess.companyName,
    ),
  );
  // Year built is optional for property, unlike a vehicle's model year.
  const [yearBuilt, setYearBuilt] = useState(
    initial?.category === "property" ? (initial.year ?? "") : "",
  );
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  // What the seller types, in whole units of their country's currency.
  const [priceInput, setPriceInput] = useState(initial?.price ?? "");
  const [negotiable, setNegotiable] = useState(initial?.negotiable ?? false);
  const [countries, setCountries] = useState<WizardCountry[]>([]);
  const [country, setCountry] = useState<GccCode>(
    (initial?.country as GccCode) ?? defaultCountry,
  );
  const [regions, setRegions] = useState<WizardRegion[]>([]);
  const [emirateCode, setEmirateCode] = useState(
    initial?.emirateCode ?? (defaultCountry === "AE" ? "DXB" : ""),
  );
  const [cityId, setCityId] = useState(initial?.cityId ?? "");
  const countryInfo = gccByCode(country)!;
  const initialPhone = splitPhone(
    initial?.contactPhone ?? "",
    countryInfo.dial,
  );
  const [phoneDial, setPhoneDial] = useState(initialPhone.dial);
  const [phoneNational, setPhoneNational] = useState(initialPhone.national);
  const contactPhone = phoneNational.trim()
    ? normalizePhoneInput(phoneNational, phoneDial)
    : "";
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl ?? "");
  const [approvalSwitch, setApprovalRequired] = useState(true);
  // Property ads are always reviewed, whatever the approval switch says.
  const approvalRequired = approvalSwitch || category === "property";

  const makeIsOther = makeId === OTHER;
  const modelIsOther = makeIsOther || modelId === OTHER;
  const models = useMemo(
    () => makes.find((m) => m.id === makeId)?.models ?? [],
    [makes, makeId],
  );
  const trims = useMemo(
    () => models.find((m) => m.id === modelId)?.trims ?? [],
    [models, modelId],
  );

  useEffect(() => {
    fetch(`/api/seller/catalog?category=${category}`)
      .then((r) => r.json())
      .then((d) => setMakes(d.makes ?? []))
      .catch(() => setMakes([]));
  }, [category]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/config/ad-approval")
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && typeof d.required === "boolean") {
          setApprovalRequired(d.required);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Choosing a country also sets its dialling code and drops number plates
   * (they are issued per UAE emirate, so they only exist for the UAE).
   * Called from the picker and when the country list first arrives.
   */
  function applyCountry(code: GccCode) {
    setCountry(code);
    setPhoneDial(gccByCode(code)!.dial);
    if (code !== "AE") setCategory((c) => (c === "plates" ? "cars" : c));
  }

  // Countries that are switched on (the picker only shows when there is a choice).
  useEffect(() => {
    fetch("/api/locations")
      .then((r) => r.json())
      .then((d) => {
        const list: WizardCountry[] = d.countries ?? [];
        setCountries(list);
        // The suggested country may not be open yet: start from one that is.
        // An ad being edited keeps its own country.
        if (
          !initial &&
          list.length > 0 &&
          !list.some((c) => c.code === defaultCountry)
        ) {
          applyCountry(list[0]!.code);
        }
      })
      .catch(() => setCountries([]));
    // Runs once; applyCountry only sets state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Regions and cities of the chosen country. Keep the current choice when it
  // still exists, otherwise start from the first region.
  useEffect(() => {
    fetch(`/api/locations?country=${country}`)
      .then((r) => r.json())
      .then((d) => {
        const list: WizardRegion[] = d.regions ?? [];
        setRegions(list);
        setEmirateCode((prev) =>
          list.some((r) => r.code === prev) ? prev : (list[0]?.code ?? ""),
        );
      })
      .catch(() => setRegions([]));
  }, [country]);

  const cities = useMemo(
    () => regions.find((r) => r.code === emirateCode)?.cities ?? [],
    [regions, emirateCode],
  );
  // The chosen city, or the first one when the region (and so the list) changed.
  const effectiveCityId = cities.some((c) => c.id === cityId)
    ? cityId
    : (cities[0]?.id ?? "");

  const isPlates = category === "plates";
  const isProperty = category === "property";
  const isMobile = category === "mobile-numbers";
  /** Plates, mobile numbers and property have no make, model or mileage. */
  const noVehicle = isPlates || isProperty || isMobile;
  const mobileNumber = normalizeMobileNumber(mobileInput, country);
  const operators = MOBILE_RULES[country].operators;
  // Each country has its own operators, so a choice can stop being valid.
  const mobileOperator = operators.includes(operatorChoice as MobileOperator)
    ? (operatorChoice as MobileOperator)
    : operators[0]!;

  function buildPayload(submit: boolean) {
    const specs: Record<string, string | number | boolean> = isPlates
      ? { plateEmirate, plateCode, plateNumber, plateType }
      : isMobile
        ? {
            mobileNumber,
            mobileOperator,
            mobilePlan,
            mobileClass,
            mobileOwnership,
          }
        : isProperty
        ? propertyFormToSpecs(property)
        : { condition: condition.toUpperCase() };
    if (category === "cars") {
      specs.transmission = transmission.toUpperCase();
      specs.fuelType = fuelType.toUpperCase();
      specs.regionalSpec = regionalSpec.toUpperCase();
    }
    if (category === "motorcycles") specs.motorcycleType = motoType;
    if (category === "boats") specs.boatType = boatType;
    // Keep spec fields this form has no input for (colour, body type…), so
    // editing an ad never drops them. A new category starts clean.
    const kept =
      initial && category === initial.category ? initial.extraSpecs : {};
    const allSpecs = { ...kept, ...specs };

    return {
      category,
      title,
      description,
      price: Number(priceInput),
      negotiable,
      makeId: noVehicle || makeIsOther ? null : makeId || null,
      modelId: noVehicle || modelIsOther ? null : modelId || null,
      customMake: !noVehicle && makeIsOther ? customMake.trim() : null,
      customModel: !noVehicle && modelIsOther ? customModel.trim() : null,
      trimId: noVehicle || modelIsOther ? null : trimId || null,
      year: isPlates || isMobile
        ? null
        : isProperty
          ? yearBuilt
            ? Number(yearBuilt)
            : null
          : Number(year),
      mileageKm: noVehicle || mileageKm === "" ? null : Number(mileageKm),
      emirateCode,
      cityId: effectiveCityId,
      specs: allSpecs,
      contactPhone: isValidPhone(contactPhone) ? contactPhone : "",
      contactWhatsapp: isValidPhone(contactPhone) ? contactPhone : "",
      videoUrl: videoUrl || null,
      submit,
    };
  }

  /** Saves the listing and returns its id, or null when the save failed. */
  async function save(submit: boolean): Promise<string | null> {
    setError(null);
    setPending(true);
    try {
      const payload = buildPayload(submit);
      const res = await fetch(
        listingId
          ? `/api/seller/listings/${listingId}`
          : "/api/seller/listings",
        {
          method: listingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? t("error"));
        return null;
      }
      setListingId(data.listing.id);
      if (submit) {
        router.push("/dashboard/listings");
        router.refresh();
      }
      return data.listing.id as string;
    } catch {
      setError(t("error"));
      return null;
    } finally {
      setPending(false);
    }
  }

  async function onUpload(files: FileList | null) {
    if (!files?.length) return;
    // Ensure draft exists before upload. State updates are async, so use the returned id.
    const id = listingId ?? (await save(false));
    if (!id) return;
    setPending(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.set("file", file);
        const res = await fetch(`/api/seller/listings/${id}/images`, {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data?.error?.message ?? t("uploadError"));
          break;
        }
        setImages((prev) => [...prev, data.image]);
      }
    } finally {
      setPending(false);
    }
  }

  async function removeImage(imageId: string) {
    if (!listingId) return;
    setError(null);
    setPending(true);
    try {
      const res = await fetch(
        `/api/seller/listings/${listingId}/images?imageId=${encodeURIComponent(imageId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error?.message ?? t("photoRemoveError"));
        return;
      }
      setImages((prev) => prev.filter((img) => img.id !== imageId));
    } finally {
      setPending(false);
    }
  }

  async function next() {
    setError(null);
    // The notice under the category buttons already explains why.
    if (step === "category" && isProperty && !propertyAccess.allowed) return;
    if (step === "specs" && isPlates) {
      if (!PLATE_CODE_RE.test(plateCode)) {
        setError(tp("codeInvalid"));
        return;
      }
      if (!PLATE_NUMBER_RE.test(plateNumber)) {
        setError(tp("numberInvalid"));
        return;
      }
      // Suggest a title the seller can still edit on the next step.
      if (title.trim() === "") {
        setTitle(
          plateTitle(
            plateEmirateName(plateEmirate, "en"),
            plateCode,
            plateNumber,
          ),
        );
      }
    }
    if (step === "specs" && isMobile) {
      if (!isValidMobile(mobileNumber, country)) {
        setError(
          tm("numberInvalid", { example: countryInfo.example }),
        );
        return;
      }
      if (!mobileOwnership) {
        setError(tm("ownershipRequired"));
        return;
      }
      // Suggest a title the seller can still edit on the next step.
      if (title.trim() === "") {
        setTitle(
          tm("titleSuggest", {
            operator: operatorName(mobileOperator, locale),
            number: formatMobile(mobileNumber, country),
          }),
        );
      }
    }
    if (step === "specs" && isProperty) {
      const checked = parsePropertySpecs(propertyFormToSpecs(property), {
        strict: true,
      });
      if (!checked.ok) {
        setError(tpr(propertyIssueKey(checked.issue)));
        return;
      }
      if (
        yearBuilt &&
        (Number(yearBuilt) < 1950 ||
          Number(yearBuilt) > new Date().getFullYear() + 1)
      ) {
        setError(tpr("errors.yearBuilt"));
        return;
      }
      // Suggest a title the seller can still edit on the next step.
      if (title.trim() === "") {
        const v = checked.value;
        setTitle(
          v.bedrooms != null
            ? tpr("titleSuggestRooms", {
                beds: v.bedrooms,
                // Mid-sentence in English: "2 bedroom apartment for rent".
                type: tpr(`type.${v.type}`).toLocaleLowerCase(locale),
                purpose: tpr(`purposeFor.${v.purpose}`),
              })
            : tpr("titleSuggest", {
                type: tpr(`type.${v.type}`),
                purpose: tpr(`purposeFor.${v.purpose}`),
              }),
        );
      }
    }
    if (step === "specs" && !noVehicle) {
      if (
        (makeIsOther && !customMake.trim()) ||
        (modelIsOther && !customModel.trim())
      ) {
        setError(t("otherRequired"));
        return;
      }
    }
    if (step === "details") {
      if (title.trim().length < 8) {
        setError(t("titleTooShort"));
        return;
      }
      if (description.trim().length < 20) {
        setError(t("descriptionTooShort"));
        return;
      }
    }
    if (step === "price") {
      // The country can still change here, after the number was entered.
      if (isMobile && !isValidMobile(mobileNumber, country)) {
        setError(tm("numberInvalid", { example: countryInfo.example }));
        return;
      }
      const price = Number(priceInput);
      if (!Number.isInteger(price) || price <= 0) {
        setError(t("priceRequired"));
        return;
      }
      const maxPrice = maxPriceFor(countryInfo.currency);
      if (price > maxPrice) {
        setError(
          t("priceTooHigh", {
            max: formatMoney(maxPrice, countryInfo.currency, locale),
          }),
        );
        return;
      }
      if (phoneNational.trim() && !isValidPhone(contactPhone)) {
        setError(t("phoneInvalid"));
        return;
      }
      if (!effectiveCityId) {
        setError(t("cityRequired"));
        return;
      }
      if (isProperty) {
        // UAE ads need the permit, BRN, company name and ORN.
        const declared = parsePropertySpecs(propertyFormToSpecs(property), {
          strict: true,
          requireDeclaration: country === "AE",
        });
        if (!declared.ok) {
          setError(tpr(propertyIssueKey(declared.issue)));
          return;
        }
      }
    }
    if (step === "price" || step === "photos") {
      const ok = await save(false);
      if (!ok) return;
    }
    if (stepIndex < STEPS.length - 1) setStepIndex((i) => i + 1);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
      <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
        {editing ? t("editTitle") : t("title")}
      </h1>
      {initial?.status === "REJECTED" && (
        <div
          role="note"
          className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <p className="font-semibold text-destructive">{t("rejectedTitle")}</p>
          {initial.rejectionReason && (
            <p className="mt-1 text-foreground">{initial.rejectionReason}</p>
          )}
          <p className="mt-2 text-muted-foreground">
            {t(approvalRequired ? "rejectedHint" : "rejectedHintDirect")}
          </p>
        </div>
      )}
      <p className="mt-1.5 text-sm text-muted-foreground" aria-live="polite">
        <span className="font-semibold text-foreground">
          {t("stepOf", { current: stepIndex + 1, total: STEPS.length })}
        </span>{" "}
        — {t(`steps.${step}`)}
      </p>

      {/* Segmented progress: one bar per step */}
      <ol className="mt-4 flex gap-1.5" aria-hidden>
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`h-1.5 flex-1 rounded-full transition-colors ${i <= stepIndex ? "bg-primary" : "bg-muted"}`}
          />
        ))}
      </ol>

      {error && (
        <Alert variant="destructive" className="mt-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="mt-8 space-y-4">
        {step === "category" && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(
              [
                "cars",
                "motorcycles",
                "boats",
                "plates",
                "property",
                "mobile-numbers",
              ] as const
            )
              .filter((c) => c !== "plates" || country === "AE")
              .map((c) => (
                <Button
                  key={c}
                  type="button"
                  variant={category === c ? "default" : "outline"}
                  onClick={() => {
                    setCategory(c);
                    setMakeId("");
                    setModelId("");
                    setTrimId("");
                  }}
                >
                  {t(`categories.${c}`)}
                </Button>
              ))}
          </div>
        )}
        {step === "category" && isProperty && !propertyAccess.allowed && (
          <Alert>
            <AlertDescription>{t("propertyVerifiedOnly")}</AlertDescription>
          </Alert>
        )}

        {step === "specs" && isPlates && (
          <>
            <div className="flex justify-center rounded-xl bg-muted/60 py-6">
              <PlateBadge
                emirate={plateEmirate}
                code={plateCode || "A"}
                number={plateNumber || "1234"}
                type={plateType}
                size="lg"
                label={tp("label", {
                  emirate: te(plateEmirate),
                  code: plateCode || "A",
                  number: plateNumber || "1234",
                })}
                className={plateCode && plateNumber ? "" : "opacity-50"}
              />
            </div>
            <Field label={tp("emirate")}>
              <select
                className="flex h-9 w-full rounded-lg border px-3 text-sm"
                value={plateEmirate}
                onChange={(e) => {
                  const next = e.target.value as PlateEmirate;
                  setPlateEmirate(next);
                  if (!PLATE_CODES[next].includes(plateCode)) setPlateCode("");
                }}
              >
                {PLATE_EMIRATES.map((c) => (
                  <option key={c} value={c}>
                    {te(c)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tp("code")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={plateCode}
                  onChange={(e) => setPlateCode(e.target.value)}
                >
                  <option value="" disabled>
                    —
                  </option>
                  {plateCodeOptions(plateEmirate, plateCode).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={tp("number")}>
                <Input
                  value={plateNumber}
                  onChange={(e) =>
                    setPlateNumber(normalizePlateNumber(e.target.value))
                  }
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="1234"
                />
              </Field>
            </div>
            <p className="text-xs text-muted-foreground">{tp("hint")}</p>
            <Field label={tp("typeLabel")}>
              <select
                className="flex h-9 w-full rounded-lg border px-3 text-sm"
                value={plateType}
                onChange={(e) => setPlateType(e.target.value as PlateType)}
              >
                {PLATE_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {tp(`type.${v}`)}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}

        {step === "specs" && isMobile && (
          <>
            <div className="flex justify-center rounded-xl bg-muted/60 px-2 py-6">
              <MobileNumberBadge
                size="lg"
                number={
                  mobileNumber || normalizeMobileNumber(countryInfo.example, country)
                }
                country={country}
                operator={operatorName(mobileOperator, locale)}
                numberClass={mobileClass}
                classLabel={tm(`class.${mobileClass}`)}
                label={tm("label", {
                  number: formatMobile(mobileNumber, country),
                })}
                className={mobileNumber ? "" : "opacity-50"}
              />
            </div>
            {countries.length > 1 && (
              <Field label={t("country")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={country}
                  onChange={(e) => applyCountry(e.target.value as GccCode)}
                >
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {isArabic(locale) ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label={tm("number")}>
              <Input
                value={mobileInput}
                onChange={(e) => setMobileInput(e.target.value)}
                inputMode="tel"
                dir="ltr"
                maxLength={20}
                autoComplete="off"
                placeholder={countryInfo.example}
              />
              <p className="text-xs text-muted-foreground">{tm("hint")}</p>
            </Field>
            <Field label={tm("operator")}>
              <select
                className="flex h-9 w-full rounded-lg border px-3 text-sm"
                value={mobileOperator}
                onChange={(e) => setOperatorChoice(e.target.value)}
              >
                {operators.map((v) => (
                  <option key={v} value={v}>
                    {operatorName(v, locale)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tm("planLabel")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={mobilePlan}
                  onChange={(e) => setMobilePlan(e.target.value as MobilePlan)}
                >
                  {MOBILE_PLANS.map((v) => (
                    <option key={v} value={v}>
                      {tm(`plan.${v}`)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={tm("classLabel")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={mobileClass}
                  onChange={(e) => setMobileClass(e.target.value as MobileClass)}
                >
                  {MOBILE_CLASSES.map((v) => (
                    <option key={v} value={v}>
                      {tm(`class.${v}`)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={mobileOwnership}
                onChange={(e) => setMobileOwnership(e.target.checked)}
              />
              {tm("ownership")}
            </label>
          </>
        )}

        {step === "specs" && isProperty && (
          <PropertyFields
            value={property}
            onChange={setProperty}
            yearBuilt={yearBuilt}
            onYearBuiltChange={setYearBuilt}
          />
        )}

        {step === "specs" && !noVehicle && (
          <>
            <Field label={t("make")}>
              <select
                className="flex h-9 w-full rounded-lg border px-3 text-sm"
                value={makeId}
                onChange={(e) => {
                  setMakeId(e.target.value);
                  setModelId("");
                  setTrimId("");
                  setCustomModel("");
                }}
              >
                <option value="">{t("select")}</option>
                {makes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nameEn}
                  </option>
                ))}
                <option value={OTHER}>{t("other")}</option>
              </select>
            </Field>
            {makeIsOther && (
              <Field label={t("otherMake")}>
                <Input
                  value={customMake}
                  onChange={(e) => setCustomMake(e.target.value)}
                  maxLength={60}
                  placeholder={t("otherMakePlaceholder")}
                />
              </Field>
            )}
            {makeIsOther ? (
              <Field label={t("otherModel")}>
                <Input
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  maxLength={60}
                  placeholder={t("otherModelPlaceholder")}
                />
              </Field>
            ) : (
              <>
                <Field label={t("model")}>
                  <select
                    className="flex h-9 w-full rounded-lg border px-3 text-sm"
                    value={modelId}
                    onChange={(e) => {
                      setModelId(e.target.value);
                      setTrimId("");
                    }}
                  >
                    <option value="">{t("select")}</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nameEn}
                      </option>
                    ))}
                    {makeId && <option value={OTHER}>{t("other")}</option>}
                  </select>
                </Field>
                {modelIsOther && (
                  <Field label={t("otherModel")}>
                    <Input
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      maxLength={60}
                      placeholder={t("otherModelPlaceholder")}
                    />
                  </Field>
                )}
              </>
            )}
            {!modelIsOther && trims.length > 0 && (
              <Field label={t("trim")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={trimId}
                  onChange={(e) => setTrimId(e.target.value)}
                >
                  <option value="">{t("select")}</option>
                  {trims.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label={t("year")}>
              <Input
                value={year}
                onChange={(e) => setYear(e.target.value)}
                type="number"
              />
            </Field>
            {category !== "boats" && (
              <Field label={t("mileage")}>
                <Input
                  value={mileageKm}
                  onChange={(e) => setMileageKm(e.target.value)}
                  type="number"
                />
              </Field>
            )}
            {category === "cars" && (
              <>
                <Field label={t("transmission")}>
                  <select
                    className="flex h-9 w-full rounded-lg border px-3 text-sm"
                    value={transmission}
                    onChange={(e) => setTransmission(e.target.value)}
                  >
                    <option value="automatic">{t("automatic")}</option>
                    <option value="manual">{t("manual")}</option>
                  </select>
                </Field>
                <Field label={t("fuel")}>
                  <select
                    className="flex h-9 w-full rounded-lg border px-3 text-sm"
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value)}
                  >
                    {["petrol", "diesel", "hybrid", "electric"].map((f) => (
                      <option key={f} value={f}>
                        {t(f)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("regional")}>
                  <select
                    className="flex h-9 w-full rounded-lg border px-3 text-sm"
                    value={regionalSpec}
                    onChange={(e) => setRegionalSpec(e.target.value)}
                  >
                    {["gcc", "american", "european", "japanese"].map((f) => (
                      <option key={f} value={f}>
                        {t(f)}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            {category === "motorcycles" && (
              <Field label={t("motoType")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={motoType}
                  onChange={(e) => setMotoType(e.target.value)}
                >
                  {["sport", "cruiser", "touring", "adventure", "scooter"].map(
                    (f) => (
                      <option key={f} value={f}>
                        {tf(f)}
                      </option>
                    ),
                  )}
                </select>
              </Field>
            )}
            {category === "boats" && (
              <Field label={t("boatType")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={boatType}
                  onChange={(e) => setBoatType(e.target.value)}
                >
                  {["yacht", "fishing", "speedboat", "jetski", "sailboat"].map(
                    (f) => (
                      <option key={f} value={f}>
                        {tf(f)}
                      </option>
                    ),
                  )}
                </select>
              </Field>
            )}
            <Field label={t("condition")}>
              <select
                className="flex h-9 w-full rounded-lg border px-3 text-sm"
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
              >
                <option value="used">{t("used")}</option>
                <option value="new">{t("new")}</option>
              </select>
            </Field>
          </>
        )}

        {step === "details" && (
          <>
            <Field label={t("listingTitle")}>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
              />
            </Field>
            <Field label={t("description")}>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={8}
                maxLength={DESCRIPTION_MAX}
                className="field-sizing-fixed break-words"
              />
              <DescriptionGuide
                category={category}
                description={description}
                onInsertOutline={setDescription}
              />
            </Field>
          </>
        )}

        {step === "price" && (
          <>
            {countries.length > 1 && (
              <Field label={t("country")}>
                <select
                  className="flex h-9 w-full rounded-lg border px-3 text-sm"
                  value={country}
                  onChange={(e) => applyCountry(e.target.value as GccCode)}
                >
                  {countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {isArabic(locale) ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field
              label={`${
                isProperty && property.purpose === "rent"
                  ? tpr(`rentPriceLabel.${property.rentFrequency || "yearly"}`)
                  : t("priceLabel")
              } (${countryInfo.currency})`}
            >
              <Input
                value={priceInput}
                onChange={(e) =>
                  setPriceInput(e.target.value.replace(/\D/g, ""))
                }
                inputMode="numeric"
                maxLength={10}
                placeholder="85000"
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={negotiable}
                onChange={(e) => setNegotiable(e.target.checked)}
              />
              {t("negotiable")}
            </label>
            <Field label={country === "AE" ? t("emirate") : t("region")}>
              <select
                className="flex h-9 w-full rounded-lg border px-3 text-sm"
                value={emirateCode}
                onChange={(e) => setEmirateCode(e.target.value)}
              >
                {regions.map((r) => (
                  <option key={r.code} value={r.code}>
                    {isArabic(locale) ? r.nameAr : r.nameEn}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("city")}>
              <select
                className="flex h-9 w-full rounded-lg border px-3 text-sm"
                value={effectiveCityId}
                onChange={(e) => setCityId(e.target.value)}
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isArabic(locale) ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </Field>
            {isProperty && (
              <DeclarationFields
                country={country}
                emirateCode={emirateCode}
                value={property}
                onChange={(patch) => setProperty((p) => ({ ...p, ...patch }))}
              />
            )}
            <PhoneField
              id="contactPhone"
              label={t("phone")}
              dial={phoneDial}
              onDialChange={setPhoneDial}
              value={phoneNational}
              onValueChange={setPhoneNational}
            />
          </>
        )}

        {step === "photos" && (
          <>
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(e) => onUpload(e.target.files)}
            />
            <div className="grid grid-cols-3 gap-2">
              {images.map((img, i) => (
                <div
                  key={img.id}
                  className="relative aspect-video overflow-hidden rounded-md border bg-muted"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={`${t("photos")} ${i + 1}`}
                    className="size-full object-cover"
                  />
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void removeImage(img.id)}
                    aria-label={`${t("removePhoto")} ${i + 1}`}
                    className="absolute end-1 top-1 grid size-8 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 disabled:opacity-50"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t("photosHint")}</p>
          </>
        )}

        {step === "video" && (
          <Field label={t("videoUrl")}>
            <Input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
            />
            <p className="text-xs text-muted-foreground">{t("videoHint")}</p>
          </Field>
        )}

        {(step === "preview" || step === "submit") && (
          <div className="space-y-2 rounded-lg border p-4 text-sm">
            {isPlates && (
              <div className="flex justify-center py-2">
                <PlateBadge
                  emirate={plateEmirate}
                  code={plateCode}
                  number={plateNumber}
                  type={plateType}
                  label={tp("label", {
                    emirate: te(plateEmirate),
                    code: plateCode,
                    number: plateNumber,
                  })}
                />
              </div>
            )}
            {isMobile && (
              <div className="flex justify-center py-2">
                <MobileNumberBadge
                  number={mobileNumber}
                  country={country}
                  operator={operatorName(mobileOperator, locale)}
                  numberClass={mobileClass}
                  classLabel={tm(`class.${mobileClass}`)}
                  label={tm("label", {
                    number: formatMobile(mobileNumber, country),
                  })}
                />
              </div>
            )}
            <p>
              <strong>{title || "—"}</strong>
            </p>
            {isProperty && (
              <p>
                {tpr(`purpose.${property.purpose}`)} ·{" "}
                {tpr(`type.${property.type}`)}
                {property.bedrooms !== "" &&
                  ` · ${tpr("bedsCount", { count: Number(property.bedrooms) })}`}
                {property.areaValue &&
                  ` · ${property.areaValue} ${tpr(`unit.${property.areaUnit}`)}`}
              </p>
            )}
            <p>
              {t("priceLabel")}:{" "}
              {priceInput
                ? formatMoney(Number(priceInput), countryInfo.currency, locale)
                : "—"}
            </p>
            <p>
              {country === "AE" ? t("emirate") : t("region")}:{" "}
              {(() => {
                const r = regions.find((x) => x.code === emirateCode);
                return r ? (isArabic(locale) ? r.nameAr : r.nameEn) : "—";
              })()}
            </p>
            <p className="line-clamp-4 text-muted-foreground">{description}</p>
            <p>
              {t("photos")}: {images.length}
            </p>
            {step === "submit" && (
              <p className="text-muted-foreground">
                {pendingEdit
                  ? t("pendingEditHint")
                  : liveEdit
                    ? t(
                        approvalRequired
                          ? "liveEditHint"
                          : "liveEditHintDirect",
                      )
                    : initial?.status === "REJECTED"
                      ? t(
                          approvalRequired
                            ? "resubmitHint"
                            : "resubmitHintDirect",
                        )
                      : t(approvalRequired ? "submitHint" : "submitHintDirect")}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={stepIndex === 0 || pending}
          onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
        >
          {t("back")}
        </Button>
        {step !== "submit" ? (
          <Button type="button" disabled={pending} onClick={next}>
            {t("next")}
          </Button>
        ) : (
          <>
            {/* A live ad has no draft to keep: it is saved as one step. */}
            {!liveEdit && (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => save(false)}
              >
                {t("saveDraft")}
              </Button>
            )}
            <Button type="button" disabled={pending} onClick={() => save(true)}>
              {pending
                ? t("submitting")
                : liveEdit
                  ? t("saveChanges")
                  : initial?.status === "REJECTED"
                    ? t(approvalRequired ? "resubmit" : "resubmitDirect")
                    : t(approvalRequired ? "submit" : "submitDirect")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
