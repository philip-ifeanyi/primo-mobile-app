import { request } from './client';
import { IS_API_CONFIGURED } from './config';
import { ApiError } from './errors';

/**
 * Who gets paid out on a policy.
 *
 * Shapes from swagger's BeneficiaryDto / BeneficiaryInput. `sharePercentage`
 * is an int, and the backend does not check that a person's shares add up to
 * 100 — so the app does, because a set of beneficiaries that sums to 80%
 * leaves a fifth of a claim unassigned.
 */

export type Beneficiary = {
  id: number;
  surname: string;
  otherNames: string;
  sharePercentage: number;
  relationshipType: string;
  mobileNo: string;
  documentUrl: string | null;
};

export type RelationshipType = { code: string; name: string };

/**
 * GET services/app/Beneficiary/GetAll?UserId=
 *
 * Not the GetAllByUserId variant, which looks identical but is admin-only:
 * a normal account gets 403 from it. Both take a UserId, and this one is
 * the version an ordinary signed-in user is allowed to call.
 */
export async function fetchBeneficiaries(
  userId: number
): Promise<Beneficiary[]> {
  if (!IS_API_CONFIGURED) return [];

  const result = await request<{ totalCount: number; items: Beneficiary[] }>(
    `/services/app/Beneficiary/GetAll?UserId=${userId}&MaxResultCount=50`
  );
  return result?.items ?? [];
}

/** GET services/app/Beneficiary/GetRelationshipTypes */
export async function fetchRelationshipTypes(): Promise<RelationshipType[]> {
  if (!IS_API_CONFIGURED) return [];

  const result = await request<{
    totalCount: number;
    items: { relationshipCode: string; relationshipName: string }[];
  }>('/services/app/Beneficiary/GetRelationshipTypes');

  return (result?.items ?? [])
    .filter((item) => item.relationshipName)
    .map((item) => ({
      code: item.relationshipCode ?? item.relationshipName,
      name: item.relationshipName,
    }));
}

export type BeneficiaryInput = {
  /** Omitted when adding; set when editing an existing one. */
  id?: number;
  surname: string;
  otherNames: string;
  sharePercentage: number;
  relationshipType: string;
  mobileNo: string;
};

/**
 * POST services/app/Beneficiary/Save
 *
 * The DTO also takes a `document`, which is the same inline-base64 shape KYC
 * uses. Nothing in this screen collects one, so it is left off rather than
 * sent empty.
 */
export async function saveBeneficiary(
  input: BeneficiaryInput
): Promise<Beneficiary> {
  if (!IS_API_CONFIGURED) {
    throw new ApiError('offline', 'No API configured.');
  }

  const result = await request<Beneficiary>(
    '/services/app/Beneficiary/Save',
    { method: 'POST', body: input }
  );

  if (!result) {
    throw new ApiError('rejected', 'The beneficiary could not be saved.');
  }
  return result;
}

/** DELETE services/app/Beneficiary/Delete?input= (sic — the id is `input`). */
export async function deleteBeneficiary(id: number): Promise<void> {
  if (!IS_API_CONFIGURED) return;
  await request<void>(`/services/app/Beneficiary/Delete?input=${id}`, {
    method: 'DELETE',
  });
}
