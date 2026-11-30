import { FlowHeader } from '@/components/buy/FlowHeader';
import { kycHref } from '@/components/kyc/navigation';
import { EmptyArt } from '@/components/ui/EmptyArt';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { RemoteThumb } from '@/components/ui/RemoteThumb';
import { Text } from '@/components/ui/Text';
import { formatNaira, KYC_STEPS, startQuote, useAppState } from '@/state/app';
import { loadProducts, productsFor, useCatalogue } from '@/state/buy-service';
import { colors, fonts, radius, sizes } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Titles for the six categories the backend has quote endpoints for. */
const CATEGORY_NAMES: Record<string, string> = {
  motor: 'Motor',
  health: 'Health & Life',
  travel: 'Travel',
  home: 'Home',
  savings: 'Savings',
  education: 'Education',
};

export default function ProductList() {
  const router = useRouter();
  const { category } = useLocalSearchParams<{ category: string }>();

  const kyc = useAppState((state) => state.kyc);

  const title = CATEGORY_NAMES[category] ?? 'Insurance';

  // Subscribed, because the catalogue is fetched: the first render shows the
  // fixtures and the real products replace them when they arrive.
  const products = useCatalogue(() => productsFor(category));

  useEffect(() => {
    void loadProducts(category);
  }, [category]);
  // The insurance tiles check this too, but a deep link reaches this route
  // without passing them, and the rule is that no purchase may start before
  // KYC is approved. Blocking in place rather than redirecting: bouncing to
  // the gate sheet would send its "Not now" straight back here.
  const isGated = kyc.status !== 'approved';

  // The API carries no underwriter, so this is empty for real products and
  // the count line below falls back to just the product count.
  const underwriters = new Set(
    products.map((product) => product.underwriter).filter(Boolean)
  );

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      <FlowHeader
        title={title}
        onBack={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {isGated ? (
          <EmptyState
            art={
              <EmptyArt
                icon="lock"
                tone="accent"
              />
            }
            title="Finish KYC to buy cover"
            body={`Regulation requires us to verify your identity before a policy can be issued. You're on step ${kyc.currentStep} of ${KYC_STEPS.length}.`}
            actionLabel="Continue KYC"
            onAction={() => router.replace(kycHref(kyc.currentStep))}
          />
        ) : products.length === 0 ? (
          <EmptyState
            art={<EmptyArt icon="clock" />}
            title={`${title} cover is on the way`}
            body="We're still signing underwriters for this category. Try another one in the meantime."
            actionLabel="Browse other cover"
            onAction={() => router.replace('/insurance')}
          />
        ) : (
          <>
            <Text
              variant="caption"
              color="textMuted"
              style={styles.count}
            >
              {products.length}{' '}
              {products.length === 1 ? 'product' : 'products'}
              {underwriters.size
                ? ` from ${underwriters.size} ${underwriters.size === 1 ? 'underwriter' : 'underwriters'}`
                : ''}
            </Text>

            {products.map((product) => (
              <Pressable
                key={product.id}
                onPress={() => {
                  // Drops anything left from a previous quote. The category
                  // goes with it, so the quote knows which form to show and
                  // which of the six endpoints to price against.
                  startQuote(product.id, category);
                  router.push('/buy/quote');
                }}
                accessibilityRole="button"
                accessibilityHint="Opens the quote form"
                accessibilityLabel={`${product.name}${product.underwriter ? ` by ${product.underwriter}` : ''}, ${formatNaira(product.premiumMonthly)} a month`}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <View style={styles.cardTop}>
                  <RemoteThumb
                    uri={product.imageUrl}
                    size={48}
                  />

                  <View style={styles.flex}>
                    <Text
                      style={styles.name}
                      numberOfLines={2}
                    >
                      {product.name}
                    </Text>
                    {product.underwriter ? (
                      <Text
                        variant="caption"
                        color="textMuted"
                      >
                        {product.underwriter}
                      </Text>
                    ) : null}
                  </View>

                  {product.popular ? (
                    <Pill
                      label="Popular"
                      tone="neutral"
                    />
                  ) : null}
                </View>

                <Text
                  variant="caption"
                  color="textMuted"
                  style={styles.description}
                  numberOfLines={3}
                >
                  {product.description}
                </Text>

                {/* The price row doubles as the affordance: a chevron on the
                    right is what tells people the whole card is a button,
                    which nothing on it said before. */}
                <View style={styles.priceRow}>
                  <Text variant="productPrice">
                    {formatNaira(product.premiumMonthly)}
                  </Text>
                  <Text
                    variant="caption"
                    color="textMuted"
                    style={styles.flex}
                  >
                    / month
                  </Text>
                  <View style={styles.cta}>
                    <Text
                      variant="label"
                      color="primary"
                    >
                      Get a quote
                    </Text>
                    <Feather
                      name="chevron-right"
                      size={16}
                      color={colors.primary}
                    />
                  </View>
                </View>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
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
  count: { fontSize: 13, lineHeight: 18, marginBottom: 16 },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    padding: 18,
    marginBottom: 12,
  },
  // A visible press: the old 0.85 opacity was almost imperceptible on a
  // white card, so the card did not feel like a control.
  pressed: { opacity: 0.9, backgroundColor: colors.field, transform: [{ scale: 0.995 }] },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  name: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22 },
  description: { fontSize: 13, lineHeight: 20, marginBottom: 14 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
