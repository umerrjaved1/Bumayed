import { z } from "zod";
import {
  isMobileOperator,
  MOBILE_CLASSES,
  MOBILE_PLANS,
} from "./mobile-numbers";
import { PLATE_CODE_RE, PLATE_NUMBER_RE, isPlateEmirate, isPlateType } from "./plates";
import {
  isUaeEmirate,
  parsePropertySpecs,
  type PropertyIssue,
} from "./property";

const PROPERTY_MESSAGES: Record<PropertyIssue, string> = {
  purpose: "Choose sale or rent",
  type: "Choose the property type",
  area: "Enter the size as a whole number",
  bedrooms: "Bedrooms must be 0 (studio) to 20",
  bathrooms: "Bathrooms must be 0 to 20",
  handoverYear: "Enter a handover year within the next 15 years",
  permitNumber: "Enter a valid permit number (letters, digits, / or -)",
  brokerBrn: "Enter the broker's licence number (BRN): letters and digits",
  companyName: "Enter the real estate company name",
  companyOrn: "Enter the company's licence number (ORN): letters and digits",
};

export const categoryCodeSchema = z.enum([
  "cars",
  "motorcycles",
  "boats",
  "plates",
  "property",
  "mobile-numbers",
]);

const e164OrEmpty = z.union([
  z.literal(""),
  z.string().regex(/^\+[1-9]\d{7,14}$/),
]);

const baseListingSchema = z.object({
  category: categoryCodeSchema,
  title: z.string().trim().min(8).max(120),
  description: z.string().trim().min(20).max(5000),
  // What the seller types, in whole units of their country's currency. The
  // currency itself is never taken from the client: it comes from the region.
  price: z.coerce.number().int().positive().max(100_000_000).optional(),
  /** Older clients sent the price as priceAed (UAE, dirhams). Still accepted. */
  priceAed: z.coerce.number().int().positive().max(100_000_000).optional(),
  negotiable: z.boolean().optional().default(false),
  makeId: z.string().uuid().nullish(),
  modelId: z.string().uuid().nullish(),
  trimId: z.string().uuid().nullish(),
  /** Typed by the seller when the make/model is not in the catalog ("Other"). */
  customMake: z.string().trim().max(60).nullish(),
  customModel: z.string().trim().max(60).nullish(),
  // Plates and mobile numbers have no model year and property's year built is optional; vehicles require one (checked below).
  year: z.coerce
    .number()
    .int()
    .min(1950)
    .max(new Date().getFullYear() + 1)
    .nullish(),
  mileageKm: z.coerce.number().int().min(0).max(2_000_000).nullish(),
  // Region code of any GCC country; checked against the database on save.
  emirateCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Choose a region"),
  cityId: z.string().uuid(),
  areaId: z.string().uuid().nullish(),
  specs: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .default({}),
  contactPhone: e164OrEmpty.optional(),
  contactWhatsapp: e164OrEmpty.optional(),
  videoUrl: z.union([z.literal(""), z.string().url()]).nullish(),
  submit: z.boolean().optional().default(false),
});

export const listingWriteSchema = baseListingSchema.superRefine((d, ctx) => {
  if (d.price == null && d.priceAed == null) {
    ctx.addIssue({ code: "custom", path: ["price"], message: "Enter a price" });
  }
  if (d.category === "plates") {
    const s = d.specs;
    if (!isPlateEmirate(s.plateEmirate)) {
      ctx.addIssue({ code: "custom", path: ["specs", "plateEmirate"], message: "Choose the issuing emirate" });
    }
    if (typeof s.plateCode !== "string" || !PLATE_CODE_RE.test(s.plateCode)) {
      ctx.addIssue({ code: "custom", path: ["specs", "plateCode"], message: "Plate code must be 1–2 letters or digits" });
    }
    if (typeof s.plateNumber !== "string" || !PLATE_NUMBER_RE.test(s.plateNumber)) {
      ctx.addIssue({ code: "custom", path: ["specs", "plateNumber"], message: "Plate number must be 1–5 digits" });
    }
    if (s.plateType !== undefined && !isPlateType(s.plateType)) {
      ctx.addIssue({ code: "custom", path: ["specs", "plateType"], message: "Invalid plate type" });
    }
  } else if (d.category === "mobile-numbers") {
    // Shape only: whether the number fits the country is checked on save,
    // once the region has told us which country the ad is in.
    const s = d.specs;
    const issue = (key: string, message: string) =>
      ctx.addIssue({ code: "custom", path: ["specs", key], message });
    if (typeof s.mobileNumber !== "string" || !/^\d{8,9}$/.test(s.mobileNumber)) {
      issue("mobileNumber", "Enter the full mobile number");
    }
    if (!isMobileOperator(s.mobileOperator)) {
      issue("mobileOperator", "Choose the operator");
    }
    if (!(MOBILE_PLANS as readonly unknown[]).includes(s.mobilePlan)) {
      issue("mobilePlan", "Choose prepaid or postpaid");
    }
    if (!(MOBILE_CLASSES as readonly unknown[]).includes(s.mobileClass)) {
      issue("mobileClass", "Choose the number class");
    }
    if (s.mobileOwnership !== true) {
      issue("mobileOwnership", "Confirm the number is registered to you and can be transferred");
    }
  } else if (d.category === "property") {
    // UAE property ads must carry the permit, BRN, company and ORN.
    const r = parsePropertySpecs(d.specs, {
      strict: true,
      requireDeclaration: isUaeEmirate(d.emirateCode),
    });
    if (!r.ok) {
      ctx.addIssue({
        code: "custom",
        path: ["specs", r.issue],
        message: PROPERTY_MESSAGES[r.issue],
      });
    }
    // Year built is optional for property (checked by the base schema's range).
  } else if (d.year == null) {
    ctx.addIssue({ code: "custom", path: ["year"], message: "Year is required" });
  }
});

export type ListingWriteInput = z.infer<typeof listingWriteSchema>;

export const listingActionSchema = z.object({
  action: z.enum([
    "submit",
    "pause",
    "reactivate",
    "renew",
    "sold",
    "remove",
  ]),
});
