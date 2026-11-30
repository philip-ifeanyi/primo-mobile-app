import { OptionSheet } from '@/components/ui/OptionSheet';
import { SelectRow } from '@/components/ui/SelectRow';
import { Text } from '@/components/ui/Text';
import { setQuoteHealth, useAppState } from '@/state/app';
import { productById } from '@/state/buy-service';
import { useState } from 'react';
import { View } from 'react-native';
import {
  formStyles as s,
  hasSignature,
  SignatureField,
  StepIntro,
  type QuoteFormSpec,
} from './shared';

/**
 * The plan tiers a health product offers, from the product's own `subCodes`.
 *
 * Empty is a real possibility — the catalogue does not guarantee tiers — and
 * it is not an error. The portal sidesteps the question by hardcoding
 * "Silver" for every health product, which prices the customer for a plan
 * they never chose and may not exist. Here the choice is offered when there
 * is one and skipped when there is not.
 */
function tiersFor(productId: string | null): string[] {
  return productById(productId)?.subCodes ?? [];
}

function Body() {
  const [picking, setPicking] = useState(false);

  const productId = useAppState((state) => state.quote.productId);
  const subCode = useAppState((state) => state.quote.health.subCode);
  const tiers = tiersFor(productId);

  return (
    <View>
      <StepIntro
        title="Your plan"
        body="Pick the level of cover you want, then confirm your name."
      />

      {tiers.length ? (
        <View style={s.fields}>
          <SelectRow
            label="Plan"
            value={subCode}
            placeholder="Choose a plan"
            onPress={() => setPicking(true)}
          />
        </View>
      ) : (
        <View style={s.note}>
          <Text
            variant="bodySm"
            color="textMuted"
          >
            This product has a single level of cover, so there is nothing to
            choose here.
          </Text>
        </View>
      )}

      <SignatureField />

      {picking ? (
        <OptionSheet
          title="Plan"
          options={tiers.map((tier) => ({ key: tier, label: tier }))}
          selectedKey={subCode}
          onSelect={(option) => setQuoteHealth({ subCode: option.key })}
          onDismiss={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}

/**
 * POST Insurance/HealthQuote — the shortest of the six: a plan code and the
 * signature, and the plan code only when the product offers a choice.
 */
export const healthForm: QuoteFormSpec = {
  steps: 1,
  isStepComplete: (quote) => {
    const tiers = tiersFor(quote.productId);
    if (tiers.length && !quote.health.subCode) return false;
    return hasSignature(quote);
  },
  Body,
};
