import {
  confirmPayment,
  fetchAppliances,
  fetchCategories,
  fetchProducts,
  fetchTravelCountries,
  fetchVehicleMakes,
  fetchVehicleModels,
  generatePolicyDocument,
  isPaymentSuccessful,
  requestHealthQuote,
  requestHomeQuote,
  requestTargetQuote,
  requestTravelQuote,
  requestVehicleQuote,
  type Product as ApiProduct,
  type Quote as ApiQuote,
} from '@/api/buy';
import { CHANNELS } from '@/api/buy';
import { IS_API_CONFIGURED } from '@/api/config';
import { fetchUserPolicies } from '@/api/policies';
import { peekUserId } from '@/api/tokens';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';

import {
  addPolicy,
  formatNaira,
  readQuote,
  setQuote,
  type CoverLine,
  type Policy,
  type QuoteResult,
  type QuoteState,
  type TargetDetails,
} from './app';
import {
  addDays,
  formatDayAndMonth,
  formatShortDate,
  toIsoDate,
  today,
} from './dates';

/**
 * The catalogue and everything the buy flow sends outward.
 *
 * Two sources, deliberately. When EXPO_PUBLIC_API_URL is set this calls the
 * real endpoints in api/buy.ts; when it is not, it falls back to the fixtures
 * below so the flow is still walkable offline. That fallback is not dead
 * code at the moment — the backend's certificate is expired, so it is the
 * path that actually runs. See api/config.ts.
 *
 * The screens read the catalogue synchronously (`productsFor`, `modelsFor`),
 * which the API cannot satisfy on its own. So the loaders below fill a cache
 * and notify subscribers, and `useCatalogue()` re-renders the screens when
 * real data lands. Same useSyncExternalStore arrangement as state/app.ts.
 */

const PRICING_DELAY_MS = 2200;
const PAYMENT_DELAY_MS = 2600;
const QUOTE_VALID_DAYS = 30;

export type Product = {
  id: string;
  /**
   * The backend's own id, which VehicleQuote takes as `productId`. Null for a
   * fixture product, which is how `priceQuote` knows it cannot really quote.
   */
  apiId: number | null;
  categoryId: string;
  name: string;
  underwriter: string;
  /** Underwriter's own code for the product, shown on the checkout summary. */
  code: string;
  description: string;
  premiumMonthly: number;
  popular?: boolean;
  /**
   * Plan tiers within the product, e.g. Silver / Gold. HealthQuote takes one
   * as `subCode`; empty for every other category.
   */
  subCodes: string[];
  /** The product's own artwork, which the catalogue carries per product. */
  imageUrl: string | null;
  /**
   * Built per quote, because own-damage cover is the sum insured. Empty for
   * a product that came from the API, which carries no cover breakdown.
   */
  coverLines: (coverAmount: number) => CoverLine[];
};

/**
 * Offline fallback for Product/GetAll. Kept because the real catalogue gives
 * a name, code, description and price but no underwriter and no cover
 * breakdown, both of which the design shows — so these also document the
 * shape the catalogue still owes us.
 */
