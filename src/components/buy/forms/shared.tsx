import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { setQuote, useAppState, type QuoteState } from '@/state/app';
import { colors, radius } from '@/theme';
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * What a product's quote form has to supply.
 *
 * The host screen (app/buy/quote.tsx) owns everything shared: the header,
 * the step counter, the back chevron, the scroll view and the footer button.
 * A form supplies only how many steps it has, whether a step may be left,
 * and the fields themselves. That split is why adding the five non-motor
 * products did not mean five more copies of the flow chrome.
 */
export type QuoteFormSpec = {
  steps: number;
  /**
   * Whether `step` is complete. Called on every keystroke, so it must be
   * cheap and must not allocate anything the caller holds on to.
   *
   * This is the only gate on the footer button, and therefore the only thing
   * stopping a request the backend will reject — so it mirrors each
   * endpoint's required fields rather than being a UX nicety.
   */
  isStepComplete: (quote: QuoteState, step: number) => boolean;
  /** The step's own fields. Rendered inside the host's ScrollView. */
  Body: ComponentType<{ step: number }>;
  /** Label for the button that finishes the form. */
  submitLabel?: string;
};

/** The heading and one-line explanation at the top of every step. */
export function StepIntro({ title, body }: { title: string; body: string }) {
  return (
    <View>
      <Text
        variant="stepH1"
        style={styles.heading}
      >
        {title}
      </Text>
      <Text
        variant="bodySm"
        color="textMuted"
        style={styles.sub}
      >
        {body}
      </Text>
    </View>
  );
}

/**
 * The "Full name" field that closes every quote form.
 *
 * Sent as the quote's `signature`. Despite that name it is not a
 * cryptographic signature — it is the name the policy is issued in, and
 * typing it is the customer's declaration that the details above are true.
 * Which is why the profile name is only ever the *placeholder*: a
 * declaration the customer did not type is not a declaration.
 */
export function SignatureField() {
  const signature = useAppState((state) => state.quote.signature);
  const fullName = useAppState((state) =>
    `${state.user.firstName} ${state.user.lastName}`.trim()
  );

  return (
    <View style={styles.signature}>
      <Input
        label="Full name"
        value={signature}
        onChangeText={(next) => setQuote({ signature: next })}
        placeholder={fullName || 'Your full name'}
        autoCapitalize="words"
        autoComplete="name"
      />
      <Text
        variant="caption"
        color="textFaint"
        style={styles.helper}
      >
        The name your policy will be issued in. Entering it confirms the
        details above are correct.
      </Text>
    </View>
  );
}

/** True when a signature has actually been typed. */
export function hasSignature(quote: QuoteState) {
  return quote.signature.trim().length > 0;
}

/** A positive amount was entered, not just a zero or an empty field. */
export function isAmount(value: number | null) {
  return value !== null && value > 0;
}

export const formStyles = StyleSheet.create({
  fields: { gap: 14 },
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  section: { marginTop: 16 },
  helper: { marginTop: 7 },
  note: {
    marginTop: 18,
    borderRadius: radius.button,
    backgroundColor: colors.field,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
});

const styles = StyleSheet.create({
  heading: { marginBottom: 6 },
  sub: { marginBottom: 22 },
  signature: { marginTop: 16 },
  helper: { marginTop: 7 },
});
