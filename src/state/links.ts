import { Linking } from 'react-native';

/**
 * Opening a URL that came from the server.
 *
 * Linking.openURL hands whatever it is given to the OS, which dispatches on
 * the scheme — so a value the app did not construct itself must be checked
 * before it gets there. The certificate URL on a policy is the live example:
 * it arrives in UserProductDto.certificateUrl, and the app had been passing
 * it straight to openURL. A row whose certificateUrl read `primo://...`
 * would re-enter this app through its own deep-link scheme; one reading
 * `tel:` or an installed app's scheme would leave it entirely.
 *
 * None of that requires the backend to be hostile — a bad migration or a
 * mis-set field is enough. The caller only ever wants to open a document on
 * the web, so only https is accepted, and anything else is dropped rather
 * than guessed at.
 *
 * Deliberately not `new URL()`: React Native's URL is a partial polyfill
 * whose `protocol` getter has come and gone between versions, and a parser
 * that throws or returns undefined would fail open here.
 */

/** https, with a host, and nothing that could split the string downstream. */
export function isHttpsUrl(raw: string | null | undefined): boolean {
  if (typeof raw !== 'string') return false;
  const url = raw.trim();
  if (url.length === 0) return false;
  // Whitespace and control characters cannot appear in a URL, and are how a
  // crafted value smuggles a second one past a naive prefix check.
  if (/[\s\u0000-\u001f\u007f]/.test(url)) return false;
  return /^https:\/\/[^/?#]+/i.test(url);
}

/**
 * Opens a server-supplied https URL, or does nothing.
 *
 * Returns whether it opened, so a caller can say so; the screens currently
 * ignore it, because a certificate link that silently does nothing is a
 * better outcome than an alert about a URL the user never saw.
 */
export async function openHttpsUrl(
  raw: string | null | undefined
): Promise<boolean> {
  if (!isHttpsUrl(raw)) {
    if (__DEV__) {
      console.warn(`[links] refused to open a non-https URL: ${String(raw)}`);
    }
    return false;
  }

  try {
    await Linking.openURL(raw!.trim());
    return true;
  } catch {
    // No handler for it, or the OS refused. Nothing useful to retry with.
    return false;
  }
}