export const PRODUCTS: Product[] = [
  {
    id: 'mot-cmp-02',
    apiId: null,
    categoryId: 'motor',
    name: 'Comprehensive Motor',
    underwriter: 'Leadway Assurance',
    code: 'MOT-CMP-02',
    description:
      'Accident, fire, theft and third-party liability up to ₦3m.',
    premiumMonthly: 9750,
    popular: true,
    subCodes: [],
    imageUrl: null,
    coverLines: (value) => [
      { label: 'Own damage', value: formatNaira(value) },
      { label: 'Third-party property', value: formatNaira(3_000_000) },
      { label: 'Fire & theft', value: 'Included' },
      { label: 'Excess', value: formatNaira(50_000) },
    ],
  },
  {
    id: 'mot-tpp-01',
    apiId: null,
    categoryId: 'motor',
    name: 'Third-Party Plus',
    underwriter: 'AXA Mansard',
    code: 'MOT-TPP-01',
    description: 'Statutory third-party cover with ₦1m property damage limit.',
    premiumMonthly: 1540,
    subCodes: [],
    imageUrl: null,
    coverLines: () => [
      { label: 'Own damage', value: 'Not covered' },
      { label: 'Third-party property', value: formatNaira(1_000_000) },
      { label: 'Fire & theft', value: 'Not covered' },
      { label: 'Excess', value: formatNaira(25_000) },
    ],
  },
  {
    id: 'mot-rid-03',
    apiId: null,
    categoryId: 'motor',
    name: 'Ride-hailing Cover',
    underwriter: 'Custodian Insurance',
    code: 'MOT-RID-03',
    description:
      'Commercial use for Bolt and Uber drivers, passenger liability included.',
    premiumMonthly: 14300,
    subCodes: [],
    imageUrl: null,
    coverLines: (value) => [
      { label: 'Own damage', value: formatNaira(value) },
      { label: 'Third-party property', value: formatNaira(3_000_000) },
      { label: 'Passenger liability', value: 'Included' },
      { label: 'Excess', value: formatNaira(75_000) },
    ],
  },

  // One product per remaining category, so every quote form can be walked
  // offline. These five carry no cover breakdown on purpose: the real
  // catalogue does not describe cover either, so the quote result falls
  // through to `derivedCoverLines` exactly as it will in production.
  {
    id: 'hea-fam-01',
    apiId: null,
    categoryId: 'health',
    name: 'Family Health Plan',
    underwriter: 'Hygeia HMO',
    code: 'HEA-FAM-01',
    description:
      'Outpatient, inpatient and maternity cover at over 300 hospitals.',
    premiumMonthly: 18500,
    popular: true,
    // Exercises the plan picker; a real product carries these as `subCodes`.
    subCodes: ['Bronze', 'Silver', 'Gold'],
    imageUrl: null,
    coverLines: () => [],
  },
  {
    id: 'tra-wld-01',
    apiId: null,
    categoryId: 'travel',
    name: 'Worldwide Travel',
    underwriter: 'Leadway Assurance',
    code: 'TRA-WLD-01',
    description:
      'Medical emergencies, cancellation and lost luggage, anywhere you fly.',
    premiumMonthly: 7400,
    subCodes: [],
    imageUrl: null,
    coverLines: () => [],
  },
  {
    id: 'hom-hld-01',
    apiId: null,
    categoryId: 'home',
    name: 'Householder Cover',
    underwriter: 'AXA Mansard',
    code: 'HOM-HLD-01',
    description:
      'Building and contents against fire, flood, burglary and storm.',
    premiumMonthly: 11200,
    subCodes: [],
    imageUrl: null,
    coverLines: () => [],
  },
  {
    id: 'sav-tgt-01',
    apiId: null,
    categoryId: 'savings',
    name: 'Target Savings',
    underwriter: 'Custodian Life',
    code: 'SAV-TGT-01',
    description: 'Save to a figure, with life cover included while you do.',
    premiumMonthly: 25000,
    subCodes: [],
    imageUrl: null,
    coverLines: () => [],
  },
  {
    id: 'edu-fee-01',
    apiId: null,
    categoryId: 'education',
    name: 'School Fees Plan',
    underwriter: 'Custodian Life',
    code: 'EDU-FEE-01',
    description:
      "Fees keep being paid even if you're no longer there to pay them.",
    premiumMonthly: 31000,
    subCodes: [],
    imageUrl: null,
    coverLines: () => [],
  },
];

/* ------------------------------------------------------------- fixtures */

/**
 * Offline fallback only. The real list comes from Insurance/GetVehicleMakes,
 * where a make has an opaque string id; here the name doubles as the id,
 * which is why MakeOption carries both rather than being a bare string.
 */
const FIXTURE_MAKES = [
  'Toyota',
  'Honda',
  'Lexus',
  'Mercedes-Benz',
  'Kia',
  'Hyundai',
  'Nissan',
  'Ford',
  'Mitsubishi',
  'Peugeot',
];

/**
 * Offline fallbacks for GetTravelCountries and Applicance/GetAll.
 *
 * Short lists on purpose — enough to exercise the pickers, not an attempt to
 * mirror an insurer's schedule.
 */
const FIXTURE_COUNTRIES: { code: string; name: string }[] = [
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'FR', name: 'France' },
  { code: 'ZA', name: 'South Africa' },
  { code: 'GH', name: 'Ghana' },
  { code: 'CA', name: 'Canada' },
];

const FIXTURE_APPLIANCES = [
  'Television',
  'Refrigerator',
  'Washing machine',
  'Air conditioner',
  'Generator',
  'Laptop',
  'Sound system',
  'Microwave',
];

/** Offline fallback for Insurance/GetVehicleModel, keyed by the name above. */
const FIXTURE_MODELS: Record<string, string[]> = {
  Toyota: ['Corolla', 'Camry', 'RAV4', 'Hilux', 'Highlander', 'Avensis'],
  Honda: ['Accord', 'Civic', 'CR-V', 'Pilot'],
  Lexus: ['ES 350', 'RX 350', 'GX 460', 'IS 250'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'GLK', 'ML'],
  Kia: ['Rio', 'Sportage', 'Picanto', 'Sorento'],
  Hyundai: ['Elantra', 'Tucson', 'Santa Fe', 'Accent'],
  Nissan: ['Altima', 'Rogue', 'Pathfinder', 'Sentra'],
  Ford: ['Focus', 'Escape', 'Explorer', 'Edge'],
  Mitsubishi: ['Lancer', 'Outlander', 'Pajero'],
  Peugeot: ['301', '508', '3008'],
};

/* ----------------------------------------------------- catalogue cache */

export type LookupStatus = 'idle' | 'loading' | 'ready' | 'error';

export type MakeOption = { id: string; name: string };
export type ModelOption = { id: string; name: string };
/** `id` is the country code, `name` the country name the API wants sent. */
export type CountryOption = { id: string; name: string };

