import { EmptyArt } from '@/components/ui/EmptyArt';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { Skeleton } from '@/components/ui/Skeleton';
import { TabScreen } from '@/components/ui/TabScreen';
import { Text } from '@/components/ui/Text';
import {
  formatNairaOrDash,
  policyStatus,
  premiumLabel,
  useAppState,
} from '@/state/app';
import { colors, fonts, radius } from '@/theme';
import { loadPolicies } from '@/state/policy-service';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

const SEGMENTS = ['Policies', 'Mandates'] as const;
type Segment = (typeof SEGMENTS)[number];

export default function Policies() {
  const router = useRouter();
  const policies = useAppState((state) => state.policies);
  const policiesStatus = useAppState((state) => state.policiesStatus);
  const [segment, setSegment] = useState<Segment>('Policies');

  useEffect(() => {
    void loadPolicies();
  }, []);

  return (
    <TabScreen>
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

      {segment === 'Mandates' ? (
        <EmptyState
          art={<EmptyArt icon="repeat" />}
          title="No mandates yet"
          body="Direct debit mandates you set up at checkout will show up here."
        />
      ) : policiesStatus === 'loading' ? (
        <View style={styles.list}>
          <Skeleton
            width="100%"
            height={132}
          />
          <Skeleton
            width="100%"
            height={132}
          />
        </View>
      ) : policiesStatus === 'error' ? (
        <EmptyState
          art={
            <EmptyArt
              icon="wifi-off"
              tone="danger"
            />
          }
          title="We couldn't load your policies"
          body="Check your connection and try again."
          actionLabel="Try again"
          onAction={() => void loadPolicies({ force: true })}
        />
      ) : policies.length === 0 ? (
        <EmptyState
          art={<EmptyArt icon="file-text" />}
          title="No policies yet"
          body="Policies you buy will show up here with documents and payment history."
          actionLabel="Buy insurance"
          onAction={() => router.navigate('/insurance')}
        />
      ) : (
        <View style={styles.list}>
          {policies.map((policy) => (
            <View
              key={policy.id}
              style={styles.card}
            >
              <View style={styles.cardTop}>
                <Text
                  style={styles.policyName}
                  numberOfLines={1}
                >
                  {policy.name}
                </Text>
                <Pill
                  label={policyStatus(policy).label}
                  tone={policyStatus(policy).tone}
                />
              </View>
              <Text
                variant="caption"
                color="textMuted"
                style={styles.policyNumber}
              >
                {policy.policyNumber}
              </Text>
              <View style={styles.columns}>
                <View style={styles.flex}>
                  <Text
                    color="textFaint"
                    style={styles.columnLabel}
                  >
                    Cover
                  </Text>
                  <Text style={styles.columnValue}>
                    {formatNairaOrDash(policy.coverAmount)}
                  </Text>
                </View>
                <View style={styles.flex}>
                  {/* Not "Expires": UserProductDto carries no expiry date,
                      so the premium is the second figure we can stand
                      behind. */}
                  <Text
                    color="textFaint"
                    style={styles.columnLabel}
                  >
                    Premium
                  </Text>
                  <Text style={styles.columnValue}>
                    {premiumLabel(policy)}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  policyName: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    lineHeight: 22,
  },
  policyNumber: { marginBottom: 14 },
  columns: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  columnLabel: { fontSize: 11, lineHeight: 15 },
  columnValue: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
});
