import { ChipGroup } from '@/components/ui/ChipGroup';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { setQuoteTarget, useAppState } from '@/state/app';
import { FREQUENCIES } from '@/state/buy-service';
import { View } from 'react-native';
import {
  formStyles as s,
  hasSignature,
  isAmount,
  SignatureField,
  StepIntro,
  type QuoteFormSpec,
} from './shared';

/** A savings or education plan has to run long enough to be one. */
const MIN_YEARS = 1;
const MAX_YEARS = 30;

/**
 * Savings and Education, which are the same form.
 *
 * SavingsQuote and EducationTargetQuote take identical bodies — the same
 * nine fields with the same types — so they share one component and one
 * state object, and only the endpoint differs. The copy changes because what
 * the customer is saving *for* changes; nothing else does.
 */
function makeBody(copy: {
  targetLabel: string;
  targetPlaceholder: string;
  step1Title: string;
  step1Body: string;
}) {
  return function Body({ step }: { step: number }) {
    const target = useAppState((state) => state.quote.target);

    if (step === 1) {
      return (
        <View>
          <StepIntro
            title={copy.step1Title}
            body={copy.step1Body}
          />

          <CurrencyInput
            label={copy.targetLabel}
            value={target.sumAssured}
            onChange={(sumAssured) => setQuoteTarget({ sumAssured })}
            placeholder={copy.targetPlaceholder}
          />

          <View style={s.section}>
            <Input
              label="Over how many years?"
              value={target.duration === null ? '' : String(target.duration)}
              onChangeText={(text) => {
                const digits = text.replace(/\D/g, '').slice(0, 2);
                setQuoteTarget({
                  duration: digits === '' ? null : Number(digits),
                });
              }}
              placeholder="10"
              keyboardType="number-pad"
              maxLength={2}
              helper={`Between ${MIN_YEARS} and ${MAX_YEARS} years`}
              // The default is primary, which reads as a tappable link. This
              // is a constraint, not an action.
              helperColor="textFaint"
            />
          </View>

          <View style={s.section}>
            <ChipGroup
              label="How often will you contribute?"
              options={FREQUENCIES}
              value={target.frequency}
              onChange={(frequency) => setQuoteTarget({ frequency })}
            />
          </View>
        </View>
      );
    }

    return (
      <View>
        <StepIntro
          title="Add life cover"
          body="Optional. These pay out on top of your savings if something happens to you."
        />

        <CurrencyInput
          label="Life cover"
          value={target.lifeCover}
          onChange={(lifeCover) => setQuoteTarget({ lifeCover })}
          placeholder="5,000,000"
        />

        <View style={s.section}>
          <CurrencyInput
            label="Critical illness cover"
            value={target.criticalIllnessCover}
            onChange={(criticalIllnessCover) =>
              setQuoteTarget({ criticalIllnessCover })
            }
            placeholder="2,000,000"
          />
        </View>

        <View style={s.section}>
          <CurrencyInput
            label="Permanent disability cover"
            value={target.permanentDisability}
            onChange={(permanentDisability) =>
              setQuoteTarget({ permanentDisability })
            }
            placeholder="2,000,000"
          />
        </View>

        <View style={s.note}>
          <Text
            variant="bodySm"
            color="textMuted"
          >
            Leave any of these empty to go without that cover. Your premium
            will be lower.
          </Text>
        </View>

        <SignatureField />
      </View>
    );
  };
}

/**
 * The riders on step 2 are all optional, so step 2 asks only for the
 * signature. Step 1 is where the plan is actually defined, and all three of
 * its fields are required by the endpoint.
 */
const isStepComplete: QuoteFormSpec['isStepComplete'] = (quote, step) => {
  const { target } = quote;
  if (step === 1) {
    return (
      isAmount(target.sumAssured) &&
      target.duration !== null &&
      target.duration >= MIN_YEARS &&
      target.duration <= MAX_YEARS &&
      target.frequency.length > 0
    );
  }
  return hasSignature(quote);
};

/** POST Insurance/SavingsQuote */
export const savingsForm: QuoteFormSpec = {
  steps: 2,
  isStepComplete,
  Body: makeBody({
    targetLabel: 'How much do you want to save?',
    targetPlaceholder: '5,000,000',
    step1Title: 'Your savings target',
    step1Body: 'Tell us the figure you are aiming for and how long you have.',
  }),
};

/** POST Insurance/EducationTargetQuote */
export const educationForm: QuoteFormSpec = {
  steps: 2,
  isStepComplete,
  Body: makeBody({
    targetLabel: 'How much will the fees come to?',
    targetPlaceholder: '12,000,000',
    step1Title: 'Your education target',
    step1Body: "Tell us what the fees will cost and when they'll be due.",
  }),
};
