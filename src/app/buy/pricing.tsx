import { FlowHeader } from '@/components/buy/FlowHeader';
import { Loading } from '@/components/buy/Loading';
import { EmptyArt } from '@/components/ui/EmptyArt';
import { EmptyState } from '@/components/ui/EmptyState';
import { messageFor } from '@/api/errors';
import { useAppState } from '@/state/app';
import { priceQuote, productById } from '@/state/buy-service';
import { colors, sizes } from '@/theme';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Pricing() {
  const router = useRouter();
  const productId = useAppState((state) => state.quote.productId);
  const product = productById(productId);

  const [error, setError] = useState<string | null>(null);

  // Strict mode and fast refresh both re-run effects; the quote must be
  // priced once, not twice.
  const hasStarted = useRef(false);

  const run = useCallback(() => {
    setError(null);
    priceQuote()
      .then((result) => {
        // replace, not push: the spinner must not come back on a swipe back.
        if (result) router.replace('/buy/quote-result');
        else router.back();
      })
      .catch((caught: unknown) => {
        // Without this the rejection was unhandled and the spinner span
        // forever — the one failure mode a user cannot escape. Six endpoints
        // can fail here now rather than one, so it is shown and retryable.
        setError(messageFor(caught));
      });
  }, [router]);

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    run();
  }, [run]);

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      {error ? (
        // A header with a back chevron, because most failures here are the
        // insurer rejecting something the customer entered — a date, a
        // value — and "Try again" alone would just resend the same rejected
        // quote. They need a way back to the form to change it.
        <>
          <FlowHeader
            title="Your quote"
            onBack={() => router.back()}
          />
          <View style={styles.errorBody}>
            <EmptyState
              art={
                <EmptyArt
                  icon="alert-circle"
                  tone="danger"
                />
              }
              title="We couldn't price that"
              body={error}
              actionLabel="Try again"
              onAction={run}
            />
          </View>
        </>
      ) : (
        <View style={styles.flex}>
          <Loading
            title="Pricing your cover"
            body={`Asking ${product?.underwriter || 'the underwriter'} for a live premium. This may take a moment on a slow connection.`}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.surface },
  errorBody: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: sizes.screenPaddingFlow,
  },
});
