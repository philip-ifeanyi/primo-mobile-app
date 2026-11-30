import { FlowFooter } from '@/components/buy/FlowFooter';
import { FlowHeader } from '@/components/buy/FlowHeader';
import { formFor } from '@/components/buy/forms';
import { Button } from '@/components/ui/Button';
import { useAppState } from '@/state/app';
import { productById } from '@/state/buy-service';
import { colors, sizes } from '@/theme';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { catalogueHref } from '@/state/buy-routes';

/**
 * The quote form, whichever product is being quoted.
 *
 * This screen owns everything the six forms share — the header, the step
 * counter, the back chevron, the scrolling body and the footer button — and
 * the form itself supplies only its steps, its validation and its fields.
 * See components/buy/forms.
 *
 * The step lives in local state rather than the route: unlike KYC there is
 * nothing to resume, and a half-filled quote is not worth a URL.
 */
export default function Quote() {
  const router = useRouter();
  const productId = useAppState((state) => state.quote.productId);
  const category = useAppState((state) => state.quote.category);
  const kind = useAppState((state) => state.quote.kind);
  // Subscribed whole, because `isStepComplete` reads across the quote and
  // the footer has to re-enable on the keystroke that completes the step.
  const quote = useAppState((state) => state.quote);

  const product = productById(productId);
  const form = formFor(kind);

  const [step, setStep] = useState(1);

  // Reached without choosing a product — send the user back to the catalogue
  // they started from, which is not necessarily Motor.
  if (!product) return <Redirect href={catalogueHref(category)} />;

  const isLast = step >= form.steps;
  const canContinue = form.isStepComplete(quote, step);

  const back = () => {
    if (step > 1) setStep(step - 1);
    else router.back();
  };

  const next = () => {
    if (!isLast) {
      setStep(step + 1);
      return;
    }
    router.push('/buy/pricing');
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        // 'padding' on both platforms: Android 15+ (API 35) forces edge-to-edge,
        // where windowSoftInputMode="adjustResize" no longer shifts content for
        // the keyboard, so the app has to consume the IME inset itself.
        behavior="padding"
      >
        <FlowHeader
          title={product.name}
          onBack={back}
          // A one-step form has nothing to count, so the bar is left off.
          progress={form.steps > 1 ? [step, form.steps] : undefined}
        />

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <form.Body step={step} />
        </ScrollView>

        <FlowFooter>
          <Button
            title={isLast ? (form.submitLabel ?? 'Get my quote') : 'Continue'}
            disabled={!canContinue}
            onPress={next}
          />
        </FlowFooter>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.surface },
  body: {
    paddingTop: 22,
    paddingHorizontal: sizes.screenPaddingFlow,
    paddingBottom: 24,
  },
});
