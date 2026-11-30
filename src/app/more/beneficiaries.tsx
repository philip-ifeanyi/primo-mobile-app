import {
  deleteBeneficiary,
  fetchBeneficiaries,
  fetchRelationshipTypes,
  saveBeneficiary,
  type Beneficiary,
  type RelationshipType,
} from '@/api/beneficiaries';
import { messageFor } from '@/api/errors';
import { peekUserId } from '@/api/tokens';
import { FlowHeader } from '@/components/buy/FlowHeader';
import { Button } from '@/components/ui/Button';
import { EmptyArt } from '@/components/ui/EmptyArt';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { OptionSheet } from '@/components/ui/OptionSheet';
import { SelectRow } from '@/components/ui/SelectRow';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusRow } from '@/components/ui/StatusRow';
import { Text } from '@/components/ui/Text';
import { colors, fonts, radius, sizes } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Shares across all beneficiaries must land on exactly this. */
const TOTAL_SHARE = 100;

export default function Beneficiaries() {
  const router = useRouter();

  const [list, setList] = useState<Beneficiary[] | null>(null);
  const [types, setTypes] = useState<RelationshipType[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);

  const [surname, setSurname] = useState('');
  const [otherNames, setOtherNames] = useState('');
  const [relationship, setRelationship] = useState<string | null>(null);
  const [mobileNo, setMobileNo] = useState('');
  const [share, setShare] = useState('');

  /**
   * Nothing is written to state until after the awaits.
   *
   * Not a style choice: this runs from an effect, and a setState in an
   * effect body before the first await triggers a cascading render that the
   * compiler's lint rules reject. Signed out (no user id) resolves to an
   * empty list rather than returning early, for the same reason.
   */
  const load = useCallback(async () => {
    const userId = peekUserId();

    try {
      const [people, relationshipTypes] = await Promise.all([
        userId === null
          ? Promise.resolve<Beneficiary[]>([])
          : fetchBeneficiaries(userId),
        fetchRelationshipTypes(),
      ]);
      setError(null);
      setList(people);
      setTypes(relationshipTypes);
    } catch (caught) {
      setError(messageFor(caught));
      setList([]);
    }
  }, []);

  // The rule below fires because `load` contains setState and is called from
  // an effect. It cannot see that every setState in there happens after an
  // await, so none of them runs synchronously during this effect and no
  // cascading render is possible. Same situation, and same treatment, as
  // components/auth/LockScreen.tsx.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const allocated = (list ?? []).reduce(
    (total, person) => total + person.sharePercentage,
    0
  );
  const remaining = TOTAL_SHARE - allocated;

  const shareValue = Number(share);
  const shareIsValid =
    share.length > 0 && shareValue > 0 && shareValue <= remaining;

  const canSave =
    surname.trim().length > 0 &&
    otherNames.trim().length > 0 &&
    relationship !== null &&
    mobileNo.trim().length > 0 &&
    shareIsValid &&
    !saving;

  const resetForm = () => {
    setSurname('');
    setOtherNames('');
    setRelationship(null);
    setMobileNo('');
    setShare('');
    setAdding(false);
  };

  const submit = async () => {
    if (!canSave || relationship === null) return;
    setSaving(true);
    setError(null);

    try {
      await saveBeneficiary({
        surname: surname.trim(),
        otherNames: otherNames.trim(),
        relationshipType: relationship,
        mobileNo: mobileNo.trim(),
        sharePercentage: shareValue,
      });
      resetForm();
      await load();
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    setError(null);
    try {
      await deleteBeneficiary(id);
      await load();
    } catch (caught) {
      setError(messageFor(caught));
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
          title="Beneficiaries"
          onBack={() => router.back()}
        />

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text
            variant="bodySm"
            color="textMuted"
            style={styles.intro}
          >
            Who a claim pays out to, and in what share. The shares have to add
            up to {TOTAL_SHARE}% before a claim can be settled without us
            coming back to you.
          </Text>

          {list === null ? (
            <View style={styles.list}>
              <Skeleton
                width="100%"
                height={78}
              />
              <Skeleton
                width="100%"
                height={78}
              />
            </View>
          ) : list.length === 0 ? (
            <EmptyState
              art={<EmptyArt icon="users" />}
              title="No beneficiaries yet"
              body="Add the people who should be paid if a claim is made on your policies."
            />
          ) : (
            <View style={styles.list}>
              {list.map((person) => (
                <View
                  key={person.id}
                  style={styles.card}
                >
                  <View style={styles.flex}>
                    <Text
                      style={styles.name}
                      numberOfLines={1}
                    >
                      {person.otherNames} {person.surname}
                    </Text>
                    <Text
                      variant="caption"
                      color="textMuted"
                    >
                      {person.relationshipType} · {person.mobileNo}
                    </Text>
                  </View>
                  <Text style={styles.share}>{person.sharePercentage}%</Text>
                  <Pressable
                    onPress={() => void remove(person.id)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${person.otherNames} ${person.surname}`}
                    style={({ pressed }) => [pressed && styles.pressed]}
                  >
                    <Feather
                      name="x"
                      size={18}
                      color={colors.textMuted}
                    />
                  </Pressable>
                </View>
              ))}

              <View style={styles.totalRow}>
                <Text
                  variant="bodySm"
                  color="textMuted"
                >
                  Allocated
                </Text>
                <Text style={styles.name}>
                  {allocated}% of {TOTAL_SHARE}%
                </Text>
              </View>
            </View>
          )}

          {error ? (
            <View style={styles.status}>
              <StatusRow
                tone="error"
                title={error}
              />
            </View>
          ) : null}

          {adding ? (
            <View style={styles.form}>
              <View style={styles.pair}>
                <Input
                  label="First name"
                  containerStyle={styles.flex}
                  value={otherNames}
                  onChangeText={setOtherNames}
                  placeholder="Chidi"
                  autoCapitalize="words"
                />
                <Input
                  label="Surname"
                  containerStyle={styles.flex}
                  value={surname}
                  onChangeText={setSurname}
                  placeholder="Eze"
                  autoCapitalize="words"
                />
              </View>

              <SelectRow
                label="Relationship"
                value={relationship}
                placeholder={
                  types.length ? 'Choose a relationship' : 'Loading…'
                }
                onPress={() => {
                  if (types.length) setPicking(true);
                }}
              />

              <Input
                label="Phone number"
                value={mobileNo}
                onChangeText={(next) =>
                  setMobileNo(next.replace(/[^\d+]/g, '').slice(0, 14))
                }
                placeholder="08012345678"
                keyboardType="phone-pad"
              />

              <Input
                label="Share"
                value={share}
                onChangeText={(next) =>
                  setShare(next.replace(/\D/g, '').slice(0, 3))
                }
                placeholder={String(remaining)}
                keyboardType="number-pad"
                rightSlot={
                  <Text
                    variant="bodySm"
                    color="textMuted"
                  >
                    %
                  </Text>
                }
                helper={
                  remaining > 0
                    ? `${remaining}% still unallocated`
                    : 'Every share is allocated — remove someone first'
                }
                helperColor={remaining > 0 ? 'textFaint' : 'danger'}
                error={
                  share.length > 0 && !shareIsValid
                    ? `Enter a share between 1 and ${remaining}`
                    : undefined
                }
              />

              <View style={styles.formActions}>
                <Button
                  title="Save beneficiary"
                  disabled={!canSave}
                  loading={saving}
                  onPress={() => void submit()}
                />
                <Button
                  title="Cancel"
                  variant="text"
                  onPress={resetForm}
                />
              </View>
            </View>
          ) : (
            <View style={styles.addWrap}>
              <Button
                title="Add a beneficiary"
                variant="outline"
                disabled={list === null || remaining <= 0}
                onPress={() => setAdding(true)}
              />
              {list !== null && remaining <= 0 ? (
                <Text
                  variant="caption"
                  color="textFaint"
                  style={styles.addHint}
                >
                  All {TOTAL_SHARE}% is allocated. Remove someone to add
                  another.
                </Text>
              ) : null}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {picking ? (
        <OptionSheet
          title="Relationship"
          options={types.map((type) => ({ key: type.code, label: type.name }))}
          selectedKey={relationship}
          onSelect={(option) => setRelationship(option.key)}
          onDismiss={() => setPicking(false)}
        />
      ) : null}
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
  intro: { marginBottom: 18, lineHeight: 20 },
  list: { gap: 10, marginBottom: 18 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  name: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 21 },
  share: { fontFamily: fonts.displayMedium, fontSize: 15, lineHeight: 21 },
  pressed: { opacity: 0.6 },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  status: { marginBottom: 16 },
  form: { gap: 14 },
  pair: { flexDirection: 'row', gap: 12 },
  formActions: { gap: 4, marginTop: 4 },
  addWrap: { gap: 10 },
  addHint: { textAlign: 'center' },
});
