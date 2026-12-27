import type { TokenPair } from "@/types/auth";
import { getApiUrl } from "../api/config";
import { ApiError } from "../api/errors";

/** How long a rotated pair stays reusable for requests that read the old cookie. */
const GRACE_MS = 15_000;

type InflightRefresh = {
  refreshToken: string;
  promise: Promise<TokenPair>;
  settledAt?: number;
};

const GLOBAL_KEY = "__marketsenseAuthRefresh";

type RefreshState = {
  inflight: InflightRefresh | null;
};

/**
 * Route Handlers and the Proxy may be bundled separately, so module-level state
 * is not guaranteed to be shared. Storing the single-flight entry on
 * `globalThis` keeps one refresh per process, which matters because the API
 * revokes the whole session when it sees a refresh token reused.
 */
function state(): RefreshState {
  const globalStore = globalThis as typeof globalThis & {
    [GLOBAL_KEY]?: RefreshState;
  };
  globalStore[GLOBAL_KEY] ??= { inflight: null };
  return globalStore[GLOBAL_KEY];
}

function parseBody(text: string): unknown {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Rotates the refresh token against the NestJS API.
 *
 * Concurrent callers presenting the same token share one request (single
 * flight). The settled entry is kept for a short grace window so a request that
 * read the same cookie just before rotation receives the new pair instead of
 * tripping the API's reuse detection.
 */
export async function requestTokenRefresh(
  refreshToken: string,
): Promise<TokenPair> {
  const current = state();
  const now = Date.now();

  if (
    current.inflight &&
    current.inflight.refreshToken === refreshToken &&
    (current.inflight.settledAt === undefined ||
      now - current.inflight.settledAt < GRACE_MS)
  ) {
    return current.inflight.promise;
  }

  const entry: InflightRefresh = {
    refreshToken,
    promise: (async () => {
      const response = await fetch(`${getApiUrl()}/auth/refresh`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });

      const payload = parseBody(await response.text());
      if (!response.ok) {
        throw new ApiError(response.status, payload);
      }

      return payload as TokenPair;
    })(),
  };

  current.inflight = entry;

  try {
    return await entry.promise;
  } finally {
    entry.settledAt = Date.now();
  }
}
