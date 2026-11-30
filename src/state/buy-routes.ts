import type { Href } from 'expo-router';

/**
 * The catalogue a quote came from.
 *
 * Every screen in the buy flow redirects away when it is reached without a
 * live quote — by deep link, or after the quote was cleared on success. Those
 * redirects were all hardcoded to /buy/motor, which dropped a travel
 * customer into the car shop. The quote now remembers its category, and this
 * turns it back into a route.
 *
 * Falls back to the Insurance tab rather than to Motor: with no category
 * there is nothing to guess, and the tab is where the choice is made.
 */
export function catalogueHref(category: string | null): Href {
  if (!category) return '/insurance';
  return { pathname: '/buy/[category]', params: { category } };
}
