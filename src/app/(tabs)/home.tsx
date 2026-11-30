import { kycHref } from '@/components/kyc/navigation';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { EmptyArt } from '@/components/ui/EmptyArt';
import { Skeleton } from '@/components/ui/Skeleton';
import { TabScreen } from '@/components/ui/TabScreen';
import { Text } from '@/components/ui/Text';
import {
  formatNaira,
  initialsOf,
  policyStatus,
  premiumLabel,
  KYC_STEPS,
  useAppState,
  type Policy,
} from '@/state/app';
import { RemoteThumb } from '@/components/ui/RemoteThumb';
import { formatShortDate } from '@/state/dates';
import { loadPolicies } from '@/state/policy-service';
import { EDITORIAL_IMAGES } from '@/theme/imagery';
import { Image as ExpoImage } from 'expo-image';
import { colors, fonts, radius, sizes } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { useRouter, type Href } from 'expo-router';
import { type ComponentProps, useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

const QUICK_ACTIONS: {
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
  href: Href;
}[] = [
  { label: 'Buy cover', icon: 'shield', href: '/insurance' },
  { label: 'My policies', icon: 'file-text', href: '/policies' },
  { label: 'Refer & earn', icon: 'gift', href: '/rewards' },
];

const TIPS = [
  {
    title: 'What third-party cover actually pays for',
    readTime: '4 min read',
    image: EDITORIAL_IMAGES.thirdParty,
  },
  {
    title: 'Why your BVN speeds up every claim',
    readTime: '3 min read',
    image: EDITORIAL_IMAGES.bvn,
  },
];

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Home() {
  const router = useRouter();
  const user = useAppState((state) => state.user);
  const kyc = useAppState((state) => state.kyc);
  const policies = useAppState((state) => state.policies);

  const policiesStatus = useAppState((state) => state.policiesStatus);

  // Was a 1100ms timer pretending to be this request. It is a real one now.
  useEffect(() => {
    void loadPolicies();
  }, []);

  const loading = policiesStatus === 'idle' || policiesStatus === 'loading';

  const fullName = `${user.firstName} ${user.lastName}`;

  return (
    <TabScreen>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text
            color="surface"
            style={styles.avatarText}
          >
            {initialsOf(fullName)}
          </Text>
        </View>

        <View style={styles.greeting}>
          <Text
            color="textMuted"
            style={styles.greetingLabel}
          >
            {greetingFor(new Date().getHours())}
          </Text>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {user.firstName}
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
        >
          <Feather
            name="bell"
            size={20}
            color={colors.ink}
          />
          <View style={styles.bellDot} />
        </Pressable>
      </View>

      {kyc.status === 'incomplete' ? (
        <Pressable
          onPress={() => router.push(kycHref(kyc.currentStep))}
          style={({ pressed }) => [styles.kycBanner, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`Complete your KYC, step ${kyc.currentStep} of ${KYC_STEPS.length}`}
        >
          <View style={styles.kycRow}>
            <View style={styles.kycBadge}>
              <Text style={styles.kycBadgeText}>{kyc.currentStep}</Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.kycTitle}>
                Complete your KYC to buy insurance
              </Text>
              <Text
                variant="caption"
                color="textMuted"
                style={styles.kycSub}
              >
                Step {kyc.currentStep} of {KYC_STEPS.length} ·{' '}
                {KYC_STEPS[kyc.currentStep - 1]}
              </Text>
            </View>
            <Feather
              name="chevron-right"
              size={20}
              color={colors.textFaint}
            />
          </View>
          <ProgressBar progress={kyc.currentStep / KYC_STEPS.length} />
        </Pressable>
      ) : null}

      <View style={styles.quickActions}>
        {QUICK_ACTIONS.map((action) => (
          <Pressable
            key={action.label}
            onPress={() => router.navigate(action.href)}
            style={({ pressed }) => [
              styles.quickAction,
              pressed && styles.pressed,
            ]}
            accessibilityRole="button"
          >
            <Feather
              name={action.icon}
              size={22}
              color={colors.primary}
            />
            <Text
              variant="label"
              style={styles.quickActionLabel}
            >
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.sectionHeader}>
        <Text variant="sectionH2">Active cover</Text>
        <Pressable
          onPress={() => router.navigate('/policies')}
          hitSlop={12}
          accessibilityRole="button"
        >
          <Text
            variant="label"
            color="primary"
          >
            {policies.length > 1 ? `See all ${policies.length}` : 'See all'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.cover}>
        {loading ? (
          <View style={styles.card}>
            <Skeleton
              width="46%"
              height={14}
            />
            <Skeleton
              width="66%"
              height={30}
              radius={9}
              style={styles.skeletonAmount}
            />
            <Skeleton
              width="80%"
              height={12}
              radius={6}
            />
          </View>
        ) : policies.length === 0 ? (
          <EmptyState
            art={<EmptyArt icon="shield" />}
            title="You're not covered yet"
            body="Pick a category and get a priced quote in a couple of minutes."
            actionLabel="Browse cover"
            onAction={() => router.navigate('/insurance')}
          />
        ) : (
          <ActiveCoverCard
            policy={policies[0]}
            onPress={() => router.navigate('/policies')}
          />
        )}
      </View>

      <Text
        variant="sectionH2"
        style={styles.tipsHeading}
      >
        Insurance tips
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Bleeds to the screen edges so cards scroll under the side padding.
        style={styles.tips}
        contentContainerStyle={styles.tipsContent}
      >
        {TIPS.map((tip) => (
          <View
            key={tip.title}
            style={styles.tip}
          >
            <ExpoImage
              source={tip.image}
              style={styles.tipArt}
              contentFit="cover"
              transition={160}
              accessible={false}
            />
            <View style={styles.tipBody}>
              <Text style={styles.tipTitle}>{tip.title}</Text>
              <Text
                color="textFaint"
                style={styles.tipMeta}
              >
                {tip.readTime}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </TabScreen>
  );
}

/**
 * The one policy Home leads with.
 *
 * It used to headline the sum insured, which the API does not send: the
 * card showed a large em dash over the words "Cover amount", then "Next
 * debit —" underneath. Two of its four figures were dashes.
 *
 * So the hero is whichever number is actually known — the sum insured for
 * a policy bought on this device, the premium for one read back from the
 * server — and the row beneath it carries the payment that really happened
 * rather than a schedule the response has no field for.
 */
function ActiveCoverCard({
  policy,
  onPress,
}: {
  policy: Policy;
  onPress: () => void;
}) {
  const status = policyStatus(policy);

  const hero =
    policy.coverAmount !== null
      ? { value: formatNaira(policy.coverAmount), caption: 'Cover amount' }
      : policy.premiumMonthly !== null
        ? {
            value: formatNaira(policy.premiumMonthly),
            caption: 'Premium a month',
          }
        : {
            value: formatNaira(policy.premiumYearly),
            caption: 'Premium a year',
          };

  const paidOn = policy.payment?.paidOn
    ? formatShortDate(policy.payment.paidOn.slice(0, 10))
    : null;
  const startedOn = policy.startedOn
    ? formatShortDate(policy.startedOn.slice(0, 10))
    : null;

  // The reference line: the policy number if it has one, else the quote it
  // came from, with the product code after it when there is room.
  const reference = [
    policy.policyNumber || (policy.quoteNumber ? `Quote ${policy.quoteNumber}` : ''),
    policy.underwriter,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Opens your policies"
      accessibilityLabel={`${policy.name}, ${status.label}. ${hero.caption} ${hero.value}.`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.coverTop}>
        <RemoteThumb uri={policy.imageUrl} />
        <View style={styles.flex}>
          <Text
            style={styles.coverName}
            numberOfLines={2}
          >
            {policy.name}
          </Text>
          {reference ? (
            <Text
              variant="caption"
              color="textMuted"
              numberOfLines={1}
            >
              {reference}
            </Text>
          ) : null}
        </View>
        <Pill
          label={status.label}
          tone={status.tone}
        />
      </View>

      <Text
        variant="policyAmount"
        style={styles.heroAmount}
      >
        {hero.value}
      </Text>
      <Text
        variant="caption"
        color="textMuted"
      >
        {hero.caption}
      </Text>

      <View style={styles.coverColumns}>
        <View style={styles.flex}>
          <Text
            color="textFaint"
            style={styles.columnLabel}
          >
            {policy.nextDebit ? 'Next debit' : 'Last payment'}
          </Text>
          <Text
            style={styles.columnValue}
            numberOfLines={1}
          >
            {policy.nextDebit ??
              (policy.payment
                ? `${formatNaira(Math.round(policy.payment.total))}${paidOn ? ` · ${paidOn}` : ''}`
                : '—')}
          </Text>
        </View>
        <View style={styles.flex}>
          <Text
            color="textFaint"
            style={styles.columnLabel}
          >
            {startedOn ? 'Started' : 'Premium'}
          </Text>
          <Text
            style={styles.columnValue}
            numberOfLines={1}
          >
            {startedOn ?? premiumLabel(policy)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 22,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.displaySemi, fontSize: 16, lineHeight: 20 },
  greeting: { flex: 1 },
  greetingLabel: { fontSize: 13, lineHeight: 18 },
  name: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 22 },
  bell: {
    width: sizes.hitArea,
    height: sizes.hitArea,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    // 8pt dot plus the 2pt white ring that separates it from the bell.
    width: 12,
    height: 12,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.danger,
  },
  kycBanner: {
    padding: 16,
    borderRadius: radius.cardLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 18,
  },
  kycRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  kycBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kycBadgeText: { fontFamily: fonts.displaySemi, fontSize: 13, lineHeight: 17 },
  kycTitle: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 19 },
  kycSub: { marginTop: 3 },
  quickActions: { flexDirection: 'row', gap: 10, marginBottom: 22 },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  quickActionLabel: { fontSize: 12, lineHeight: 16 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cover: { marginBottom: 24 },
  card: {
    padding: 18,
    borderRadius: radius.cardLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  skeletonAmount: { marginTop: 14, marginBottom: 18 },
  emptyArt: { alignSelf: 'stretch', marginBottom: 16 },
  cardPressed: { opacity: 0.9, backgroundColor: colors.canvas },
  coverName: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 21 },
  heroAmount: { marginTop: 16 },
  coverTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  coverMeta: { marginTop: 6, marginBottom: 16 },
  coverColumns: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  columnLabel: { fontSize: 11, lineHeight: 15 },
  columnValue: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  tipsHeading: { marginBottom: 12 },
  tips: { marginHorizontal: -sizes.screenPaddingFlow },
  tipsContent: {
    gap: 12,
    paddingHorizontal: sizes.screenPaddingFlow,
    paddingBottom: 8,
  },
  tip: {
    width: 220,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  tipArt: {
    width: '100%',
    height: 94,
    backgroundColor: colors.field,
  },
  tipBody: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 16 },
  tipTitle: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 19 },
  tipMeta: { fontSize: 11, lineHeight: 15, marginTop: 4 },
});
