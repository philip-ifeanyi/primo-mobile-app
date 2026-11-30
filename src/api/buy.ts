/**
 * The product catalogue, motor quoting and payment.
 *
 * Every path, payload and enum here was read from the backend's own swagger
 * document (`/swagger/v1/swagger.json`, 359 paths), not inferred. Two shapes
 * worth noting up front, because they are inconsistent with each other:
 * `Category/GetAllCategories` returns a bare array, while `Product/GetAll`
 * returns ABP's paged `{ totalCount, items }` envelope.
 */
import { request } from './client';
import { INSURER_TIMEOUT_MS, IS_API_CONFIGURED } from './config';
import { ApiError } from './errors';

/* ------------------------------------------------------------------ enums */

/** ABP PaymentGateWays. */
export const GATEWAYS = { Interswitch: 0, Paystack: 1, Monnify: 2 } as const;

/**
 * ABP PaymentChannel. The backend distinguishes IOS from Android from the
 * generic Mobile, so send the real platform rather than Web — the gateway
 * configuration and the fees can differ per channel.
 */
export const CHANNELS = {
  Web: 0,
  SDK: 1,
  IOS: 2,
  Android: 3,
  Mobile: 4,
  Api: 5,
} as const;

/** ABP PaymenTypes (sic — one 't'). */
export const PAYMENT_TYPES = { Payment: 0, Product: 1 } as const;

/* --------------------------------------------------------------- catalogue */

export type Category = {
  id: number;
  name: string;
  code: string;
  description: string | null;
  imageUrl: string | null;
  parentId: number | null;
};

export type Product = {
  id: number;
  name: string;
  code: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  subCodes: string[];
};

/** GET services/app/Category/GetAllCategories — a bare array, not paged. */
export async function fetchCategories(): Promise<Category[]> {
  if (!IS_API_CONFIGURED) return [];
  const result = await request<Category[]>(
    '/services/app/Category/GetAllCategories'
  );
  return result ?? [];
}

/** GET services/app/Product/GetAll — paged, unlike the categories above. */
export async function fetchProducts(categoryId?: number): Promise<Product[]> {
  if (!IS_API_CONFIGURED) return [];
  const query = new URLSearchParams({ MaxResultCount: '100' });
  if (categoryId != null) query.set('CategoryId', String(categoryId));

  const result = await request<{ totalCount: number; items: Product[] }>(
    `/services/app/Product/GetAll?${query.toString()}`
  );
  return result?.items ?? [];
}

/* ----------------------------------------------------------------- vehicle */

export type VehicleMake = { id: string; makeName: string };
export type VehicleModel = { modelId: string; modelName: string };

/**
 * GET services/app/Insurance/GetVehicleMakes
 *
 * `id` is a string here, not a number, and it is what GetVehicleModel takes
 * as `VehicleMakeId` — so it must be carried around as a string rather than
 * parsed, or leading zeroes and non-numeric ids would be destroyed.
 */
export async function fetchVehicleMakes(): Promise<VehicleMake[]> {
  if (!IS_API_CONFIGURED) return [];
  const result = await request<VehicleMake[]>(
    '/services/app/Insurance/GetVehicleMakes',
    // Measured at 43 seconds against the live backend: this one goes out to
    // the insurer, so it gets the insurer timeout rather than the default.
    { timeoutMs: INSURER_TIMEOUT_MS }
  );
  return result ?? [];
}

/** GET services/app/Insurance/GetVehicleModel?VehicleMakeId= */
export async function fetchVehicleModels(
  makeId: string
): Promise<VehicleModel[]> {
  if (!IS_API_CONFIGURED) return [];
  const result = await request<VehicleModel[]>(
    `/services/app/Insurance/GetVehicleModel?VehicleMakeId=${encodeURIComponent(makeId)}`,
    { timeoutMs: INSURER_TIMEOUT_MS }
  );
  return result ?? [];
}

/* ------------------------------------------------------------------- quote */

export type VehicleInput = {
  registrationNo: string;
  makeId: string;
  modelId: string;
  chassisNo: string;
  engineNo: string;
  bodyType: string;
  colour: string;
  manuYear: number;
  value: number;
  isCommercial: boolean;
};

export type Quote = {
  id: number;
  quoteNo: string;
  totalPremium: number;
  policyNo: string | null;
  certificateUrl: string | null;
  name: string | null;
  description: string | null;
};

/**
 * The six quote endpoints, and the one thing they have in common.
 *
 * Insurance/ exposes exactly six: VehicleQuote, HealthQuote, HomeQuote,
 * TravelQuote, SavingsQuote and EducationTargetQuote. Their request bodies
 * differ completely, but all six return the same QuotationDto, so there is
 * one response type and one place that decides whether a quote came back.
 *
 * The portal's API layer also declares ten more — AgricQuote, AllRiskQuote,
 * MobilePhoneQuote, PersonalAccidentQuote, HospitalCashQuote,
 * FidelityGuaranteeQuote, GeneralLiabilityQuote, ArrivalPackQuote,
 * PlanBQuote and TuracoQuote. They are not implemented on this backend: each
 * answers a POST with 302 to /Error?statusCode=404, exactly as a route that
 * was never registered does. They are not stubbed here, because a client
 * stub for a server route that does not exist is worse than nothing.
 */
