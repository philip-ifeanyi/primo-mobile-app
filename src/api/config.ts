/**
 * Where the backend lives.
 *
 * The API is an ABP (ASP.NET Boilerplate) service. The web portal
 * (primo-portal-nextjs) hardcodes `https://104.131.48.195:44301/api`; that
 * value is in .env.example rather than here, because a raw IP baked into a
 * shipped binary cannot be changed without a new build.
 *
 * Expo inlines EXPO_PUBLIC_* variables at build time, so this reads straight
 * from the environment and needs no app.json entry — app.json does no
 * interpolation, and an `extra` holding "${EXPO_PUBLIC_API_URL}" would ship
 * that literal string as the URL.
 */
const configured = process.env.EXPO_PUBLIC_API_URL ?? '';

/** Trailing slashes make every joined path a double-slash. */
export const API_BASE_URL = configured.replace(/\/+$/, '');

/**
 * False until a base URL is supplied, in which case the services fall back to
 * local stubs. A single explicit flag rather than a silent try/catch: when it
 * is false the app is running on fixtures, and that should be easy to grep.
 */
export const IS_API_CONFIGURED = API_BASE_URL.length > 0;

/**
 * ABP multi-tenancy. This is sent in the Authenticate body and nowhere else:
 * the issued token carries the tenant claim, so later calls need no header.
 * (Verified against the portal, which likewise sends it only at login.)
 *
 * Tenant 1 is the only tenant this deployment has. The env var exists so a
 * second deployment would not need a code change, but a missing, empty or
 * non-numeric value must fall back to 1 rather than to Number('') === 0 or
 * NaN, either of which would fail authentication with nothing to point at.
 */
const parsedTenant = Number.parseInt(process.env.EXPO_PUBLIC_TENANT_ID ?? '', 10);
export const TENANT_ID = Number.isFinite(parsedTenant) && parsedTenant > 0 ? parsedTenant : 1;

/** Anything slower than this is a hung request, not a slow one. */
export const REQUEST_TIMEOUT_MS = 20_000;

/**
 * Longer, for the calls that wait on the insurer rather than the database.
 *
 * The quote endpoints block on the insurer's own rating service, and so do
 * the vehicle lookups behind them: measured against the live backend,
 * TravelQuote ran past the 20s default and GetVehicleMakes took 43 seconds
 * to answer at all. On the default the app gave up on requests the server
 * was still working on. Raising it only for these keeps everything else
 * failing fast.
 */
export const INSURER_TIMEOUT_MS = 60_000;

/**
 * Whether the configured base URL is cleartext to somewhere off this machine.
 *
 * EXPO_PUBLIC_* values are inlined at build time, so whatever is in .env when
 * the bundle is built is what ships. http://localhost is the intended dev
 * setup (see scripts/dev-api-proxy.mjs); http:// to anything else would send
 * bearer tokens, BVNs and bank details over the network in the clear, and is
 * the kind of thing that gets copied from a teammate's .env and never noticed.
 */
const LOOPBACK = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;

export const IS_API_INSECURE =
  IS_API_CONFIGURED &&
  API_BASE_URL.toLowerCase().startsWith('http://') &&
  !LOOPBACK.test(API_BASE_URL);

if (__DEV__ && !IS_API_CONFIGURED) {
  console.warn(
    '[api] No EXPO_PUBLIC_API_URL set — running on local stubs. ' +
      'Copy .env.example to .env to talk to the real backend.'
  );
}

if (IS_API_INSECURE) {
  // Deliberately not behind __DEV__: the point is for it to be visible in a
  // build that should never have been made this way.
  console.warn(
    `[api] EXPO_PUBLIC_API_URL is cleartext HTTP to a remote host (${API_BASE_URL}). ` +
      'Every token and every KYC field is readable in transit. ' +
      'Only http://localhost is acceptable, and only for the dev proxy.'
  );
}
