import { IS_API_CONFIGURED } from '@/api/config';
import { fetchUserPolicies, type UserPolicy } from '@/api/policies';
import {
  readPoliciesStatus,
  setPolicies,
  setPoliciesStatus,
  type Policy,
} from './app';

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

  const status = readPoliciesStatus();
  if (status === 'loading') return;
  if (status === 'ready' && !force) return;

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