type Catalogue = {
  /** Keyed by the category id the screens route on. */
  products: Record<string, Product[]>;
  makes: MakeOption[];
  /** Keyed by make id, because that is what the models endpoint takes. */
  models: Record<string, ModelOption[]>;
  /**
   * How the two vehicle lookups went.
   *
   * Tracked because failing them is not the same as them being empty: the
   * quote needs the insurer's own make and model ids, so a failed lookup
   * has to stop the flow rather than quietly offer something else.
   */
  makesStatus: LookupStatus;
  modelsStatus: Record<string, LookupStatus>;
  /**
   * Travel destinations, keyed by the catalogue's product id. Per product
   * rather than global: GetTravelCountries takes a ProductId, because a
   * Schengen plan and a worldwide plan do not cover the same countries.
   */
  travelCountries: Record<string, CountryOption[]>;
  /** Household items a home policy can itemise. */
  appliances: string[];
  /**
   * Artwork per route slug, from the category's own `imageUrl`.
   *
   * The catalogue has carried this all along and the tiles ignored it,
   * showing a grey placeholder instead.
   */
  categoryImages: Record<string, string>;
};

let catalogue: Catalogue = {
  products: {},
  makes: [],
  models: {},
  travelCountries: {},
  appliances: [],
  categoryImages: {},
  makesStatus: 'idle',
  modelsStatus: {},
};

const listeners = new Set<() => void>();

function emitCatalogue() {
  catalogue = { ...catalogue };
  listeners.forEach((listener) => listener());
}

