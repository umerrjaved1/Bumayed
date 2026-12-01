/** Firebase Remote Config parameter. On = a moderator must approve the ad. */
export const AD_APPROVAL_KEY = "ad_approval";

/**
 * Same truthy set as Firebase `getBoolean`: 1, true, t, yes, y, on.
 * A missing or blank value stays on, so a failed fetch still requires review.
 */
export function remoteConfigFlagOn(value: string | undefined | null): boolean {
  if (value == null || value.trim() === "") return true;
  switch (value.trim().toLowerCase()) {
    case "1":
    case "true":
    case "t":
    case "yes":
    case "y":
    case "on":
      return true;
    default:
      return false;
  }
}
