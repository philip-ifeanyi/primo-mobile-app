import type { DocumentTypeName, KycStatusName } from '../api/kyc';
import type { Mandate } from '../api/mandates';
import type { PolicyPayment, PolicyStatusName } from '../api/policies';

import { useSyncExternalStore } from 'react';

/** Titles for the 8 KYC steps, in order. Index 0 is step 1. */
export const KYC_STEPS = [
  'Your details',
  'Bank account',
  'BVN',
  'Employer',
  'Medical',
  'Documents',
  'Under review',
  'Approved',
] as const;

/** Step numbers are 1-based everywhere, matching the "n/8" label. */
export const FIRST_KYC_STEP = 1;
export const REVIEW_KYC_STEP = 7;
export const APPROVED_KYC_STEP = 8;

export type Policy = {
  id: string;
  name: string;
  /** Blank for a policy from the API: the catalogue carries no underwriter. */
  underwriter: string;
  policyNumber: string;
  /**
   * The sum insured. Null where the customer declares none — Health and
   * Travel both price from the plan and the trip, not from a figure the
   * customer gives — so anything showing this must handle its absence.
   */
  coverAmount: number | null;
  /** The premium for the whole term, which is what the insurer quotes. */
  premiumYearly: number;
  /**
   * Null for a policy read back from UserProduct/GetAll.
   *
   * The response says what was paid but not how it is being paid, so a
   * monthly figure there would be a division we invented. It is only known
   * for a policy this device just bought on a monthly plan.
   */
  premiumMonthly: number | null;
  /** Both null from the API: UserProductDto carries no schedule or expiry. */
  nextDebit: string | null;
  expires: string | null;
  /** Where the policy stands with the insurer. Null if unrecognised. */
  status: PolicyStatusName | null;
  /** The backend's own sentence about that status. */
  statusNote: string | null;
  /** The product's artwork and blurb, both carried on the quote. */
  imageUrl: string | null;
  description: string | null;
  /** The insurer's quote reference, which the policy number is issued against. */
  quoteNumber: string | null;
  /** What was last collected, when a payment is attached. */
  payment: PolicyPayment | null;
  /** ISO date-time the policy started. */
  startedOn: string | null;
  /**
   * The certificate PDF, as returned by Insurance/GeneratePolicyDocument.
   * Null for a policy issued offline against the fixtures, so anything that
   * offers to open or share it must handle its absence.
   */
  documentUrl: string | null;
};

export type Referral = {
  id: string;
  name: string;
  meta: string;
  /** Paid out in naira, or null while the friend has not bought a policy yet. */
  amount: number | null;
};

/** Shared shape for the two calls that go out to a third party and come back. */
export type VerifyStatus = 'idle' | 'pending' | 'done' | 'error';

export type KycDetails = {
  firstName: string;
  surname: string;
  /** ISO yyyy-mm-dd, or null until the user picks one. */
  dateOfBirth: string | null;
  username: string;
};

export type KycBank = {
  bankCode: string | null;
  bankName: string | null;
  /** NUBAN: exactly 10 digits. */
  nuban: string;
  status: VerifyStatus;
  /** Name the bank returned, e.g. "ADAEZE C. OKONKWO". */
  accountName: string | null;
  error: string | null;
};

export type KycBvn = {
  /** Exactly 11 digits. */
  number: string;
  status: VerifyStatus;
  matchedName: string | null;
  error: string | null;
};

export type KycEmployer = {
  name: string;
  phone: string;
  tin: string;
  address: string;
};

export type MedicalAnswer = {
  condition: string;
  /** null until the user taps Yes or No. */
  hasCondition: boolean | null;
  details: string;
};

