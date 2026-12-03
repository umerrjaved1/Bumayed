"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/auth/password-field";
import type { MyProfile } from "@/modules/account/service";

const card = "rounded-xl border bg-card p-5 sm:p-6";

export function ProfileForm({ initial }: { initial: MyProfile }) {
  const t = useTranslations("profile");
  const router = useRouter();

  const [displayName, setDisplayName] = useState(initial.displayName);
  const [whatsapp, setWhatsapp] = useState(initial.whatsappNumber ?? "");
  const [lang, setLang] = useState<"en" | "ar">(initial.preferredLocale);
  const [saving, setSaving] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [changing, setChanging] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          displayName,
          whatsappNumber: whatsapp.trim() || null,
          preferredLocale: lang,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = body?.error?.code;
        toast.error(
          code === "INVALID_PHONE"
            ? t("errorPhone")
            : code === "INVALID_NAME"
              ? t("errorName")
              : t("errorGeneric"),
        );
        return;
      }
      setWhatsapp(body.profile?.whatsappNumber ?? "");
      toast.success(t("saved"));
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    if (next !== confirm) return setPwError(t("errorMismatch"));
    if (next.length < 8) return setPwError(t("errorWeak"));
    setChanging(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = body?.error?.code as string | undefined;
        const map: Record<string, string> = {
          WRONG_PASSWORD: t("errorWrongPassword"),
          WEAK_PASSWORD: t("errorWeak"),
          SAME_PASSWORD: t("errorSame"),
          RATE_LIMITED: t("errorRateLimited"),
        };
        return setPwError((code && map[code]) || t("errorGeneric"));
      }
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success(t("passwordChanged"));
    } finally {
      setChanging(false);
    }
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="account-info" className={card}>
        <h2 id="account-info" className="font-heading text-lg font-bold">
          {t("accountTitle")}
        </h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-muted-foreground">{t("email")}</dt>
          <dd className="font-medium" dir="ltr">
            {initial.email ?? "—"}
          </dd>
          <dt className="text-muted-foreground">{t("loginPhone")}</dt>
          <dd className="font-medium" dir="ltr">
            {initial.phone ?? "—"}
          </dd>
          <dt className="text-muted-foreground">{t("memberSince")}</dt>
          <dd className="font-medium">{initial.memberSince.slice(0, 10)}</dd>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">{t("loginHint")}</p>
      </section>

      <form
        onSubmit={saveProfile}
        aria-labelledby="details-title"
        className={card}
      >
        <h2 id="details-title" className="font-heading text-lg font-bold">
          {t("detailsTitle")}
        </h2>
        <div className="mt-4 grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="p-name">{t("displayName")}</Label>
            <Input
              id="p-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              minLength={2}
              maxLength={60}
              autoComplete="name"
            />
            <p className="text-xs text-muted-foreground">
              {t("displayNameHint")}
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="p-wa">{t("whatsapp")}</Label>
            <Input
              id="p-wa"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              inputMode="tel"
              dir="ltr"
              placeholder="+9715XXXXXXXX"
              autoComplete="tel"
              maxLength={20}
            />
            <p className="text-xs text-muted-foreground">{t("whatsappHint")}</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="p-lang">{t("language")}</Label>
            <select
              id="p-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value === "ar" ? "ar" : "en")}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>
        </div>
        <Button type="submit" className="mt-5" disabled={saving}>
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {t("save")}
        </Button>
      </form>

      {initial.hasPassword && (
        <form
          onSubmit={changePassword}
          aria-labelledby="pw-title"
          className={card}
        >
          <h2 id="pw-title" className="font-heading text-lg font-bold">
            {t("passwordTitle")}
          </h2>
          <div className="mt-4 grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="pw-current">{t("currentPassword")}</Label>
              <PasswordField
                id="pw-current"
                name="currentPassword"
                value={current}
                onChange={setCurrent}
                autoComplete="current-password"
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pw-new">{t("newPassword")}</Label>
              <PasswordField
                id="pw-new"
                name="newPassword"
                value={next}
                onChange={setNext}
                autoComplete="new-password"
                required
                minLength={8}
                showStrength
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pw-confirm">{t("confirmPassword")}</Label>
              <PasswordField
                id="pw-confirm"
                name="confirmPassword"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
                required
                minLength={8}
              />
            </div>
          </div>
          {pwError && (
            <p
              role="alert"
              className="mt-3 text-sm font-medium text-destructive"
            >
              {pwError}
            </p>
          )}
          <Button
            type="submit"
            variant="outline"
            className="mt-5"
            disabled={changing}
          >
            {changing && (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            )}
            {t("changePassword")}
          </Button>
        </form>
      )}
    </div>
  );
}
