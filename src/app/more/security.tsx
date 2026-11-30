import { changePassword } from '@/api/auth';
import { messageFor } from '@/api/errors';
import { FlowHeader } from '@/components/buy/FlowHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  PasswordStrength,
  scorePassword,
} from '@/components/ui/PasswordStrength';
import { StatusRow } from '@/components/ui/StatusRow';
import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { setBiometricEnabled, useSession } from '@/state/session';
import { colors, fonts, radius, sizes } from '@/theme';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Matches the signup rule, so the two screens cannot disagree. */
const MIN_PASSWORD = 8;

export default function Security() {
  const router = useRouter();
  const biometricEnabled = useSession((state) => state.biometricEnabled);

  const [hasHardware, setHasHardware] = useState(false);
  const [method, setMethod] = useState('Biometric unlock');

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Whether to offer the switch at all, and what to call it on this device.
  useEffect(() => {
    void (async () => {
      const [supported, enrolled, types] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
        LocalAuthentication.supportedAuthenticationTypesAsync(),
      ]);
      setHasHardware(supported && enrolled);
      if (
        types.includes(
          LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
        )
      ) {
        setMethod('Face ID');
      } else if (
        types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
      ) {
        setMethod('Fingerprint');
      }
    })();
  }, []);

  const mismatch = confirm.length > 0 && confirm !== next;
  const canSave =
    current.length > 0 &&
    next.length >= MIN_PASSWORD &&
    confirm === next &&
    // Changing a password to itself is a no-op the server would accept.
    next !== current &&
    !saving;

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    setDone(false);

    try {
      await changePassword({ currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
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
        <FlowHeader
          title="Security"
          onBack={() => router.back()}
        />

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {hasHardware ? (
            <View style={styles.group}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>Unlock with {method}</Text>
                  <Text
                    variant="caption"
                    color="textMuted"
                    style={styles.rowBody}
                  >
                    Ask for {method} when Primo opens, instead of your
                    password.
                  </Text>
                </View>
                <Toggle
                  value={biometricEnabled}
                  onChange={setBiometricEnabled}
                  accessibilityLabel={`Unlock with ${method}`}
                />
              </View>
            </View>
          ) : null}

          <Text
            variant="sectionH2"
            style={styles.heading}
          >
            Change password
          </Text>

          <View style={styles.fields}>
            <Input
              label="Current password"
              value={current}
              onChangeText={setCurrent}
              placeholder="Your current password"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
            />

            <View>
              <Input
                label="New password"
                value={next}
                onChangeText={setNext}
                placeholder={`At least ${MIN_PASSWORD} characters`}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
              />
              {next.length > 0 ? (
                <View style={styles.strength}>
                  <PasswordStrength score={scorePassword(next)} />
                </View>
              ) : null}
            </View>

            <Input
              label="Confirm new password"
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Type it again"
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              error={mismatch ? 'These do not match' : undefined}
            />
          </View>

          {error ? (
            <View style={styles.status}>
              <StatusRow
                tone="error"
                title={error}
              />
            </View>
          ) : null}

          {done ? (
            <View style={styles.status}>
              <StatusRow
                tone="done"
                title="Password changed"
              />
            </View>
          ) : null}

          <Button
            title="Change password"
            disabled={!canSave}
            loading={saving}
            onPress={() => void submit()}
            style={styles.submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  body: {
    paddingTop: 18,
    paddingHorizontal: sizes.screenPaddingFlow,
    paddingBottom: 32,
  },
  group: {
    borderRadius: radius.cardLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 24,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  rowTitle: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 21 },
  rowBody: { marginTop: 3, lineHeight: 18 },
  heading: { marginBottom: 14 },
  fields: { gap: 14 },
  strength: { marginTop: 10 },
  status: { marginTop: 16 },
  submit: { marginTop: 22 },
});
