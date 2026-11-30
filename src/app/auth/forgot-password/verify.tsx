import { sendPasswordResetCode } from '@/api/auth';
import { messageFor } from '@/api/errors';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { EmptyArt } from '@/components/ui/EmptyArt';
import { StatusRow } from '@/components/ui/StatusRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, sizes } from '@/theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const RESEND_SECONDS = 30;

/**
 * "Check your email", not "enter the code".
 *
 * This screen used to collect a 6-digit code, which this backend never
 * sends. Account/ResetPassword takes a `userId` and a long `resetCode`,
 * both of which arrive in an emailed link — there is no endpoint that
 * exchanges a short typed code for a reset. Asking for one would have been
 * a dead end: no code the user typed could ever have been accepted.
 *
 * The link lands back in the app on ./reset, which does the actual reset.
 * Until deep links are configured for the `primo` scheme, following it
 * opens the web portal instead, which resets the same password.
 */
export default function CheckYourEmail() {
  const router = useRouter();
  // Route params always arrive as string | string[], never the original type.
  const { email } = useLocalSearchParams<{ email?: string }>();

  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const resend = async () => {
    if (!email || secondsLeft > 0 || resending) return;
    setResending(true);
    setError(null);
    setResent(false);

    try {
      await sendPasswordResetCode(email);
      setResent(true);
      setSecondsLeft(RESEND_SECONDS);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      <View style={styles.body}>
        <BackButton />

        <View style={styles.art}>
          <EmptyArt icon="mail" />
        </View>

        <View style={styles.intro}>
          <Text
            variant="authH1"
            style={styles.centered}
          >
            Check your email
          </Text>
          <Text
            variant="body"
            color="textMuted"
            style={styles.centered}
          >
            {/* Deliberately conditional: ABP answers the same way whether or
                not the address has an account, and saying "we've sent you an
                email" would leak which addresses are registered. */}
            If{' '}
            <Text
              variant="body"
              color="ink"
              style={styles.email}
            >
              {email ?? 'that address'}
            </Text>{' '}
            has a Primo account, there&apos;s a link on its way. Open it to
            set a new password.
          </Text>
        </View>

        {resent ? (
          <StatusRow
            tone="done"
            title="Sent again"
          />
        ) : null}

        {error ? (
          <StatusRow
            tone="error"
            title={error}
          />
        ) : null}

        <Pressable
          onPress={() => void resend()}
          disabled={secondsLeft > 0 || resending}
          hitSlop={10}
          accessibilityRole="button"
          style={({ pressed }) => [styles.resend, pressed && styles.pressed]}
        >
          <Text
            variant="bodySm"
            color={secondsLeft > 0 ? 'textFaint' : 'primary'}
          >
            {secondsLeft > 0
              ? `Send it again in ${secondsLeft}s`
              : 'Send it again'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Button
          title="Back to log in"
          onPress={() => router.replace('/auth/login')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  body: { flex: 1, paddingHorizontal: sizes.screenPaddingAuth },
  art: { alignItems: 'center', marginTop: 28 },
  intro: { gap: 8, marginBottom: 20 },
  centered: { textAlign: 'center' },
  email: { fontFamily: fonts.bodySemi },
  resend: { alignSelf: 'center', marginTop: 16, padding: 8 },
  pressed: { opacity: 0.6 },
  footer: {
    paddingHorizontal: sizes.screenPaddingAuth,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