async function postQuote(
  path: string,
  body: Record<string, unknown>
): Promise<Quote> {
  if (!IS_API_CONFIGURED) {
    throw new ApiError('offline', 'No API configured.');
  }

  const result = await request<Quote>(`/services/app/Insurance/${path}`, {
    method: 'POST',
    body,
    timeoutMs: INSURER_TIMEOUT_MS,
  });

  if (!result?.id) {
    throw new ApiError('rejected', 'The insurer did not return a quote.');
  }
  return result;
}

/** Fields every quote body carries. */
type QuoteBase = {
  productId: number;
  userId: number;
  signature: string;
};

/**
 * POST services/app/Insurance/VehicleQuote
 *
 * Takes an array of vehicles even though the flow quotes one at a time, and
 * `signature` is a required string on the DTO. The quote's `id` is what
 * GeneratePolicyDocument later wants as `quoteId`.
 */
export async function requestVehicleQuote(
  input: QuoteBase & { vehicle: VehicleInput }
): Promise<Quote> {
  return postQuote('VehicleQuote', {
    productId: input.productId,
    userId: input.userId,
    signature: input.signature,
    vehicles: [input.vehicle],
  });
}

/**
 * POST services/app/Insurance/HealthQuote
 *
 * `subCode` is the plan tier within the product — the values come from the
 * product's own `subCodes`. The portal hardcodes "Silver" here; sending a
 * code the product does not offer is how you get priced for a plan the
 * customer did not choose, so this takes it as an argument instead.
 */
export async function requestHealthQuote(
  input: QuoteBase & { subCode: string }
): Promise<Quote> {
  return postQuote('HealthQuote', {
    productId: input.productId,
    userId: input.userId,
    signature: input.signature,
    subCode: input.subCode,
  });
}

export type BuildingInput = {
  description: string;
  location: string;
  state: string;
  city: string;
  buildingValue: number;
  items: { itemDesc: string; itemValue: number }[];
};

/**
 * POST services/app/Insurance/HomeQuote
 *
 * `building` is an array, like VehicleQuote's `vehicles`, and the flow
 * insures one home at a time. Note the nested `items` take `itemValue` as an
 * int64 while the building's own value is a double — so item values are
 * rounded on the way out.
 */
export async function requestHomeQuote(
  input: QuoteBase & { building: BuildingInput }
): Promise<Quote> {
  return postQuote('HomeQuote', {
    productId: input.productId,
    userId: input.userId,
    signature: input.signature,
    building: [
      {
        ...input.building,
        items: input.building.items.map((item) => ({
          itemDesc: item.itemDesc,
          itemValue: Math.round(item.itemValue),
        })),
      },
    ],
  });
}

/**
 * POST services/app/Insurance/TravelQuote
 *
 * Two spellings to be careful of, both the backend's: the field is
 * `depaturedate`, not `departuredate`, and both dates are lowercase. They
 * are date-times on the DTO, so a plain yyyy-mm-dd is widened to midnight.
 */
export async function requestTravelQuote(
  input: QuoteBase & {
    destination: string;
    passportNo: string;
    /** ISO yyyy-mm-dd. */
    departureDate: string;
    arrivalDate: string;
  }
): Promise<Quote> {
  return postQuote('TravelQuote', {
    productId: input.productId,
    userId: input.userId,
    signature: input.signature,
    destination: input.destination,
    passportNo: input.passportNo,
    depaturedate: `${input.departureDate}T00:00:00`,
    arrivaldate: `${input.arrivalDate}T00:00:00`,
  });
}

export type TargetInput = {
  frequency: string;
  duration: number;
  sumAssured: number;
  lifeCover: number;
  criticalIllnessCover: number;
  permanentDisability: number;
};

/**
 * POST services/app/Insurance/SavingsQuote and
 * POST services/app/Insurance/EducationTargetQuote
 *
 * One function for two endpoints because their request bodies are identical
 * — same nine fields, same types. Only the path differs, so the product kind
 * picks the path and nothing else changes.
 */
export async function requestTargetQuote(
  input: QuoteBase & {
    endpoint: 'SavingsQuote' | 'EducationTargetQuote';
    target: TargetInput;
  }
): Promise<Quote> {
  return postQuote(input.endpoint, {
    productId: input.productId,
    userId: input.userId,
    signature: input.signature,
    ...input.target,
  });
}

/* ---------------------------------------------------------- quote lookups */

export type TravelCountry = { countryCode: string; countryName: string };

/**
 * GET services/app/Insurance/GetTravelCountries?ProductId=
 *
 * Per product, not global: a Schengen plan and a worldwide plan do not cover
 * the same list, so this cannot be fetched once and reused.
 */
export async function fetchTravelCountries(
  productId: number
): Promise<TravelCountry[]> {
  if (!IS_API_CONFIGURED) return [];
  const result = await request<TravelCountry[]>(
    `/services/app/Insurance/GetTravelCountries?ProductId=${productId}`
  );
  return result ?? [];
}

