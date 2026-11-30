import { request } from './client';
import { IS_API_CONFIGURED } from './config';

/**
 * Direct debit mandates: standing permission to collect a premium.
 *
 * Created by the payment SDK during checkout, not by this app, so there is
 * nothing here that writes one — only the list the customer needs to see
 * and, eventually, cancel.
 *
 * Shapes from swagger's MandateListDto. `status` really is a boolean on the
 * DTO rather than an enum: true is a live mandate.
 */

export type Mandate = {
  id: number;
  name: string;
  description: string | null;
  /** What is collected each time, in `currency`. */
  amount: number;
  fee: number;
  currency: string;
  frequency: string;
  /** ISO date-times. */
  startDate: string | null;
  endDate: string | null;
  nextExecuteDate: string | null;
  isActive: boolean;
  gateway: string | null;
  /** The instrument it draws on, when the mandate is card-based. */
  cardLast4: string | null;
  cardType: string | null;
  bank: string | null;
  productName: string | null;
  productImageUrl: string | null;
};

type MandateDto = {
  id: number;
  name?: string | null;
  description?: string | null;
  amount?: number;
  fee?: number;
  currency?: number | string | null;
  frequency?: number | string | null;
  startDate?: string | null;
  endDate?: string | null;
  nextExecuteDate?: string | null;
  status?: boolean;
  gateWay?: number | string | null;
  card?: {
    last4?: string | null;
    cardType?: string | null;
    bank?: string | null;
  } | null;
  product?: { name?: string | null; imageUrl?: string | null } | null;
};

const CURRENCIES = ['NGN', 'USD', 'GBP', 'EURO', 'YEN', 'CEDIS'];
const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'];
const GATEWAYS = ['Interswitch', 'Paystack', 'Monnify'];

/**
 * ABP serialises enums as a number on some deployments and as the name on
 * others — UserProduct's `status` came back as "PolicyIssued" on this one —
 * so both are accepted and anything else falls back to the given default.
 */
function enumName(
  value: number | string | null | undefined,
  names: string[],
  fallback: string
): string {
  if (typeof value === 'number') return names[value] ?? fallback;
  if (typeof value === 'string' && value.trim()) return value.trim();
  return fallback;
}

/**
 * GET services/app/Mandate/GetAll?UserId=
 *
 * GetAll, not GetAllByUserId: the ByUserId variants across this API are
 * admin-only and answer an ordinary account with 403.
 */
export async function fetchMandates(userId: number): Promise<Mandate[]> {
  if (!IS_API_CONFIGURED) return [];

  const result = await request<{ totalCount: number; items: MandateDto[] }>(
    `/services/app/Mandate/GetAll?UserId=${userId}&MaxResultCount=50`
  );

  return (result?.items ?? []).map((item) => ({
    id: item.id,
    name: item.product?.name?.trim() || item.name?.trim() || 'Direct debit',
    description: item.description?.trim() || null,
    amount: item.amount ?? 0,
    fee: item.fee ?? 0,
    currency: enumName(item.currency, CURRENCIES, 'NGN'),
    frequency: enumName(item.frequency, FREQUENCIES, ''),
    startDate: item.startDate ?? null,
    endDate: item.endDate ?? null,
    nextExecuteDate: item.nextExecuteDate ?? null,
    isActive: item.status === true,
    gateway: item.gateWay == null ? null : enumName(item.gateWay, GATEWAYS, ''),
    cardLast4: item.card?.last4?.trim() || null,
    cardType: item.card?.cardType?.trim() || null,
    bank: item.card?.bank?.trim() || null,
    productName: item.product?.name?.trim() || null,
    productImageUrl: item.product?.imageUrl?.trim() || null,
  }));
}
