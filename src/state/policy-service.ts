import { IS_API_CONFIGURED } from '@/api/config';
import { fetchUserPolicies, type UserPolicy } from '@/api/policies';
import { fetchMandates } from '@/api/mandates';
import { peekUserId } from '@/api/tokens';
import {
  readMandatesStatus,
  readPoliciesStatus,
  setMandates,
  setMandatesStatus,
  setPolicies,
  setPoliciesStatus,
  type Policy,
} from './app';

/**
 * Which account the two caches were filled for.
 *
 * Reset on sign-out via resetAppState(), but tracked here too so a missed
 * reset cannot serve one person's policies to the next.
 */
let cachedFor: number | null = null;
let mandatesCachedFor: number | null = null;

/**
 * The policies the signed-in user already holds.
 *
 * Until now `state.policies` only ever grew by one, locally, when a purchase
 * completed on this device — so a user who bought on the web, or reinstalled,
 * saw an empty Policies tab. This reads them back from the server.
 *
 * Several fields the cards were designed around are not in the response:
 * UserProductDto has no underwriter, no sum insured and no expiry date.
 * They are left null and the screens omit them, rather than being filled
 * with a plausible-looking guess.
 */
function toPolicy(policy: UserPolicy): Policy {
  return {
    id: policy.id,
    name: policy.name,
    // No underwriter in the response, but the product code is — and it is
    // what appears on the certificate, so it is worth more than a blank.
    underwriter: policy.code ?? '',
    policyNumber: policy.policyNumber,
    coverAmount: null,
    premiumYearly: policy.premium,
    premiumMonthly: null,
    nextDebit: null,
    expires: null,
    status: policy.status,
    statusNote: policy.statusNote,
    quoteNumber: policy.quoteNumber,
    imageUrl: policy.imageUrl,
    description: policy.description,
    payment: policy.payment,
    startedOn: policy.startedOn,
    documentUrl: policy.certificateUrl,
  };
}

/**
 * Loads them once per launch.
 *
 * `force` is for after a purchase, where the server has a row this device
 * does not know the id of yet. Without it, a second screen mounting does
 * not re-fetch, and — importantly — does not overwrite the policy the buy
 * flow just added locally.
 */
export async function loadPolicies({ force = false } = {}): Promise<void> {
  if (!IS_API_CONFIGURED) {
    setPoliciesStatus('ready');
    return;
  }

  const userId = peekUserId();
  const status = readPoliciesStatus();
  if (status === 'loading') return;
  // Belt and braces alongside resetAppState(): if the cache was filled for
  // a different account it must not be served to this one, whatever else
  // went wrong.
  if (status === 'ready' && !force && cachedFor === userId) return;
  cachedFor = userId;

  setPoliciesStatus('loading');
  try {
    const policies = await fetchUserPolicies();
    setPolicies(policies.map(toPolicy));
  } catch {
    // The screens show their own "couldn't load" state; there is nothing
    // useful to retry with here.
    setPoliciesStatus('error');
  }
}

/**
 * The direct debit mandates standing against this account.
 *
 * Created by the payment SDK at checkout, so this only ever reads them.
 * Loaded separately from the policies: the two are different tabs, and
 * most people have policies but no mandate.
 */
export async function loadMandates({ force = false } = {}): Promise<void> {
  if (!IS_API_CONFIGURED) {
    setMandatesStatus('ready');
    return;
  }

  const userId = peekUserId();
  if (userId === null) {
    setMandatesStatus('ready');
    return;
  }

  const status = readMandatesStatus();
  if (status === 'loading') return;
  if (status === 'ready' && !force && mandatesCachedFor === userId) return;
  mandatesCachedFor = userId;

  setMandatesStatus('loading');
  try {
    setMandates(await fetchMandates(userId));
  } catch {
    setMandatesStatus('error');
  }
}
