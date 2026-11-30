/**
 * Photography for the category tiles and the editorial cards.
 *
 * The backend's Category/GetAllCategories carries an `imageUrl` per category
 * and that is always preferred — these are the fallback for the tiles the
 * backend has no category for (Savings and Education, which are products
 * filed under Health & Life) and for the two tiles it does not cover.
 *
 * Sourced from Pexels, whose licence allows free commercial use without
 * attribution. Each id below was downloaded and looked at before being
 * committed, so none of them is a guessed id that happens to resolve.
 *
 * Two things worth knowing before these ship:
 *
 *  1. They are hot-linked from Pexels' CDN. That is fine for development and
 *     acceptable in production, but it puts a third party in the path of
 *     every app launch. Moving them into the bundle, or behind the
 *     catalogue's own `imageUrl`, is the right end state.
 *  2. The whole file is placeholder art. A category tile is the first thing
 *     a customer sees, and stock photography of someone else's car is not a
 *     brand. Design should replace these.
 */

/** Pexels serves a resized copy from query parameters, so ask for tile size. */
function pexels(id: number, width = 600) {
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
}

/** Keyed by the route slug the Insurance tab uses. */
export const CATEGORY_IMAGES: Record<string, string> = {
  // Keys being handed over at a dealership.
  motor: pexels(7144212),
  // A doctor holding a stethoscope.
  health: pexels(8376297),
  // Passports held against an aircraft window.
  travel: pexels(13688702),
  // A modern house exterior.
  home: pexels(8134821),
  // A coin going into a piggy bank.
  savings: pexels(3848193),
  // Graduates in gowns at a ceremony.
  education: pexels(30575960),
};

/** Artwork for the two cards in "Insurance tips" on Home. */
export const EDITORIAL_IMAGES = {
  thirdParty: pexels(7144212, 400),
  bvn: pexels(8376297, 400),
} as const;