export type KycDocument = {
  /** Local file URI from the camera or gallery. */
  uri: string | null;
  fileName: string | null;
  /** 0-100. */
  progress: number;
  status: 'none' | 'uploading' | 'uploaded' | 'error';
  issuedOn: string | null;
  expiresOn: string | null;
  /**
   * Which kind of ID this is. The backend requires it (DocumentTypes, 0-5)
   * and step 6 has no picker for it yet, so this default is a placeholder,
   * not a decision — the screen needs a selector before KYC is truthful.
   */
  docType: DocumentTypeName;
};

export type KycState = {
  /** 1-8. */
  currentStep: number;
  /**
   * `rejected` is a real backend state (KycStatuses.Rejected) that the app
   * previously had no room for, so a rejected application rendered the
   * "we're reviewing your details" screen — telling the user the opposite of
   * what had happened.
   */
  status: 'incomplete' | 'in_review' | 'approved' | 'rejected';
  details: KycDetails;
  bank: KycBank;
  bvn: KycBvn;
  employer: KycEmployer;
  medical: MedicalAnswer[];
  document: KycDocument;
  notificationsOptIn: boolean;
  /**
   * Why the application was turned down, when the backend says so.
   *
   * Null covers both "not rejected" and "rejected but the server gave no
   * reason", and the screen words those the same way — there is nothing
   * useful to tell the user apart from who to ask.
   */
  rejectionReason: string | null;
};

export type Vehicle = {
  /** Display name, for the UI. */
  make: string | null;
  model: string | null;
  /**
   * The insurer's own identifiers, which is what VehicleQuote actually takes.
   * Both are strings in the API — GetVehicleMakes returns `id` as a string —
   * so they must not be parsed to numbers or leading zeroes would be lost.
   */
  makeId: string | null;
  modelId: string | null;
  year: string;
  colour: string;
  /** Plate number. Required by VehicleQuote. */
  registrationNo: string;
  /** Required by VehicleQuote; found on the vehicle's licence. */
  chassisNo: string;
  engineNo: string;
  /** Ride-hailing and other commercial use rates differently. */
  isCommercial: boolean;
};

/**
 * A blank vehicle. Three places need one — the initial state and both quote
 * resets — and they had drifted apart before; a factory means a new field is
 * added once.
 */
export function emptyVehicle(): Vehicle {
  return {
    make: null,
    model: null,
    makeId: null,
    modelId: null,
    year: '',
    colour: '',
    registrationNo: '',
    chassisNo: '',
    engineNo: '',
    isCommercial: false,
  };
}

/**
 * Which quote form to show and which endpoint to price against.
 *
 * The backend exposes exactly six quote endpoints under Insurance/, and the
 * Insurance tab offers exactly these six categories, so the mapping is total.
 * Savings and EducationTarget take an identical payload, which is why they
 * share one `target` detail object below rather than having one each.
 */
export type QuoteKind =
  | 'motor'
  | 'health'
  | 'home'
  | 'travel'
  | 'savings'
  | 'education';

/** Route slug -> quote kind. The slugs come from the Insurance tab's tiles. */
const QUOTE_KINDS: Record<string, QuoteKind> = {
  motor: 'motor',
  health: 'health',
  home: 'home',
  travel: 'travel',
  savings: 'savings',
  education: 'education',
};

export function kindForCategory(category: string | null): QuoteKind {
  return (category && QUOTE_KINDS[category]) || 'motor';
}

export type TravelDetails = {
  /**
   * The country *name*, because that is what TravelQuote's `destination`
   * takes. The code is kept alongside only to key the picker, since
   * GetTravelCountries returns both and names are not guaranteed unique.
   */
  destination: string | null;
  destinationCode: string | null;
  passportNo: string;
  /** ISO yyyy-mm-dd; sent as `depaturedate` (sic), which is the API's spelling. */
  departureDate: string | null;
  arrivalDate: string | null;
};

export function emptyTravel(): TravelDetails {
  return {
    destination: null,
    destinationCode: null,
    passportNo: '',
    departureDate: null,
    arrivalDate: null,
  };
}

/** One insured item inside the home, e.g. a television. */
export type HomeItem = { itemDesc: string; itemValue: number };

