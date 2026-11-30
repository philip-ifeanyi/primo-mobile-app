import { Button } from '@/components/ui/Button';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Input } from '@/components/ui/Input';
import { OptionSheet } from '@/components/ui/OptionSheet';
import { SelectRow } from '@/components/ui/SelectRow';
import { Text } from '@/components/ui/Text';
import {
  formatNaira,
  setQuoteHome,
  useAppState,
  type HomeItem,
} from '@/state/app';
import { applianceNames, loadAppliances, useCatalogue } from '@/state/buy-service';
import { colors, fonts, radius } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  formStyles as s,
  hasSignature,
  isAmount,
  SignatureField,
  StepIntro,
  type QuoteFormSpec,
} from './shared';

/**
 * One row of the contents list, with the only control that matters: remove.
 *
 * Editing an added item in place is deliberately not offered — removing and
 * re-adding is two taps and needs no extra state, where in-place editing of
 * a list row needs a whole second form.
 */
function ItemRow({
  item,
  onRemove,
}: {
  item: HomeItem;
  onRemove: () => void;
}) {
  return (
    <View style={styles.itemRow}>
      <View style={s.flex}>
        <Text style={styles.itemName}>{item.itemDesc}</Text>
        <Text
          variant="caption"
          color="textMuted"
        >
          {formatNaira(item.itemValue)}
        </Text>
      </View>
      <Pressable
        onPress={onRemove}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${item.itemDesc}`}
        style={({ pressed }) => [pressed && styles.pressed]}
      >
        <Feather
          name="x"
          size={18}
          color={colors.textMuted}
        />
      </Pressable>
    </View>
  );
}

function Body({ step }: { step: number }) {
  const home = useAppState((state) => state.quote.home);

  const [picking, setPicking] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState<number | null>(null);

  const names = useCatalogue(() => applianceNames());

  useEffect(() => {
    void loadAppliances();
  }, []);

  if (step === 1) {
    return (
      <View>
        <StepIntro
          title="Your home"
          body="Insure the building for what it would cost to rebuild."
        />

        <View style={s.fields}>
          <Input
            label="Address"
            value={home.location}
            onChangeText={(location) => setQuoteHome({ location })}
            placeholder="12 Adeola Odeku Street"
          />

          <View style={s.pair}>
            <Input
              label="City"
              containerStyle={s.flex}
              value={home.city}
              onChangeText={(city) => setQuoteHome({ city })}
              placeholder="Lagos"
            />
            <Input
              label="State"
              containerStyle={s.flex}
              value={home.state}
              onChangeText={(state) => setQuoteHome({ state })}
              placeholder="Lagos"
            />
          </View>

          <CurrencyInput
            label="Building value"
            value={home.buildingValue}
            onChange={(buildingValue) => setQuoteHome({ buildingValue })}
            placeholder="45,000,000"
          />

          <Input
            label="Description"
            value={home.description}
            onChangeText={(description) => setQuoteHome({ description })}
            placeholder="3-bedroom flat, second floor"
          />
        </View>
      </View>
    );
  }

  const contentsTotal = home.items.reduce(
    (total, item) => total + item.itemValue,
    0
  );

  // Already-added items are not offered again, so one television cannot be
  // insured twice by accident.
  const available = names.filter(
    (name) => !home.items.some((item) => item.itemDesc === name)
  );

  const addDraft = () => {
    if (!draftName || !isAmount(draftValue)) return;
    setQuoteHome({
      items: [...home.items, { itemDesc: draftName, itemValue: draftValue! }],
    });
    setDraftName(null);
    setDraftValue(null);
  };

  return (
    <View>
      <StepIntro
        title="Contents"
        body="List anything valuable you want covered. You can skip this and insure the building alone."
      />

      {home.items.length ? (
        <View style={styles.list}>
          {home.items.map((item) => (
            <ItemRow
              key={item.itemDesc}
              item={item}
              onRemove={() =>
                setQuoteHome({
                  items: home.items.filter(
                    (other) => other.itemDesc !== item.itemDesc
                  ),
                })
              }
            />
          ))}
          <View style={styles.totalRow}>
            <Text
              variant="bodySm"
              color="textMuted"
            >
              Contents total
            </Text>
            <Text style={styles.itemName}>{formatNaira(contentsTotal)}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.adder}>
        <SelectRow
          label="Item"
          value={draftName}
          placeholder={
            available.length ? 'Choose an item' : 'Nothing left to add'
          }
          onPress={() => {
            if (available.length) setPicking(true);
          }}
        />
        <CurrencyInput
          label="Its value"
          value={draftValue}
          onChange={setDraftValue}
          placeholder="850,000"
        />
        <Button
          title="Add item"
          variant="outline"
          disabled={!draftName || !isAmount(draftValue)}
          onPress={addDraft}
        />
      </View>

      <SignatureField />

      {picking ? (
        <OptionSheet
          title="Household item"
          options={available.map((name) => ({ key: name, label: name }))}
          selectedKey={draftName}
          onSelect={(option) => setDraftName(option.key)}
          onDismiss={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}

/**
 * POST Insurance/HomeQuote.
 *
 * The endpoint takes a `building` array and the flow insures one home, same
 * arrangement as VehicleQuote's `vehicles`. Contents are optional: the
 * portal's own form requires at least nothing, and a building-only policy is
 * a real product.
 */
export const homeForm: QuoteFormSpec = {
  steps: 2,
  isStepComplete: (quote, step) => {
    const { home } = quote;
    if (step === 1) {
      return (
        isAmount(home.buildingValue) &&
        home.location.trim().length > 0 &&
        home.city.trim().length > 0 &&
        home.state.trim().length > 0 &&
        home.description.trim().length > 0
      );
    }
    return hasSignature(quote);
  },
  Body,
};

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  list: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    marginBottom: 18,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.field,
  },
  itemName: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 19 },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  adder: { gap: 14 },
});