/**
 * GET services/app/Applicance/GetAll
 *
 * The household items a home policy can itemise. "Applicance" is the
 * backend's own spelling of the route and is not a typo here. Paged, and an
 * item is nothing but a name — the value is whatever the customer declares.
 */
export async function fetchAppliances(): Promise<string[]> {
  if (!IS_API_CONFIGURED) return [];
  const result = await request<{ totalCount: number; items: { name: string }[] }>(
    '/services/app/Applicance/GetAll?MaxResultCount=200'
  );
  return (result?.items ?? [])
    .map((item) => item.name)
    .filter((name): name is string => Boolean(name));
}

/* ----------------------------------------------------------------- payment */

/**
 * IMPORTANT: the two calls below are NOT how a purchase is paid for.
 *
 * Primo's payment flow lives in the `<payment-sdk>` web component
 * (https://payment-sdk.pages.dev/bundle.js), which the portal renders and
 * which this app renders in a WebView — see components/buy/PaymentSdk.tsx.
 * That bundle calls Initialize and Confirm itself, against a hardcoded API
 * host, and also owns the gateway hand-off, the direct-debit mandate and the
 * receipt. Calling Initialize from here as well would start a second,
 * orphaned payment.
 *
 * They are kept because they are still the right way to *read* a payment
 * back: reconciling a reference after the WebView reports an outcome, or
 * recovering when the app is killed mid-flow. Treat them as the
 * reconciliation path, not the checkout path.
 */

export type PaymentInit = {
  amount: number;
  reference: string;
  /** The gateway's hosted checkout page, for a webview. */
  url: string | null;
  paystackPublicKey: string | null;
  monnifyContractCode: string | null;
  monnifyApiKey: string | null;
};

/**
 * POST services/app/Payment/Initialize
 *
 * Returns both a hosted `url` and the gateway's public key, so either a
 * webview on that URL or a native SDK flow is possible. The webview is the
 * safer default: it needs no extra native dependency, and the card details
 * never pass through this app.
 */
export async function initializePayment(input: {
  amount: number;
  gateway?: number;
  channel: number;
  type?: number;
}): Promise<PaymentInit> {
  if (!IS_API_CONFIGURED) {
    throw new ApiError('offline', 'No API configured.');
  }

  const result = await request<PaymentInit>(
    '/services/app/Payment/Initialize',
    {
      method: 'POST',
      body: {
        amount: input.amount,
        type: input.type ?? PAYMENT_TYPES.Product,
        gateWay: input.gateway ?? GATEWAYS.Paystack,
        channel: input.channel,
      },
    }
  );

  if (!result?.reference) {
    throw new ApiError('rejected', 'The payment could not be started.');
  }
  return result;
}

export type PaymentResult = {
  status: string;
  message: string | null;
  transactionReference: string | null;
  paymentReference: string | null;
  amount: number;
  gatewayResponse: string | null;
};

/**
 * POST services/app/Payment/Confirm
 *
 * `status` is a free-text string rather than an enum, so it is compared
 * case-insensitively and anything that is not clearly a success is treated as
 * a failure. Note `amount` is int64 on the way in but double on the way back.
 */
export async function confirmPayment(input: {
  reference: string;
  amount: number;
  gateway?: number;
  channel: number;
  instrumentId?: string;
  metaData?: string;
}): Promise<PaymentResult> {
  const result = await request<PaymentResult>('/services/app/Payment/Confirm', {
    method: 'POST',
    body: {
      reference: input.reference,
      instrumentId: input.instrumentId ?? '',
      gateWay: input.gateway ?? GATEWAYS.Paystack,
      channel: input.channel,
      metaData: input.metaData ?? '',
      amount: Math.round(input.amount),
    },
  });

  if (!result) {
    throw new ApiError('rejected', 'The payment could not be confirmed.');
  }
  return result;
}

/** Whether a Confirm response represents money actually taken. */
export function isPaymentSuccessful(result: PaymentResult): boolean {
  return ['success', 'successful', 'completed', 'paid'].includes(
    (result.status ?? '').trim().toLowerCase()
  );
}

/* ------------------------------------------------------------------ policy */

export type PolicyDocument = {
  certificateUrl: string | null;
  policyUrl: string | null;
  errorMsg: string | null;
  mailSent: boolean;
  success: boolean;
};

/**
 * POST services/app/Insurance/GeneratePolicyDocument
 *
 * The last step: turns a paid quote into the certificate the customer keeps.
 * It reports its own `success` separately from the envelope, so that has to
 * be checked too.
 */
export async function generatePolicyDocument(
  quoteId: number
): Promise<PolicyDocument> {
  const result = await request<PolicyDocument>(
    '/services/app/Insurance/GeneratePolicyDocument',
    { method: 'POST', body: { quoteId } }
  );

  if (!result?.success) {
    throw new ApiError(
      'rejected',
      result?.errorMsg ?? 'The policy document could not be generated.'
    );
  }
  return result;
}
