import type { QuoteKind } from '@/state/app';
import { healthForm } from './HealthForm';
import { homeForm } from './HomeForm';
import { motorForm } from './MotorForm';
import { educationForm, savingsForm } from './TargetForm';
import { travelForm } from './TravelForm';
import type { QuoteFormSpec } from './shared';

/**
 * One form per quote endpoint.
 *
 * Keyed by QuoteKind rather than by route slug so the type checker proves the
 * map is total: adding a seventh kind without a form here will not compile.
 */
const FORMS: Record<QuoteKind, QuoteFormSpec> = {
  motor: motorForm,
  health: healthForm,
  home: homeForm,
  travel: travelForm,
  savings: savingsForm,
  education: educationForm,
};

export function formFor(kind: QuoteKind): QuoteFormSpec {
  return FORMS[kind];
}

export type { QuoteFormSpec };