export type HomeDetails = {
  description: string;
  location: string;
  state: string;
  city: string;
  buildingValue: number | null;
  items: HomeItem[];
};

export function emptyHome(): HomeDetails {
  return {
    description: '',
    location: '',
    state: '',
    city: '',
    buildingValue: null,
    items: [],
  };
}

/**
 * Shared by SavingsQuote and EducationTargetQuote, whose request bodies are
 * byte-for-byte the same shape.
 *
 * `frequency` is a free-text string on the DTO rather than an enum, so the
 * UI offers a fixed set and sends the label verbatim.
 */
export type TargetDetails = {
  frequency: string;
  /** Years of contribution. */
  duration: number | null;
  sumAssured: number | null;
  lifeCover: number | null;
  criticalIllnessCover: number | null;
  permanentDisability: number | null;
};

export function emptyTarget(): TargetDetails {
  return {
    frequency: 'Monthly',
    duration: null,
    sumAssured: null,
    lifeCover: null,
    criticalIllnessCover: null,
    permanentDisability: null,
  };
}

/**
 * HealthQuote takes only a plan code beyond the signature. The codes are the
 * product's own `subCodes`, so there is nothing to type — only to choose.
 */
export type HealthDetails = { subCode: string | null };

export function emptyHealth(): HealthDetails {
  return { subCode: null };
}

/** One row of the "What's covered" list on the quote result. */
export type CoverLine = { label: string; value: string };

export type QuoteResult = {
  /**
   * The insurer's quote reference, shown to the user (`quoteNo`).
   */
  quoteId: string;
  /**
   * The backend's numeric id for the quote. GeneratePolicyDocument takes this
   * as `quoteId`, and the payment SDK takes it too — so it is not the same
   * value as the reference above, despite the shared name upstream.
   */
  id: number;
  premiumYearly: number;
  premiumMonthly: number;
  /** ISO yyyy-mm-dd. */
  validUntil: string;
  cover: CoverLine[];
};

export type PaymentFrequency = 'monthly' | 'one_off';

export type QuoteState = {
  /** Product being quoted, or null before one is picked. */
  productId: string | null;
  /**
   * The route slug the quote was started from ("motor", "travel", ...).
   *
   * Carried on the quote so the flow's own screens can send a user back to
   * the right catalogue when they arrive without a quote. Before this, every
   * one of those fallbacks was hardcoded to /buy/motor, which dropped a
   * travel customer into the car shop.
   */
  category: string | null;
  kind: QuoteKind;
  vehicle: Vehicle;
  travel: TravelDetails;
  home: HomeDetails;
  /** Savings and Education both use this. */
  target: TargetDetails;
  health: HealthDetails;
  /** Naira, or null while the field is empty. */
  value: number | null;
  bodyType: string | null;
  /**
   * The customer's full name, sent as the quote's `signature`.
   *
   * Despite the name it is not a cryptographic signature: the portal collects
   * it as a plain "Full Name" field, first in every one of its sixteen quote
   * forms, and it stands as the declaration that the details given are true.
   * It is the name the policy is issued in.
   */
  signature: string;
  beneficiary: string | null;
  /** Filled once pricing comes back. */
  result: QuoteResult | null;
  frequency: PaymentFrequency;
};

type AppState = {
  user: { firstName: string; lastName: string; email: string };
  kyc: KycState;
  quote: QuoteState;
  policies: Policy[];
  /** Whether UserProduct/GetAll has been read yet, so lists can tell an
   *  empty account apart from one that has not loaded. */
  policiesStatus: 'idle' | 'loading' | 'ready' | 'error';
  mandates: Mandate[];
  mandatesStatus: 'idle' | 'loading' | 'ready' | 'error';
  referrals: {
    code: string;
    stats: { total: number; pending: number; paid: string };
    list: Referral[];
  };
};