function subscribeCatalogue(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Re-renders a screen when the catalogue arrives. The selector keeps a screen
 * that only wants makes from re-rendering when products change.
 */
export function useCatalogue<T>(select: (catalogue: Catalogue) => T): T {
  return useSyncExternalStore(
    subscribeCatalogue,
    () => select(catalogue),
    () => select(catalogue)
  );
}

/**
 * The API gives a product a name, code, description and price, but no
 * underwriter and no cover breakdown — both of which the design shows. The
 * underwriter is left blank rather than invented.
 *
 * `coverLines` is deliberately empty: the catalogue does not say what a
 * product covers, and the previous version of this function invented an
 * "Own damage" row for every product, which is wrong for five of the six
 * categories. When this is empty the quote result falls back to
 * `derivedCoverLines`, which only restates figures the customer typed.
 */
function toProduct(product: ApiProduct, categoryId: string): Product {
  return {
    id: String(product.id),
    apiId: product.id,
    categoryId,
    name: product.name,
    underwriter: '',
    code: product.code,
    description: product.description ?? '',
    premiumMonthly: product.price,
    subCodes: product.subCodes ?? [],
    imageUrl: product.imageUrl,
    coverLines: () => [],
  };
}

/**
 * Resolves the route's slug ("motor") to the backend's numeric category id.
 *
 * The two vocabularies are unrelated: the app routes on a slug, and
 * Product/GetAll filters on an int. Category/GetAllCategories carries a
 * `name` and a `code`, so the slug is matched against both, case- and
 * punctuation-insensitively — "health" should find "Health & Life", and
 * "motor" should find either "Motor" or a code like "MOT".
 */
async function resolveCategoryId(slug: string): Promise<number | undefined> {
  await loadCategories();

  // loadCategories always leaves this set, even when the request failed.
  const ids = categoryIds ?? {};

  const wanted = normalise(slug);
  const exact = ids[wanted];
  if (exact !== undefined) return exact;

  // "health" against "healthlife": a prefix match is the common case.
  const key = Object.keys(ids).find(
    (candidate) => candidate.startsWith(wanted) || wanted.startsWith(candidate)
  );
  return key ? ids[key] : undefined;
}

function normalise(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Resolved once per launch; the category list does not change mid-session. */
let categoryIds: Record<string, number> | null = null;

/**
 * Reads Category/GetAllCategories once, keeping both what the slugs resolve
 * to and the artwork each category carries.
 *
 * Exported because the Insurance tab needs the images without wanting any
 * products: it renders six tiles before the user has picked one.
 */
export async function loadCategories(): Promise<void> {
  if (categoryIds !== null) return;

  try {
    const categories = await fetchCategories();
    categoryIds = {};
    const images: Record<string, string> = {};

    for (const category of categories) {
      for (const key of [category.name, category.code]) {
        if (key) categoryIds[normalise(key)] = category.id;
      }
      // Keyed the same way a slug is matched, so a tile can find its
      // picture without a second pass over the list.
      if (category.imageUrl && category.name) {
        images[normalise(category.name)] = category.imageUrl;
      }
    }

    catalogue.categoryImages = images;
    emitCatalogue();
  } catch {
    categoryIds = {};
  }
}

/**
 * Slugs that have no category of their own on the backend.
 *
 * Category/GetAllCategories returns four categories — Home, Motor,
 * Health & Life and Travel — but Insurance/ exposes six quote endpoints.
 * The two extra ones are not unused: "Education Target Insurance" and
 * "Savings plan" are real, purchasable products, filed under Health & Life
 * because there is nowhere else to put them.
 *
 * That leaves no category to route on, and routing on the category alone
 * would price a savings plan through HealthQuote — wrong endpoint, wrong
 * payload. (The web portal has this bug today: it maps category *name* to
 * form and expects "Savings Insurance" and "Education Insurance" categories
 * that this backend does not have, so both products fall through to the
 * health form.)
 *
 * So those two tiles borrow the Health & Life category and filter it down,
 * and Health & Life excludes what they take. Every product then appears
 * under exactly one tile, and every tile has exactly one quote endpoint.
 *
 * ASSUMPTION, not contract: nothing in swagger or in the catalogue says
 * which endpoint prices which product. These two names line up one-to-one
 * with EducationTargetQuote and SavingsQuote, which is the best evidence
 * available, but it is worth confirming with whoever owns the catalogue —
 * and the right fix is a category per product line, set in the admin panel.
 */
const BORROWED_CATEGORIES: {
  slug: string;
  from: string;
  match: RegExp;
}[] = [
  { slug: 'education', from: 'health', match: /education/i },
  { slug: 'savings', from: 'health', match: /savings/i },
];

/** GET Product/GetAll?CategoryId= — falls back to the fixtures. */
export async function loadProducts(categoryId: string): Promise<void> {
  if (!IS_API_CONFIGURED) {
    catalogue.products[categoryId] = fixtureProductsFor(categoryId);
    emitCatalogue();
    return;
  }

  try {
    const borrowed = BORROWED_CATEGORIES.find(
      (rule) => rule.slug === categoryId
    );
    const resolved = await resolveCategoryId(borrowed?.from ?? categoryId);

    // No category and nothing to borrow from. Calling Product/GetAll without
    // a CategoryId would return the *entire* shop under one heading, which
    // is worse than an empty list, so show nothing and let the screen's
    // empty state say so.
    if (resolved === undefined) {
      catalogue.products[categoryId] = [];
      emitCatalogue();
      return;
    }

    const products = await fetchProducts(resolved);

    const wanted = borrowed
      ? // Borrowing: take only what this tile claims.
        products.filter((product) => borrowed.match.test(product.name))
      : // Lending: give up whatever another tile claims from us.
        products.filter(
          (product) =>
            !BORROWED_CATEGORIES.some(
              (rule) =>
                rule.from === categoryId && rule.match.test(product.name)
            )
        );

    catalogue.products[categoryId] = wanted.map((product) =>
      toProduct(product, categoryId)
    );
  } catch {
    // A catalogue that will not load should not be an empty shop; the
    // fixtures at least let the flow be walked and inspected.
    catalogue.products[categoryId] = fixtureProductsFor(categoryId);
  }
  emitCatalogue();
}

/** GET Insurance/GetVehicleMakes */
export async function loadVehicleMakes(force = false): Promise<void> {
  if (!IS_API_CONFIGURED) {
    catalogue.makes = FIXTURE_MAKES.map((name) => ({ id: name, name }));
    catalogue.makesStatus = 'ready';
    emitCatalogue();
    return;
  }

  // Guarded. The quote form mounts this on every visit and the request
  // takes the better part of a minute against the live backend, so without
  // a guard three visits means three overlapping requests to the insurer.
  if (catalogue.makesStatus === 'loading') return;
  if (catalogue.makesStatus === 'ready' && !force) return;

  catalogue.makesStatus = 'loading';
  emitCatalogue();

  try {
    const makes = await fetchVehicleMakes();
    catalogue.makes = makes.map((make) => ({
      id: make.id,
      name: make.makeName,
    }));
    catalogue.makesStatus = 'ready';
  } catch {
    // NOT the fixtures. Offline they are a harmless stand-in, but against a
    // live API they are a trap: a fixture make's id is its own name, so
    // picking "Toyota" here and quoting would send makeId "Toyota" to an
    // insurer that expects one of its own identifiers. Better an empty
    // picker the form can refuse to continue past.
    catalogue.makes = [];
    catalogue.makesStatus = 'error';
  }
  emitCatalogue();
}

/** GET Insurance/GetVehicleModel?VehicleMakeId= */
export async function loadVehicleModels(makeId: string): Promise<void> {
  const status = catalogue.modelsStatus[makeId];
  if (status === 'loading' || status === 'ready') return;

  if (!IS_API_CONFIGURED) {
    catalogue.models[makeId] = (FIXTURE_MODELS[makeId] ?? []).map((name) => ({
      id: name,
      name,
    }));
    catalogue.modelsStatus[makeId] = 'ready';
    emitCatalogue();
    return;
  }

  catalogue.modelsStatus[makeId] = 'loading';
  emitCatalogue();

  try {
    const models = await fetchVehicleModels(makeId);
    catalogue.models[makeId] = models.map((model) => ({
      id: model.modelId,
      name: model.modelName,
    }));
    catalogue.modelsStatus[makeId] = 'ready';
  } catch {
    catalogue.models[makeId] = [];
    catalogue.modelsStatus[makeId] = 'error';
  }
  emitCatalogue();
}

/**
 * GET Insurance/GetTravelCountries?ProductId=
 *
 * Keyed by the catalogue's own product id rather than the backend's numeric
 * one, so a fixture product — which has no backend id at all — still gets a
 * list to pick from. The numeric id is looked up here and only used for the
 * request.
 */
export async function loadTravelCountries(productId: string): Promise<void> {
  if (catalogue.travelCountries[productId]) return;

  const apiId = productById(productId)?.apiId ?? null;

  if (!IS_API_CONFIGURED || apiId === null) {
    catalogue.travelCountries[productId] = FIXTURE_COUNTRIES.map((country) => ({
      id: country.code,
      name: country.name,
    }));
    emitCatalogue();
    return;
  }

  try {
    const countries = await fetchTravelCountries(apiId);
    catalogue.travelCountries[productId] = countries.map((country) => ({
      id: country.countryCode,
      name: country.countryName,
    }));
  } catch {
    catalogue.travelCountries[productId] = [];
  }
  emitCatalogue();
}

/** GET Applicance/GetAll */
export async function loadAppliances(): Promise<void> {
  if (catalogue.appliances.length) return;

  if (!IS_API_CONFIGURED) {
    catalogue.appliances = FIXTURE_APPLIANCES;
    emitCatalogue();
    return;
  }

  try {
    catalogue.appliances = await fetchAppliances();
  } catch {
    catalogue.appliances = [];
  }
  emitCatalogue();
}

/**
 * Stable empty arrays and memoised fixture slices.
 *
 * These feed useSyncExternalStore's getSnapshot, which must return the same
 * reference when nothing has changed — a fresh `[]` or `.filter()` result on
 * every call makes React believe the store changed on every render, which it
 * reports as "The result of getSnapshot should be cached to avoid an infinite
 * loop" and which can genuinely loop.
 */
const EMPTY_MODELS: ModelOption[] = [];
const EMPTY_COUNTRIES: CountryOption[] = [];
const fixtureProducts: Record<string, Product[]> = {};

function fixtureProductsFor(categoryId: string): Product[] {
  fixtureProducts[categoryId] ??= PRODUCTS.filter(
    (product) => product.categoryId === categoryId
  );
  return fixtureProducts[categoryId];
}

export function productsFor(categoryId: string): Product[] {
  return catalogue.products[categoryId] ?? fixtureProductsFor(categoryId);
}

export function productById(id: string | null): Product | null {
  if (!id) return null;
  for (const list of Object.values(catalogue.products)) {
    const found = list.find((product) => product.id === id);
    if (found) return found;
  }
  return PRODUCTS.find((product) => product.id === id) ?? null;
}

export function vehicleMakes(): MakeOption[] {
  return catalogue.makes;
}

export function modelsStatusFor(makeId: string | null): LookupStatus {
  if (!makeId) return 'idle';
  return catalogue.modelsStatus[makeId] ?? 'idle';
}

export function modelsFor(makeId: string | null): ModelOption[] {
  if (!makeId) return EMPTY_MODELS;
  return catalogue.models[makeId] ?? EMPTY_MODELS;
}

export function travelCountriesFor(
  productId: string | null
): CountryOption[] {
  if (!productId) return EMPTY_COUNTRIES;
  return catalogue.travelCountries[productId] ?? EMPTY_COUNTRIES;
}

/**
 * The backend's picture for a tile, if it has one.
 *
 * Takes the map rather than reading it from module state, for two reasons.
 * It makes the data dependency visible to the React Compiler — called with
 * only the slug, the compiler memoised the result on the slug alone and the
 * tiles never swapped off their fallback when the catalogue landed. And it
 * leaves the caller to decide what to do when there is no image, which
 * matters because these URLs are not ours.
 */
export function categoryImageFor(
  images: Record<string, string>,
  slug: string
): string | undefined {
  const wanted = normalise(slug);
  const key = Object.keys(images).find(
    (candidate) => candidate.startsWith(wanted) || wanted.startsWith(candidate)
  );
  return key ? images[key] : undefined;
}

export function applianceNames(): string[] {
  return catalogue.appliances;
}

/** The contribution frequencies offered for Savings and Education. */
export const FREQUENCIES = ['Monthly', 'Quarterly', 'Annually'] as const;

/**
 * Hardcoded because this backend has no endpoint for them.
 *
 * The web portal calls Insurance/GetVehicleBodyTypes, which answers 302 to
 * /Error?statusCode=404 here — same as a route that was never registered.
 * VehicleQuote takes `bodyType` as a free string, so these are sent as
 * typed; if the insurer expects its own vocabulary, this list is where it
 * would have to be reconciled.
 */
export const BODY_TYPES = ['Saloon', 'SUV', 'Bus', 'Pick-up'] as const;

/** Five digits, so quote and policy references look like the real thing. */
function reference() {
  return String(Math.floor(10000 + Math.random() * 90000));
}

/* ------------------------------------------------- cover amount and lines */

/**
 * The sum insured a policy records, which differs per product.
 *
 * Health and Travel return null rather than 0: the customer declares no sum
 * insured for either, and a policy card reading "₦0 cover amount" is a lie
 * where "—" is the truth. Policy.coverAmount is nullable for this reason.
 */
export function coverAmountFor(quote: QuoteState): number | null {
  switch (quote.kind) {
    case 'motor':
      return quote.value;
    case 'home': {
      const contents = quote.home.items.reduce(
        (total, item) => total + item.itemValue,
        0
      );
      if (quote.home.buildingValue === null && contents === 0) return null;
      return (quote.home.buildingValue ?? 0) + contents;
    }
    case 'savings':
    case 'education':
      return quote.target.sumAssured;
    case 'health':
    case 'travel':
      return null;
  }
}

/**
 * "What's covered", built from what the customer actually entered.
 *
 * Used whenever the product itself carries no cover breakdown, which is
 * every product that came from the API — the catalogue does not describe
 * cover. These rows therefore restate the inputs rather than asserting
 * limits the backend never sent. Nothing here is invented.
 */
function derivedCoverLines(quote: QuoteState): CoverLine[] {
  switch (quote.kind) {
    case 'motor':
      return [
        { label: 'Insured value', value: formatNaira(quote.value ?? 0) },
        { label: 'Body type', value: quote.bodyType ?? '—' },
        {
          label: 'Use',
          value: quote.vehicle.isCommercial ? 'Commercial' : 'Private',
        },
      ];

    case 'health':
      return [{ label: 'Plan', value: quote.health.subCode ?? '—' }];

    case 'travel':
      return [
        { label: 'Destination', value: quote.travel.destination ?? '—' },
        {
          label: 'Departure',
          value: formatShortDate(quote.travel.departureDate) ?? '—',
        },
        {
          label: 'Return',
          value: formatShortDate(quote.travel.arrivalDate) ?? '—',
        },
      ];

    case 'home': {
      const contents = quote.home.items.reduce(
        (total, item) => total + item.itemValue,
        0
      );
      const lines: CoverLine[] = [
        {
          label: 'Building',
          value: formatNaira(quote.home.buildingValue ?? 0),
        },
      ];
      if (quote.home.items.length) {
        lines.push({
          label: `Contents (${quote.home.items.length})`,
          value: formatNaira(contents),
        });
      }
      lines.push({ label: 'Location', value: quote.home.city || '—' });
      return lines;
    }

    case 'savings':
    case 'education': {
      const { target } = quote;
      const lines: CoverLine[] = [
        { label: 'Target sum', value: formatNaira(target.sumAssured ?? 0) },
        {
          label: 'Term',
          value: target.duration ? `${target.duration} years` : '—',
        },
        { label: 'Contributions', value: target.frequency },
      ];
      if (target.lifeCover) {
        lines.push({
          label: 'Life cover',
          value: formatNaira(target.lifeCover),
        });
      }
      if (target.criticalIllnessCover) {
        lines.push({
          label: 'Critical illness',
          value: formatNaira(target.criticalIllnessCover),
        });
      }
      if (target.permanentDisability) {
        lines.push({
          label: 'Permanent disability',
          value: formatNaira(target.permanentDisability),
        });
      }
      return lines;
    }
  }
}

/**
 * One line naming what is being insured, for the checkout summary.
 *
 * Null when there is nothing worth restating — the checkout then simply
 * omits the row rather than printing an empty one, which is what the
 * motor-only version did for every other category.
 */
export function insuredSummary(quote: QuoteState): CoverLine | null {
  switch (quote.kind) {
    case 'motor': {
      const { vehicle } = quote;
      const name = [vehicle.make, vehicle.model, vehicle.year]
        .filter(Boolean)
        .join(' ');
      return name ? { label: name, value: vehicle.colour } : null;
    }
    case 'health':
      return quote.health.subCode
        ? { label: 'Plan', value: quote.health.subCode }
        : null;
    case 'travel':
      return quote.travel.destination
        ? { label: 'Destination', value: quote.travel.destination }
        : null;
    case 'home':
      return quote.home.city
        ? { label: 'Property', value: quote.home.city }
        : null;
    case 'savings':
    case 'education':
      return quote.target.sumAssured !== null
        ? { label: 'Target', value: formatNaira(quote.target.sumAssured) }
        : null;
  }
}

/** The product's own breakdown when it has one, else the customer's inputs. */
function coverLinesFor(quote: QuoteState, product: Product): CoverLine[] {
  const declared = product.coverLines(coverAmountFor(quote) ?? 0);
  return declared.length ? declared : derivedCoverLines(quote);
}

/* ------------------------------------------------------------------ quote */

/** Amounts are doubles on the DTOs; an empty field means nothing declared. */
function targetPayload(target: TargetDetails) {
  return {
    frequency: target.frequency,
    duration: target.duration ?? 0,
    sumAssured: target.sumAssured ?? 0,
    lifeCover: target.lifeCover ?? 0,
    criticalIllnessCover: target.criticalIllnessCover ?? 0,
    permanentDisability: target.permanentDisability ?? 0,
  };
}

/**
 * Sends the quote to the endpoint its category belongs to.
 *
 * Returns null — rather than throwing — when the quote is not complete
 * enough to send, so the caller can put the user back on the form instead of
 * showing them an error for something they simply have not filled in yet.
 * The forms already enforce this, so reaching a null here means a deep link
 * or a resumed flow, not ordinary use.
 */
async function sendQuote(
  quote: QuoteState,
  productId: number
): Promise<ApiQuote | null> {
  const base = {
    productId,
    userId: peekUserId() ?? 0,
    signature: quote.signature.trim(),
  };

  switch (quote.kind) {
    case 'motor': {
      const { vehicle } = quote;
      if (!vehicle.makeId || !vehicle.modelId || quote.value === null) {
        return null;
      }
      return requestVehicleQuote({
        ...base,
        vehicle: {
          registrationNo: vehicle.registrationNo,
          makeId: vehicle.makeId,
          modelId: vehicle.modelId,
          chassisNo: vehicle.chassisNo,
          engineNo: vehicle.engineNo,
          bodyType: quote.bodyType ?? '',
          colour: vehicle.colour,
          manuYear: Number(vehicle.year) || 0,
          value: quote.value,
          isCommercial: vehicle.isCommercial,
        },
      });
    }

    case 'health':
      // An empty subCode is legitimate: the DTO marks it nullable, and a
      // product with no `subCodes` has no tier to choose. The form only
      // requires a choice when the product actually offers one.
      return requestHealthQuote({
        ...base,
        subCode: quote.health.subCode ?? '',
      });

    case 'travel': {
      const { travel } = quote;
      if (!travel.destination || !travel.departureDate || !travel.arrivalDate) {
        return null;
      }
      return requestTravelQuote({
        ...base,
        destination: travel.destination,
        passportNo: travel.passportNo.trim(),
        departureDate: travel.departureDate,
        arrivalDate: travel.arrivalDate,
      });
    }

    case 'home': {
      const { home } = quote;
      if (home.buildingValue === null) return null;
      return requestHomeQuote({
        ...base,
        building: {
          description: home.description.trim(),
          location: home.location.trim(),
          state: home.state.trim(),
          city: home.city.trim(),
          buildingValue: home.buildingValue,
          items: home.items,
        },
      });
    }

    case 'savings':
      return requestTargetQuote({
        ...base,
        endpoint: 'SavingsQuote',
        target: targetPayload(quote.target),
      });

    case 'education':
      return requestTargetQuote({
        ...base,
        endpoint: 'EducationTargetQuote',
        target: targetPayload(quote.target),
      });
  }
}

/**
 * Prices the quote currently in state.
 *
 * One of six POSTs under Insurance/, chosen by the quote's kind — see
 * `sendQuote`. All six answer with the same QuotationDto, so everything
 * after the request is shared.
 *
 * `signature` is the customer's full name, typed on the quote step — not a
 * cryptographic signature. The portal collects it the same way, as the first
 * field of every one of its quote forms.
 *
 * The response carries `totalPremium` for the term, not a monthly figure, so
 * the monthly number shown in the UI is derived rather than quoted.
 */
export async function priceQuote(): Promise<QuoteResult | null> {
  const quote = readQuote();
  const product = productById(quote.productId);
  if (!product) return null;

  // No API, or a fixture product with no backend id: price from the fixture.
  if (!IS_API_CONFIGURED || product.apiId === null) {
    await new Promise((resolve) => setTimeout(resolve, PRICING_DELAY_MS));

    const result: QuoteResult = {
      quoteId: `QT-${reference()}`,
      id: 0,
      premiumMonthly: product.premiumMonthly,
      premiumYearly: product.premiumMonthly * 12,
      validUntil: toIsoDate(addDays(today(), QUOTE_VALID_DAYS)),
      cover: coverLinesFor(quote, product),
    };
    setQuote({ result });
    return result;
  }

  const quoted = await sendQuote(quote, product.apiId);
  if (!quoted) return null;

  const yearly = quoted.totalPremium;
  const result: QuoteResult = {
    quoteId: quoted.quoteNo,
    id: quoted.id,
    // Derived, not quoted: the API returns one figure for the whole term.
    premiumMonthly: Math.round(yearly / 12),
    premiumYearly: yearly,
    validUntil: toIsoDate(addDays(today(), QUOTE_VALID_DAYS)),
    cover: coverLinesFor(quote, product),
  };

  setQuote({ result });
  return result;
}

/** What the user is charged now, given the frequency they picked. */
export function amountDue(result: QuoteResult, frequency: 'monthly' | 'one_off') {
  return frequency === 'monthly' ? result.premiumMonthly : result.premiumYearly;
}

export type PaymentOutcome = {
  policy: Policy;
  /** Human-readable next debit, e.g. "12 October". Empty for a one-off. */
  nextDebitLabel: string;
};

/**
 * Turns a paid quote into a policy.
 *
 * Call this *after* the payment SDK reports success — it does not take money.
 * Payment belongs to the `<payment-sdk>` web component rendered in
 * components/buy/PaymentSdk.tsx, which owns Initialize, the gateway, Confirm
 * and the mandate. This is only the step after: POST
 * Insurance/GeneratePolicyDocument, which issues the certificate.
 *
 * Nothing here takes the client's word for payment. `payment:completed` is a
 * message posted by a web page, so it is treated as a prompt to go and ask
 * the server, never as evidence. Two ways to ask, in order of precision:
 *
 *   - with a `reference` from the SDK, Payment/Confirm settles it outright;
 *   - without one, the account's own policies are re-read and this quote's
 *     row has to say PaymentCompleted or PolicyIssued.
 *
 * If neither can be established this returns null and no policy is recorded.
 * It used to issue one whenever the SDK sent no reference, which meant a
 * forged or mistaken success event minted a policy against an unpaid quote.
 */
export async function issuePolicyForPaidQuote(
  reference?: string
): Promise<PaymentOutcome | null> {
  const quote = readQuote();
  const product = productById(quote.productId);
  if (!product || !quote.result) return null;

  const cover = coverAmountFor(quote);

  if (!IS_API_CONFIGURED || quote.result.id === 0) {
    await new Promise((resolve) => setTimeout(resolve, PAYMENT_DELAY_MS));
    return recordPolicy(product, quote.result, cover, quote.frequency);
  }

  // Trust the server over the client about whether money moved.
  if (reference) {
    const confirmation = await confirmPayment({
      reference,
      amount: amountDue(quote.result, quote.frequency),
      channel: paymentChannel(),
    });
    if (!isPaymentSuccessful(confirmation)) return null;
  } else if (!(await quoteIsPaidOnServer(quote.result.quoteId))) {
    return null;
  }

  const document = await generatePolicyDocument(quote.result.id);

  const outcome = recordPolicy(
    product,
    quote.result,
    cover,
    quote.frequency,
    document.policyUrl ?? document.certificateUrl ?? null
  );
  return outcome;
}

/**
 * Whether the server says this quote has been paid for.
 *
 * The fallback for a success event that carries no payment reference. ABP
 * records a UserProduct per thing bought, with PolicyStatus telling the two
 * cases apart: PendingPayment is a quote nobody has paid for, and only
 * PaymentCompleted or PolicyIssued mean money moved.
 *
 * Reads the same UserProduct/GetAll the Policies tab uses, which returns the
 * first hundred rows. An account with more than that could have its newest
 * policy outside the window, in which case this answers false and the user is
 * told to check Policies rather than being handed a certificate — the safe
 * direction. A quote-scoped lookup would be better and this backend has none;
 * Payment/GetByReference needs the reference we are missing.
 */
async function quoteIsPaidOnServer(quoteNo: string): Promise<boolean> {
  if (!quoteNo) return false;

  try {
    const row = (await fetchUserPolicies()).find(
      (policy) => policy.quoteNumber === quoteNo
    );
    return row?.status === 'PaymentCompleted' || row?.status === 'PolicyIssued';
  } catch {
    // Could not ask. That is not a yes.
    return false;
  }
}

/** The platform the backend should attribute the payment to. */
function paymentChannel(): number {
  return Platform.OS === 'ios' ? CHANNELS.IOS : CHANNELS.Android;
}

/**
 * Builds the local policy record. The server is the authority on the policy
 * number once GeneratePolicyDocument is live; until the quote carries one,
 * this mints a reference so the success screen has something to show.
 */
function recordPolicy(
  product: Product,
  result: QuoteResult,
  coverAmount: number | null,
  frequency: 'monthly' | 'one_off',
  documentUrl: string | null = null
): PaymentOutcome {
  const start = today();
  const nextDebit = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    start.getDate()
  );
  // A year of cover runs to the day before the anniversary.
  const expires = addDays(
    new Date(start.getFullYear() + 1, start.getMonth(), start.getDate()),
    -1
  );

  const policy: Policy = {
    id: result.quoteId,
    name: product.name,
    underwriter: product.underwriter,
    // Just paid for, so the insurer has it even if the certificate is still
    // being generated.
    status: 'PaymentCompleted',
    statusNote: null,
    imageUrl: null,
    description: product.description || null,
    quoteNumber: result.quoteId || null,
    // The payment SDK owns the transaction, so this device does not have
    // the gateway's own record of it. The next load from the server does.
    payment: null,
    startedOn: toIsoDate(start),
    premiumYearly: result.premiumYearly,
    policyNumber:
      result.quoteId ||
      // Only reached offline, where there is no insurer reference to show.
      `PRM/${product.code || 'GEN'}/${start.getFullYear()}/${reference()}`,
    coverAmount,
    // Known here, unlike a policy read back from the API, because this
    // device just chose the frequency.
    premiumMonthly:
      frequency === 'monthly' ? result.premiumMonthly : null,
    nextDebit: formatShortDate(toIsoDate(nextDebit)) ?? '',
    expires: formatShortDate(toIsoDate(expires)) ?? '',
    documentUrl,
  };

  addPolicy(policy);

  return {
    policy,
    nextDebitLabel: frequency === 'monthly' ? formatDayAndMonth(nextDebit) : '',
  };
}
