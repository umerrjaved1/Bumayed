import { randomBytes } from "node:crypto";
import { AD_APPROVAL_KEY, remoteConfigFlagOn } from "@/lib/remote-config";

const CACHE_MS = 60_000;

type Cache = { at: number; approvalRequired: boolean };
type Installation = { fid: string; token: string; expiresAt: number };

let cache: Cache | null = null;
let installation: Installation | null = null;
let pending: Promise<boolean> | null = null;

function publicConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  if (!apiKey || !projectId || !appId) return null;
  return { apiKey, projectId, appId };
}

/** 22-character Firebase Installation ID, matching the client SDK. */
function generateFid(): string {
  const bytes = randomBytes(17);
  bytes[0] = 0b01110000 + (bytes[0] % 0b00010000);
  return bytes.toString("base64url").slice(0, 22);
}

async function getInstallation(config: {
  apiKey: string;
  projectId: string;
  appId: string;
}): Promise<Installation> {
  if (installation && installation.expiresAt > Date.now() + 60_000) {
    return installation;
  }
  const response = await fetch(
    `https://firebaseinstallations.googleapis.com/v1/projects/${config.projectId}/installations`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-goog-api-key": config.apiKey,
      },
      body: JSON.stringify({
        fid: generateFid(),
        authVersion: "FIS_v2",
        appId: config.appId,
        sdkVersion: "w:0.6.24",
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Firebase installation failed (${response.status})`);
  }
  const body = (await response.json()) as {
    fid?: string;
    authToken?: { token?: string; expiresIn?: string };
  };
  const token = body.authToken?.token;
  if (!token) throw new Error("Firebase installation returned no token");
  const expiresIn = Number.parseInt(body.authToken?.expiresIn ?? "3600", 10);
  installation = {
    fid: body.fid || generateFid(),
    token,
    expiresAt: Date.now() + (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000,
  };
  return installation;
}

async function fetchAdApproval(): Promise<boolean> {
  const config = publicConfig();
  if (!config) return true;
  const { fid, token } = await getInstallation(config);
  const response = await fetch(
    `https://firebaseremoteconfig.googleapis.com/v1/projects/${config.projectId}/namespaces/firebase:fetch?key=${config.apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sdk_version: "13.4.0",
        app_instance_id: fid,
        app_instance_id_token: token,
        app_id: config.appId,
        language_code: "en",
      }),
    },
  );
  if (!response.ok) {
    throw new Error(`Remote Config fetch failed (${response.status})`);
  }
  const body = (await response.json()) as { entries?: Record<string, string> };
  return remoteConfigFlagOn(body.entries?.[AD_APPROVAL_KEY]);
}

/**
 * True when a new or edited ad must wait for a moderator.
 * Reads `ad_approval` from Firebase Remote Config. On, true, or a missing
 * value requires approval. Off or false publishes the ad immediately.
 * The last good value is kept for one minute; a failed fetch keeps review on.
 */
export async function isAdApprovalRequired(): Promise<boolean> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.approvalRequired;
  if (!pending) {
    pending = fetchAdApproval()
      .then((approvalRequired) => {
        cache = { at: Date.now(), approvalRequired };
        return approvalRequired;
      })
      .catch((error) => {
        console.error("Firebase Remote Config", error);
        return cache?.approvalRequired ?? true;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}
