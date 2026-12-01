"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { appLocale } from "@/lib/locale";
import { Loader2, Mail, Store, TriangleAlert, UserRound } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/auth/password-field";
import { savePending } from "@/components/auth/pending-store";
import { PhoneField } from "@/components/auth/phone-field";
import {
  GCC_COUNTRIES,
  gccByDial,
  isValidPhone,
  normalizePhoneInput,
} from "@/modules/auth/phone";
import { cn } from "@/lib/utils";

type Field =
  | "displayName"
  | "businessName"
  | "contact"
  | "email"
  | "phone"
  | "password"
  | "terms";
type Stage = "idle" | "creating" | "signingIn";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="flex items-start gap-1.5 text-sm text-destructive"
    >
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

const LEAD_ICON =
  "pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary";

export function RegisterForm({
  initialType = "individual",
  defaultDial = "971",
}: {
  /** "dealer" when arriving from "Explore dealer packages" (?type=dealer). */
  initialType?: "individual" | "dealer";
  /** Country code pre-selected from where the visitor is (for example "966"). */
  defaultDial?: string;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [accountType, setAccountType] = useState<"individual" | "dealer">(
    initialType,
  );
  const [displayName, setDisplayName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dial, setDial] = useState(defaultDial);
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const formRef = useRef<HTMLFormElement>(null);
  const pending = stage !== "idle";

  function clear(field: Field) {
    setErrors((e) => {
      if (!e[field] && !(field === "email" || field === "phone")) return e;
      const next = { ...e, [field]: undefined };
      if (field === "email" || field === "phone") next.contact = undefined;
      return next;
    });
    setFormError(null);
  }

  /** Checks everything up front, so the person sees every problem at once. */
  function validate() {
    const found: Partial<Record<Field, string>> = {};
    const phoneE164 = normalizePhoneInput(phone, dial);
    if (displayName.trim().length < 2) found.displayName = t("errName");
    if (accountType === "dealer" && businessName.trim().length < 2) {
      found.businessName = t("errBusiness");
    }
    if (!email.trim() && !phone.trim()) found.contact = t("errContact");
    if (email.trim() && !EMAIL_RE.test(email.trim()))
      found.email = t("errEmail");
    if (phone.trim() && !isValidPhone(phoneE164)) {
      found.phone = t("errPhone", {
        example: (gccByDial(dial) ?? GCC_COUNTRIES[0]!).example,
      });
    }
    if (password.length < 8) found.password = t("errPassword");
    if (!terms) found.terms = t("errTerms");
    return found;
  }

  function focusFirst(found: Partial<Record<Field, string>>) {
    const order: Field[] = [
      "displayName",
      "businessName",
      "contact",
      "email",
      "phone",
      "password",
      "terms",
    ];
    const first = order.find((f) => found[f]);
    if (!first) return;
    const id =
      first === "contact" ? "phone" : first === "terms" ? "acceptTerms" : first;
    const el = formRef.current?.querySelector<HTMLElement>(`#${id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError(t("fixFields"));
      focusFirst(found);
      return;
    }

    const phoneE164 = normalizePhoneInput(phone, dial);
    const emailTrim = email.trim();
    setStage("creating");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          accountType,
          email: emailTrim,
          phone: phoneE164,
          password,
          locale: appLocale(locale),
          businessName:
            accountType === "dealer" ? businessName.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data?.error?.message ?? t("errors.generic"));
        setStage("idle");
        return;
      }

      const mode = data.verification as string | undefined;
      // Keep the address out of the URL; the next screen reads it from the tab.
      savePending({
        email: emailTrim || undefined,
        identifier: emailTrim || phoneE164,
      });

      if (mode === "email_sent" || mode === "email_failed") {
        // A link must be opened before signing in: go straight to "check your inbox".
        router.replace(`/auth/verify-pending?mode=${mode}`);
        return;
      }

      // Account is already active: sign them in so the next screen can move them forward.
      setStage("signingIn");
      const login = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: emailTrim || phoneE164, password }),
      }).catch(() => null);
      if (login?.ok) {
        router.replace(`/auth/verify-pending?mode=${mode ?? "phone_only"}`);
        router.refresh();
      } else {
        // Most likely these details were already registered: send them to sign in.
        router.replace("/auth/login?registered=1");
      }
    } catch {
      setFormError(t("errors.generic"));
      setStage("idle");
    }
  }

  const invalid = (f: Field) => !!errors[f] || undefined;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5">
      <div
        role="group"
        aria-label={t("accountType")}
        className="grid grid-cols-2 gap-2"
      >
        {(["individual", "dealer"] as const).map((type) => {
          const TypeIcon = type === "dealer" ? Store : UserRound;
          const on = accountType === type;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={on}
              onClick={() => setAccountType(type)}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3 text-start transition-all duration-200",
                on
                  ? "border-primary bg-primary/[0.04] ring-1 ring-primary"
                  : "border-input bg-background hover:border-foreground/30",
              )}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg transition-colors",
                  on
                    ? "bg-primary text-accent"
                    : "bg-muted text-muted-foreground",
                )}
              >
                <TypeIcon className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{t(type)}</span>
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded-full border",
                      on
                        ? "border-primary bg-primary"
                        : "border-input bg-background",
                    )}
                  >
                    {on && (
                      <span className="size-1.5 rounded-full bg-primary-foreground" />
                    )}
                  </span>
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                  {type === "dealer" ? t("dealerHint") : t("individualHint")}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <Label htmlFor="displayName">{t("displayName")}</Label>
        <div className="group relative">
          <UserRound className={LEAD_ICON} aria-hidden />
          <Input
            id="displayName"
            name="displayName"
            value={displayName}
            onChange={(e) => {
              setDisplayName(e.target.value);
              clear("displayName");
            }}
            autoComplete="name"
            aria-invalid={invalid("displayName")}
            aria-describedby="displayName-error"
            className="ps-10"
          />
        </div>
        <FieldError id="displayName-error" message={errors.displayName} />
      </div>

      {accountType === "dealer" && (
        <div className="space-y-2">
          <Label htmlFor="businessName">{t("businessName")}</Label>
          <div className="group relative">
            <Store className={LEAD_ICON} aria-hidden />
            <Input
              id="businessName"
              name="businessName"
              value={businessName}
              onChange={(e) => {
                setBusinessName(e.target.value);
                clear("businessName");
              }}
              autoComplete="organization"
              aria-invalid={invalid("businessName")}
              aria-describedby="businessName-error"
              className="ps-10"
            />
          </div>
          <FieldError id="businessName-error" message={errors.businessName} />
        </div>
      )}

      <div className="space-y-4">
        <div>
          <p className="text-sm font-semibold">
            {t("mobileLabel")} / {t("emailLabel")}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t("contactHint")}
          </p>
        </div>
        <FieldError id="contact-error" message={errors.contact} />
        <PhoneField
          id="phone"
          label={t("mobileLabel")}
          dial={dial}
          onDialChange={(d) => {
            setDial(d);
            clear("phone");
          }}
          value={phone}
          onValueChange={(v) => {
            setPhone(v);
            clear("phone");
          }}
          invalid={!!errors.phone || !!errors.contact}
          error={errors.phone}
          helpText={t("phoneHelp")}
          describedBy="phone-hint phone-error"
        />
        <div className="flex items-center gap-3" aria-hidden>
          <span className="h-px flex-1 bg-border" />
          <span className="text-xs font-medium text-muted-foreground">
            {t("or")}
          </span>
          <span className="h-px flex-1 bg-border" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">{t("emailLabel")}</Label>
          <div className="group relative" dir="ltr">
            <Mail className={LEAD_ICON} aria-hidden />
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              dir="ltr"
              autoComplete="email"
              placeholder="name@email.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clear("email");
              }}
              aria-invalid={invalid("email") || invalid("contact")}
              aria-describedby="email-error"
              className="ps-10 text-start"
            />
          </div>
          <FieldError id="email-error" message={errors.email} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">{t("password")}</Label>
        <PasswordField
          id="password"
          name="password"
          value={password}
          onChange={(v) => {
            setPassword(v);
            clear("password");
          }}
          autoComplete="new-password"
          invalid={!!errors.password}
          showStrength
          describedBy="password-hint password-error"
        />
        <p id="password-hint" className="text-xs text-muted-foreground">
          {t("passwordHint")}
        </p>
        <FieldError id="password-error" message={errors.password} />
      </div>

      <div className="space-y-2">
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border p-3 transition-colors",
            errors.terms
              ? "border-destructive bg-destructive/5"
              : terms
                ? "border-primary/30 bg-primary/[0.04]"
                : "border-input",
          )}
        >
          <input
            id="acceptTerms"
            name="acceptTerms"
            type="checkbox"
            checked={terms}
            onChange={(e) => {
              setTerms(e.target.checked);
              clear("terms");
            }}
            aria-invalid={invalid("terms")}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <Label
            htmlFor="acceptTerms"
            className="text-sm leading-snug font-normal"
          >
            <span>
              {t.rich("acceptTerms", {
                terms: (chunks) => (
                  <Link
                    href="/terms"
                    className="font-medium text-primary underline"
                  >
                    {chunks}
                  </Link>
                ),
                privacy: (chunks) => (
                  <Link
                    href="/privacy"
                    className="font-medium text-primary underline"
                  >
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </Label>
        </div>
        <FieldError id="terms-error" message={errors.terms} />
      </div>

      {/* Errors sit right above the button, where the eye already is */}
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{formError}</span>
        </div>
      )}

      <Button
        type="submit"
        variant="accent"
        size="xl"
        className="w-full"
        disabled={pending}
      >
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {stage === "signingIn"
          ? t("signingYouIn")
          : stage === "creating"
            ? t("creating")
            : t("createAccount")}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link
          href="/auth/login"
          className="font-semibold text-accent-strong hover:underline"
        >
          {t("signIn")}
        </Link>
      </p>
    </form>
  );
}