/** The four conditions on step 5, in the order the design lists them. */
const MEDICAL_CONDITIONS = [
  'Hypertension',
  'Diabetes',
  'Asthma',
  'Sickle cell disorder',
] as const;

// Sample data from the design handoff until the API is wired in.
// Steps 1 and 2 are filled to match currentStep 3, so the wizard opens the way
// a part-finished application would. Delete the seeded values with the stubs.
/**
 * A blank application state.
 *
 * A factory, not a constant, because it is needed twice: once at startup
 * and again on sign-out. Everything here belongs to one signed-in person,
 * so the two must not drift — the second user on a device gets whatever
 * this leaves behind.
 */
function initialAppState(): AppState {
  return {
  user: {
    firstName: 'Adaeze',
    lastName: 'Okonkwo',
    email: 'adaeze.okonkwo@gmail.com',
  },
  kyc: {
    // Step 1 until the server says otherwise. `applyKycStatus` overwrites
    // this from the profile as soon as it lands; starting further in would
    // flash a progress figure that was never this user's.
    currentStep: FIRST_KYC_STEP,
    status: 'incomplete',
    details: {
      firstName: '',
      surname: '',
      dateOfBirth: null,
      username: '',
    },
    // Blank, not sample data. These used to be seeded with a name and
    // account number from the design handoff, which a real signed-in user
    // would have seen presented as their own verified bank details.
    bank: {
      bankCode: null,
      bankName: null,
      nuban: '',
      status: 'idle',
      accountName: null,
      error: null,
    },
    bvn: { number: '', status: 'idle', matchedName: null, error: null },
    employer: { name: '', phone: '', tin: '', address: '' },
    medical: MEDICAL_CONDITIONS.map((condition) => ({
      condition,
      hasCondition: null,
      details: '',
    })),
    document: {
      uri: null,
      fileName: null,
      progress: 0,
      status: 'none',
      issuedOn: null,
      expiresOn: null,
      docType: 'NationalId',
    },
    notificationsOptIn: true,
    rejectionReason: null,
  },
  quote: blankQuote(),
  policies: [],
  policiesStatus: 'idle',
  mandates: [],
  mandatesStatus: 'idle',
  referrals: {
    code: 'ADA-7K2M',
    stats: { total: 7, pending: 2, paid: '₦10k' },
    list: [
      { id: '1', name: 'Chidi Eze', meta: 'Joined 2 Sep', amount: 2000 },
        { id: '2', name: 'Funmi Bello', meta: 'Awaiting first policy', amount: null },
      ],
    },
  };
}

let state: AppState = initialAppState();

/**
 * Drops everything belonging to the signed-in person.
 *
 * `signOut` used to clear only the keychain and the session flags, which
 * left this store holding the previous account's BVN, bank account and
 * verified account name, their KYC answers, their policies and their
 * mandates. On a shared or handed-over handset the next person to sign in
 * saw all of it — and because `policiesStatus` was already `ready`, the
 * load-once guard meant their own data never replaced it.
 *
 * Device-level preferences (hasSeenIntro, biometricEnabled) live in
 * state/session.ts and are deliberately not touched here: they describe
 * the handset, not whoever is signed in to it.
 */
export function resetAppState() {
  state = initialAppState();
  emit();
}

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function setAppState(patch: Partial<AppState>) {
  state = { ...state, ...patch };
  emit();
}

/**
 * The selector must return a slice of the state object itself (not a freshly
 * built object), otherwise useSyncExternalStore sees a new value every render.
 */
