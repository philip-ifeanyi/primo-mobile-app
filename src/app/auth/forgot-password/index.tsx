import { sendPasswordResetCode } from '@/api/auth';
import { messageFor } from '@/api/errors';
import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusRow } from '@/components/ui/StatusRow';
import { Text } from '@/components/ui/Text';
import { colors, sizes } from '@/theme';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = EMAIL_PATTERN.test(email) && !sending;

  const submit = async () => {
    if (!canSubmit) return;
    setSending(true);
    setError(null);

    try {
      await sendPasswordResetCode(email);
      router.push({
        pathname: '/auth/forgot-password/verify',
        params: { email },
      });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
      >
        <View style={styles.body}>
          <BackButton />

          <View style={styles.intro}>
            <Text variant="authH1">Reset your password</Text>
            <Text
              variant="body"
              color="textMuted"
            >
              Enter the email on your account and we&apos;ll email you a link
              to set a new one.
            </Text>
          </View>

          <Input
            label="Email address"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            autoFocus
          />

          {error ? (
            <View style={styles.status}>
              <StatusRow
                tone="error"
                title={error}
              />
            </View>
          ) : null}
        </View>

        <View style={styles.footer}>
          <Button
            title="Send reset link"
            disabled={!canSubmit}
            loading={sending}
            onPress={() => void submit()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  body: { flex: 1, paddingHorizontal: sizes.screenPaddingAuth },
  intro: { gap: 8, marginTop: 8, marginBottom: 28 },
  status: { marginTop: 16 },
  footer: {
    paddingHorizontal: sizes.screenPaddingAuth,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
