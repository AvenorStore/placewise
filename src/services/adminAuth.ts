import {
  getAuthenticatedApiHeaders,
  getAuthUrl,
  getPublicApiHeaders,
  readSupabaseError,
} from "./supabaseClient";

const ADMIN_SESSION_STORAGE_KEY = "lindenhof-admin-session-v1";
const REFRESH_MARGIN_SECONDS = 60;

export type AdminUser = {
  email: string;
  id: string;
};

export type AdminSession = {
  accessToken: string;
  expiresAt: number;
  refreshToken: string;
  user: AdminUser;
};

type AuthUserResponse = {
  email?: string;
  id: string;
};

type AuthTokenResponse = {
  access_token: string;
  expires_at?: number;
  expires_in: number;
  refresh_token: string;
  user: AuthUserResponse;
};

function toAdminSession(payload: AuthTokenResponse): AdminSession {
  return {
    accessToken: payload.access_token,
    expiresAt:
      payload.expires_at ??
      Math.floor(Date.now() / 1000) + payload.expires_in,
    refreshToken: payload.refresh_token,
    user: {
      email: payload.user.email ?? "",
      id: payload.user.id,
    },
  };
}

function storeAdminSession(session: AdminSession) {
  window.localStorage.setItem(
    ADMIN_SESSION_STORAGE_KEY,
    JSON.stringify(session),
  );
}

export function clearAdminSession() {
  window.localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
}

export function getStoredAdminSession() {
  const rawSession = window.localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);

  if (!rawSession) {
    return null;
  }

  try {
    const session = JSON.parse(rawSession) as Partial<AdminSession>;

    if (
      typeof session.accessToken !== "string" ||
      typeof session.refreshToken !== "string" ||
      typeof session.expiresAt !== "number" ||
      !session.user ||
      typeof session.user.id !== "string"
    ) {
      clearAdminSession();
      return null;
    }

    return session as AdminSession;
  } catch {
    clearAdminSession();
    return null;
  }
}

export async function signInAdmin(email: string, password: string) {
  const response = await fetch(getAuthUrl("token?grant_type=password"), {
    body: JSON.stringify({ email, password }),
    headers: getPublicApiHeaders(),
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(
      await readSupabaseError(
        response,
        "Login fehlgeschlagen. Bitte E-Mail und Passwort pruefen.",
      ),
    );
  }

  const session = toAdminSession((await response.json()) as AuthTokenResponse);
  storeAdminSession(session);
  return session;
}

export async function refreshAdminSession(session: AdminSession) {
  const response = await fetch(getAuthUrl("token?grant_type=refresh_token"), {
    body: JSON.stringify({ refresh_token: session.refreshToken }),
    headers: getPublicApiHeaders(),
    method: "POST",
  });

  if (!response.ok) {
    clearAdminSession();
    return null;
  }

  const nextSession = toAdminSession(
    (await response.json()) as AuthTokenResponse,
  );
  storeAdminSession(nextSession);
  return nextSession;
}

export async function getActiveAdminSession() {
  const session = getStoredAdminSession();

  if (!session) {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);

  if (session.expiresAt > now + REFRESH_MARGIN_SECONDS) {
    return session;
  }

  return refreshAdminSession(session);
}

export async function signOutAdmin(session = getStoredAdminSession()) {
  try {
    if (session) {
      await fetch(getAuthUrl("logout"), {
        headers: getAuthenticatedApiHeaders(session.accessToken),
        method: "POST",
      });
    }
  } finally {
    clearAdminSession();
  }
}
