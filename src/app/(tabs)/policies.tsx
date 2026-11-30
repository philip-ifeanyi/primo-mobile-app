import { EmptyArt } from '@/components/ui/EmptyArt';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { RemoteThumb } from '@/components/ui/RemoteThumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import {
  formatNaira,
  policyStatus,
  premiumLabel,
  useAppState,
  type Policy,
} from '@/state/app';
import type { Mandate } from '@/api/mandates';
import { openHttpsUrl } from '@/state/links';
import { formatShortDate } from '@/state/dates';
import { loadMandates, loadPolicies } from '@/state/policy-service';
import { colors, fonts, radius, sizes } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SEGMENTS = ['Policies', 'Mandates'] as const;
type Segment = (typeof SEGMENTS)[number];

/** "2025-08-13T13:56:55+00:00" -> "13 Aug 2025". */
function onDate(iso: string | null) {
  return iso ? formatShortDate(iso.slice(0, 10)) : null;
}

export default function Policies() {
  const router = useRouter();
  const policies = useAppState((state) => state.policies);
  const policiesStatus = useAppState((state) => state.policiesStatus);
  const mandates = useAppState((state) => state.mandates);
  const mandatesStatus = useAppState((state) => state.mandatesStatus);
  const [segment, setSegment] = useState<Segment>('Policies');

  useEffect(() => {
    void loadPolicies();
    void loadMandates();
  }, []);

  const loading =
    segment === 'Policies'
      ? policiesStatus === 'idle' || policiesStatus === 'loading'
      : mandatesStatus === 'idle' || mandatesStatus === 'loading';

  const failed =
    segment === 'Policies'
      ? policiesStatus === 'error'
      : mandatesStatus === 'error';

  const retry = () =>
    segment === 'Policies'
      ? void loadPolicies({ force: true })
      : void loadMandates({ force: true });

  /**
   * The header rides on the list rather than above it.
   *
   * This screen used to be a ScrollView with every card mapped into it.
   * That was fine against fixtures and is not against the real API: this
   * account holds 95 policies, which is ~1,500 mounted views and every
   * product image decoded at once. A FlatList renders the few on screen.
   */
  const header = (
    <>
      <Text variant="tabH1">Policies</Text>

      <View
        style={styles.segmented}
        accessibilityRole="tablist"
      >
        {SEGMENTS.map((item) => {
          const selected = item === segment;
          return (
            <Pressable
              key={item}
              onPress={() => setSegment(item)}
              style={[styles.segment, selected && styles.segmentSelected]}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
            >
              <Text
                color={selected ? 'ink' : 'textMuted'}
                style={[
                  styles.segmentLabel,
                  selected && styles.segmentLabelSelected,
                ]}
              >
                {item}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );

  const body = (
    <>
      {loading ? (
        <View style={styles.list}>
          <Skeleton
            width="100%"
            height={148}
          />
          <Skeleton
            width="100%"
            height={148}
          />
        </View>
      ) : failed ? (
        <EmptyState
          art={
            <EmptyArt
              icon="wifi-off"
              tone="danger"
            />
          }
          title={`We couldn't load your ${segment.toLowerCase()}`}
          body="Check your connection and try again."
          actionLabel="Try again"
          onAction={retry}
        />
      ) : segment === 'Mandates' ? (
        mandates.length === 0 ? (
          <EmptyState
            art={<EmptyArt icon="repeat" />}
            title="No mandates yet"
            body="Direct debit mandates you set up at checkout will show up here."
          />
        ) : null
      ) : policies.length === 0 ? (
        <EmptyState
          art={<EmptyArt icon="file-text" />}
          title="No policies yet"
          body="Policies you buy will show up here with documents and payment history."
          actionLabel="Buy insurance"
          onAction={() => router.navigate('/insurance')}
        />
      ) : null}
    </>
  );

  // Only one of the two is ever non-empty, and `body` covers the loading,
  // failed and empty cases — so the list is either the rows or nothing.
  const rows: (Policy | Mandate)[] =
    loading || failed ? [] : segment === 'Policies' ? policies : mandates;

  return (
    // No bottom edge: the tab bar already sits on the bottom inset.
    <SafeAreaView
      style={styles.screen}
      edges={['top']}
    >
      <FlatList
        data={rows}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) =>
          // `policyNumber` exists only on a Policy, so it is the discriminant
          // between the two row shapes this list carries.
          'policyNumber' in item ? (
            <PolicyCard policy={item} />
          ) : (
            <MandateCard mandate={item} />
          )
        }
        ListHeaderComponent={
          <>
            {header}
            {body}
          </>
        }
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
        // Cards are tall and image-backed, so keep the mounted window small.
        initialNumToRender={6}
        windowSize={7}
        removeClippedSubviews
      />
    </SafeAreaView>
  );
}

function PolicyCard({ policy }: { policy: Policy }) {
  const status = policyStatus(policy);
  const paidOn = onDate(policy.payment?.paidOn ?? null);
  const startedOn = onDate(policy.startedOn);

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <RemoteThumb uri={policy.imageUrl} />

        <View style={styles.flex}>
          <Text
            style={styles.policyName}
            numberOfLines={2}
          >
            {policy.name}
          </Text>
          <Text
            variant="caption"
            color="textMuted"
            numberOfLines={1}
          >
            {policy.policyNumber || `Quote ${policy.quoteNumber ?? '—'}`}
          </Text>
        </View>

        <Pill
          label={status.label}
          tone={status.tone}
        />
      </View>

      <View style={styles.columns}>
        <Field
          label="Premium"
          value={premiumLabel(policy)}
        />
        <Field
          label="Last payment"
          value={
            policy.payment
              ? `${formatNaira(Math.round(policy.payment.total))}${paidOn ? ` · ${paidOn}` : ''}`
              : '—'
          }
        />
      </View>

      <View style={styles.columns}>
        <Field
          label="Started"
          value={startedOn ?? '—'}
        />
        <Field
          label="Paid with"
          value={policy.payment?.gateway ?? '—'}
        />
      </View>

      {policy.statusNote ? (
        <Text
          variant="caption"
          color="textFaint"
          style={styles.note}
        >
          {policy.statusNote}
        </Text>
      ) : null}

      {policy.documentUrl ? (
        <Pressable
          onPress={() => {
            void openHttpsUrl(policy.documentUrl);
          }}
          accessibilityRole="link"
          accessibilityLabel={`Open the certificate for ${policy.name}`}
          style={({ pressed }) => [styles.docRow, pressed && styles.pressed]}
        >
          <Feather
            name="download"
            size={16}
            color={colors.primary}
          />
          <Text
            variant="label"
            color="primary"
          >
            Certificate
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function MandateCard({ mandate }: { mandate: Mandate }) {
  const next = onDate(mandate.nextExecuteDate);
  const instrument = mandate.cardLast4
    ? `${mandate.cardType ?? 'Card'} ···· ${mandate.cardLast4}`
    : (mandate.bank ?? mandate.gateway ?? '—');

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <RemoteThumb
          uri={mandate.productImageUrl}
          icon="repeat"
        />
        <View style={styles.flex}>
          <Text
            style={styles.policyName}
            numberOfLines={2}
          >
            {mandate.name}
          </Text>
          <Text
            variant="caption"
            color="textMuted"
          >
            {mandate.frequency
              ? mandate.frequency.charAt(0) +
                mandate.frequency.slice(1).toLowerCase()
              : 'Recurring'}
          </Text>
        </View>
        <Pill
          label={mandate.isActive ? 'Active' : 'Stopped'}
          tone={mandate.isActive ? 'success' : 'neutral'}
        />
      </View>

      <View style={styles.columns}>
        <Field
          label="Amount"
          value={`${formatNaira(Math.round(mandate.amount))}${mandate.fee ? ` + ${formatNaira(Math.round(mandate.fee))} fee` : ''}`}
        />
        <Field
          label="Next debit"
          value={next ?? '—'}
        />
      </View>

      <View style={styles.columns}>
        <Field
          label="From"
          value={instrument}
        />
        <Field
          label="Ends"
          value={onDate(mandate.endDate) ?? '—'}
        />
      </View>
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.flex}>
      <Text
        color="textFaint"
        style={styles.columnLabel}
      >
        {label}
      </Text>
      <Text
        style={styles.columnValue}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: {
    paddingHorizontal: sizes.screenPaddingFlow,
    paddingTop: 12,
    paddingBottom: 20,
  },
  separator: { height: 12 },
  pressed: { opacity: 0.6 },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.input,
    backgroundColor: colors.field,
    marginTop: 16,
    marginBottom: 20,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 11,
  },
  segmentSelected: { backgroundColor: colors.surface },
  segmentLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  segmentLabelSelected: { fontFamily: fonts.bodySemi },
  list: { gap: 12 },
  card: {
    padding: 18,
    borderRadius: radius.cardLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 6,
  },
  policyName: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 21 },
  columns: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
  },
  columnLabel: { fontSize: 11, lineHeight: 15 },
  columnValue: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  note: { marginTop: 12 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
