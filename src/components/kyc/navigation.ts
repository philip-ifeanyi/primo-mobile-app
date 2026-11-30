import type { Href } from 'expo-router';

/**
 * Href for a wizard step.
 *
 * The object form rather than a template string: `/kyc/[step]` is a dynamic
 * route, and with typedRoutes turned on this is the shape expo-router can
 * actually check.
 *
 * `entry` is the step the user arrived on. The wizard moves between steps
 * with `replace`, so the navigation stack holds one entry for the whole
 * wizard and cannot remember where the user came in. Carrying it in the URL
 * means the back chevron can walk back through the steps this visit has
 * actually been through, and then leave — instead of reversing through
 * earlier sections the user never opened and finally landing on Home, which
 * is not where they came from.
 */
export function kycHref(step: number, entry?: number): Href {
  return {
    pathname: '/kyc/[step]',
    params: {
      step: String(step),
      ...(entry === undefined ? null : { entry: String(entry) }),
    },
  };
}
