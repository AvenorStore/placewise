const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (import.meta.env.DEV) {
  console.info("[Lindenhof] Supabase runtime config", {
    hasPublishableKey: Boolean(SUPABASE_PUBLISHABLE_KEY),
    hasUrl: Boolean(SUPABASE_URL),
    url: SUPABASE_URL ?? "",
  });
}

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

function requireSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      "Supabase ist nicht konfiguriert. Bitte VITE_SUPABASE_URL und VITE_SUPABASE_PUBLISHABLE_KEY setzen.",
    );
  }

  return {
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    url: SUPABASE_URL.replace(/\/$/, ""),
  };
}

export function getRestUrl(path: string) {
  const config = requireSupabaseConfig();
  return `${config.url}/rest/v1/${path}`;
}

export function getAuthUrl(path: string) {
  const config = requireSupabaseConfig();
  return `${config.url}/auth/v1/${path}`;
}

export function getPublicApiHeaders() {
  const config = requireSupabaseConfig();

  return {
    apikey: config.publishableKey,
    Authorization: `Bearer ${config.publishableKey}`,
    "Content-Type": "application/json",
  };
}

export function getAuthenticatedApiHeaders(accessToken: string) {
  const config = requireSupabaseConfig();

  return {
    apikey: config.publishableKey,
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
}

export async function readSupabaseError(response: Response, fallback: string) {
  const data = (await response.json().catch(() => null)) as
    | { error_description?: string; msg?: string; message?: string }
    | null;

  return data?.error_description ?? data?.msg ?? data?.message ?? fallback;
}
