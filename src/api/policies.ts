import { request } from './client';
import { IS_API_CONFIGURED } from './config';

/**
 * The policies a user already holds.
 *
 * ABP calls them UserProducts: one row per thing bought, carrying the
 * payment that paid for it and the quote it came from. Everything here was
 * read from swagger's UserProductDto, not inferred.
 */

/** ABP PolicyStatus, from swagger's x-enumNames. */
export const POLICY_STATUSES = {
  PendingPayment: 0,
  PaymentCompleted: 1,
  PolicyIssued: 2,
  Failed: 3,
} as const;

export type PolicyStatusName = keyof typeof POLICY_STATUSES;

const STATUS_BY_VALUE = Object.fromEntries(
  Object.entries(POLICY_STATUSES).map(([name, value]) => [value, name])
) as Record<number, PolicyStatusName>;

export function policyStatusName(value: unknown): PolicyStatusName | null {
  if (typeof value === 'number') return STATUS_BY_VALUE[value] ?? null;
  if (typeof value === 'string' && value in POLICY_STATUSES) {
    return value as PolicyStatusName;
  }
  return null;
}

type UserProductDto = {
  id: number;
  name: string | null;
  policyNo: string | null;
  certificateUrl: string | null;
  /** A status sentence such as "Policy has been issued" — not a product blurb. */
  description: string | null;
  /** Serialised as the enum NAME on this deployment, e.g. "PolicyIssued". */
  status: number | string | null;
  creationTime: string | null;
  payment: { totalAmount?: number; amount?: number } | null;
  quote: {
    quoteNo?: string | null;
    policyNo?: string | null;
    totalPremium?: number;
    certificateUrl?: string | null;
    name?: string | null;
    product?: { name?: string | null; code?: string | null } | null;
  } | null;
};

export type UserPolicy = {
  id: string;
  name: string;
  /** The underwriter's product code, e.g. "HOF". */
  code: string | null;
  policyNumber: string;
  /** The premium for the whole term, which is the only figure sent. */
  premium: number;
  certificateUrl: string | null;
  status: PolicyStatusName | null;
  /** ISO date-time the policy was created; the API sends no expiry. */
  startedOn: string | null;
};

/**
 * GET services/app/UserProduct/GetAll
 *
 * Scoped to the caller by the bearer token, so no UserId is sent — the
 * GetAllByUserId variant is for an admin looking at someone else.
 *
 * Several things the policy card wants are simply not in this response:
 * there is no underwriter, no sum insured and no expiry date anywhere in
 * the DTO. Those come back null rather than being invented, and the screens
 * omit them.
 */
export async function fetchUserPolicies(): Promise<UserPolicy[]> {
  if (!IS_API_CONFIGURED) return [];

  const result = await request<{ totalCount: number; items: UserProductDto[] }>(
    '/services/app/UserProduct/GetAll?MaxResultCount=100'
  );

  return (result?.items ?? []).map((item) => ({
    id: String(item.id),
    // `name` and `quote.name` are both the POLICYHOLDER's name — checked
    // against the live response, where both read "Willz Frank" on a Home
    // Flexa policy. The product is only under `quote.product`. Using the
    // obvious-looking field put the customer's own name on every card.
    name: item.quote?.product?.name?.trim() || 'Policy',
    code: item.quote?.product?.code?.trim() || null,
    policyNumber:
      item.policyNo?.trim() ||
      item.quote?.policyNo?.trim() ||
      item.quote?.quoteNo?.trim() ||
      '',
    premium: item.quote?.totalPremium ?? item.payment?.totalAmount ?? 0,
    certificateUrl: item.certificateUrl ?? item.quote?.certificateUrl ?? null,
    status: policyStatusName(item.status),
    startedOn: item.creationTime ?? null,
  }));
}