export function useAppState<T>(selector: (state: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

/**
 * Read the KYC slice outside React — for the service callbacks, which resolve
 * after the screen that started them may already be unmounted.
 */
export function readKyc(): KycState {
  return state.kyc;
}

export function setKyc(patch: Partial<KycState>) {
  state = { ...state, kyc: { ...state.kyc, ...patch } };
  emit();
}

/** Merges into one nested object of the KYC slice, leaving its siblings alone. */
function setKycPart<K extends 'details' | 'bank' | 'bvn' | 'employer' | 'document'>(
  key: K,
  patch: Partial<KycState[K]>
) {
  setKyc({ [key]: { ...state.kyc[key], ...patch } } as Partial<KycState>);
}

export const setKycDetails = (patch: Partial<KycDetails>) =>
  setKycPart('details', patch);
export const setKycBank = (patch: Partial<KycBank>) => setKycPart('bank', patch);
export const setKycBvn = (patch: Partial<KycBvn>) => setKycPart('bvn', patch);
export const setKycEmployer = (patch: Partial<KycEmployer>) =>
  setKycPart('employer', patch);
export const setKycDocument = (patch: Partial<KycDocument>) =>
  setKycPart('document', patch);

export function setMedicalAnswer(index: number, patch: Partial<MedicalAnswer>) {
  setKyc({
    medical: state.kyc.medical.map((answer, i) =>
      i === index ? { ...answer, ...patch } : answer
    ),
  });
}

/**
 * Records the furthest step the user has reached, so the home banner and the
 * KYC gate reopen the wizard where they left off. Never moves backwards:
 * tapping back to step 2 should not undo the progress bar on Home.
 */
export function advanceKycProgress(step: number) {
  if (step > state.kyc.currentStep) setKyc({ currentStep: step });
}

/**
 * Where each backend status puts the user in the wizard.
 *
 * Every "Pending" value names the section the server is still waiting for,
 * so the mapping is the status itself rather than an interpretation of it.
 * Rejected lands on the review step, which renders a rejection rather than
 * a progress report.
 */
const KYC_STATUS_STEPS: Record<
  KycStatusName,
  { step: number; status: KycState['status'] }
> = {
  NewlyRegistered: { step: 1, status: 'incomplete' },
  PendingUserInfo: { step: 1, status: 'incomplete' },
  PendingAccountInfo: { step: 2, status: 'incomplete' },
  PendingBvnInfo: { step: 3, status: 'incomplete' },
  PendingEmployerInfo: { step: 4, status: 'incomplete' },
  PendingMedicalInfo: { step: 5, status: 'incomplete' },
  PendingIdentificationUpload: { step: 6, status: 'incomplete' },
  PendingReview: { step: REVIEW_KYC_STEP, status: 'in_review' },
  Rejected: { step: REVIEW_KYC_STEP, status: 'rejected' },
  Approved: { step: APPROVED_KYC_STEP, status: 'approved' },
};

/**
 * Adopts the KYC status the server reported for this user.
 *
 * The server is the authority here, so this sets the step outright rather
 * than going through `advanceKycProgress` — if the backend says a section is
 * still outstanding, that is where the user belongs, even if the device
 * remembers getting further.
 *
 * A null status means the server sent nothing we recognise. That leaves the
 * local progress untouched: overwriting it with a default would send a
 * verified user back to step one on a bad deploy.
 */
export function applyKycStatus(name: KycStatusName | null) {
  if (!name) return;
  const next = KYC_STATUS_STEPS[name];
  if (!next) return;
  setKyc({ currentStep: next.step, status: next.status });
}

export function readQuote(): QuoteState {
  return state.quote;
}

export function setQuote(patch: Partial<QuoteState>) {
  state = { ...state, quote: { ...state.quote, ...patch } };
  emit();
}

export function setQuoteVehicle(patch: Partial<Vehicle>) {
  setQuote({ vehicle: { ...state.quote.vehicle, ...patch } });
}

export function setQuoteTravel(patch: Partial<TravelDetails>) {
  setQuote({ travel: { ...state.quote.travel, ...patch } });
}

export function setQuoteHome(patch: Partial<HomeDetails>) {
  setQuote({ home: { ...state.quote.home, ...patch } });
}

export function setQuoteTarget(patch: Partial<TargetDetails>) {
  setQuote({ target: { ...state.quote.target, ...patch } });
}

export function setQuoteHealth(patch: Partial<HealthDetails>) {
  setQuote({ health: { ...state.quote.health, ...patch } });
}

/**
 * A quote with nothing filled in.
 *
 * One factory for three callers — the initial state and both resets — which
 * had already drifted apart once before `emptyVehicle` was introduced for
 * the same reason. With six product shapes to reset instead of one, a new
 * field has to be added in exactly one place.
 */
function blankQuote(): QuoteState {
  return {
    productId: null,
    category: null,
    kind: 'motor',
    vehicle: emptyVehicle(),
    travel: emptyTravel(),
    home: emptyHome(),
    target: emptyTarget(),
    health: emptyHealth(),
    value: null,
    bodyType: null,
    signature: '',
    beneficiary: null,
    result: null,
    frequency: 'monthly',
  };
}

/**
 * Clears everything from a previous quote.
 *
 * Starting a new one from the product list must not inherit the last car or,
 * worse, the last premium — a stale `result` would let checkout charge for
 * cover the user is no longer buying.
 */
export function startQuote(productId: string, category: string) {
  setQuote({
    ...blankQuote(),
    productId,
    category,
    kind: kindForCategory(category),
  });
}

/**
 * Drops the finished quote once its policy is issued.
 *
 * This is also what stops a second charge: checkout and the quote result both
 * redirect away when there is no `result`, so swiping back from the success
 * screen cannot land on a live Pay button.
 */
export function clearQuote() {
  setQuote(blankQuote());
}

/** Replaces the list with what the server holds. */
export function setPolicies(policies: Policy[]) {
  state = { ...state, policies, policiesStatus: 'ready' };
  emit();
}

export function setPoliciesStatus(status: AppState['policiesStatus']) {
  state = { ...state, policiesStatus: status };
  emit();
}

export function readPoliciesStatus() {
  return state.policiesStatus;
}

export function setMandates(mandates: Mandate[]) {
  state = { ...state, mandates, mandatesStatus: 'ready' };
  emit();
}

export function setMandatesStatus(status: AppState['mandatesStatus']) {
  state = { ...state, mandatesStatus: status };
  emit();
}

export function readMandatesStatus() {
  return state.mandatesStatus;
}

export function addPolicy(policy: Policy) {
  state = { ...state, policies: [policy, ...state.policies] };
  emit();
}

export function initialsOf(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/** 4200000 -> "₦4,200,000". Regex rather than Intl so it never depends on the JS engine's locale data. */
export function formatNaira(amount: number) {
  return `₦${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

/**
 * How a policy's status reads on a card, and in what colour.
 *
 * The cards used to print a hardcoded "Active" on every policy, including
 * one whose payment had failed. PolicyStatus has four values and they mean
 * different things to the holder, so all four are shown.
 */
export function policyStatus(policy: Policy): {
  label: string;
  tone: 'success' | 'accent' | 'neutral';
} {
  switch (policy.status) {
    case 'PolicyIssued':
      return { label: 'Active', tone: 'success' };
    case 'PaymentCompleted':
      return { label: 'Being issued', tone: 'accent' };
    case 'PendingPayment':
      return { label: 'Unpaid', tone: 'accent' };
    case 'Failed':
      return { label: 'Failed', tone: 'neutral' };
    default:
      return { label: 'Pending', tone: 'neutral' };
  }
}

/**
 * The premium, at the cadence we actually know.
 *
 * Monthly only when this device set up the monthly plan; otherwise the term
 * premium, because UserProduct/GetAll says what was paid but not how.
 */
export function premiumLabel(policy: Policy): string {
  return policy.premiumMonthly !== null
    ? `${formatNaira(policy.premiumMonthly)} / mo`
    : `${formatNaira(policy.premiumYearly)} / yr`;
}

/** Same, but an em dash for an amount that genuinely does not exist. */
export function formatNairaOrDash(amount: number | null) {
  return amount === null ? '—' : formatNaira(amount);
}
