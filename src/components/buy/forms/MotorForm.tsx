import { ChipGroup } from '@/components/ui/ChipGroup';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { Input } from '@/components/ui/Input';
import { OptionSheet } from '@/components/ui/OptionSheet';
import { SelectRow } from '@/components/ui/SelectRow';
import { Text } from '@/components/ui/Text';
import { setQuote, setQuoteVehicle, useAppState } from '@/state/app';
import {
  BODY_TYPES,
  loadVehicleMakes,
  loadVehicleModels,
  modelsFor,
  modelsStatusFor,
  useCatalogue,
} from '@/state/buy-service';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  formStyles as s,
  hasSignature,
  isAmount,
  SignatureField,
  StepIntro,
  type QuoteFormSpec,
} from './shared';

/** Maps onto VehicleQuote's `isCommercial` boolean. */
const USE_TYPES = ['Private', 'Commercial'] as const;

function Body({ step }: { step: number }) {
  const [picking, setPicking] = useState<'make' | 'model' | null>(null);

  const vehicle = useAppState((state) => state.quote.vehicle);
  const value = useAppState((state) => state.quote.value);
  const bodyType = useAppState((state) => state.quote.bodyType);

  // Subscribing rather than reading once: the makes arrive from the network,
  // and the models arrive a second request later.
  const makes = useCatalogue((c) => c.makes);
  const makesStatus = useCatalogue((c) => c.makesStatus);
  const models = useCatalogue(() => modelsFor(vehicle.makeId));
  const modelsStatus = useCatalogue(() => modelsStatusFor(vehicle.makeId));

  useEffect(() => {
    void loadVehicleMakes();
  }, []);

  useEffect(() => {
    if (vehicle.makeId) void loadVehicleModels(vehicle.makeId);
  }, [vehicle.makeId]);

  if (step === 1) {
    return (
      <View>
        <StepIntro
          title="Your vehicle"
          body="We use this to price your premium."
        />

        <View style={s.fields}>
          <View>
            <SelectRow
              label="Make"
              value={vehicle.make}
              placeholder={
                makesStatus === 'loading'
                  ? 'Loading makes…'
                  : makesStatus === 'error'
                    ? 'Makes unavailable'
                    : 'Choose a make'
              }
              onPress={() => {
                if (makes.length) setPicking('make');
              }}
            />
            {/*
              The insurer's list is the only acceptable source here: a quote
              is priced against its own make and model ids, so there is
              nothing sensible to offer when the lookup fails. Saying so,
              with a way to retry, beats an empty sheet.
            */}
            {makesStatus === 'error' ? (
              <Pressable
                onPress={() => void loadVehicleMakes(true)}
                hitSlop={8}
                accessibilityRole="button"
                style={s.helper}
              >
                <Text
                  variant="caption"
                  color="primary"
                >
                  We couldn&apos;t reach the insurer&apos;s vehicle list. Tap
                  to try again.
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View>
            <SelectRow
              label="Model"
              value={vehicle.model}
              placeholder={
                !vehicle.makeId
                  ? 'Pick a make first'
                  : modelsStatus === 'loading'
                    ? 'Loading models…'
                    : modelsStatus === 'error'
                      ? 'Models unavailable'
                      : models.length === 0
                        ? 'No models for this make'
                        : 'Choose a model'
              }
              onPress={() => {
                if (vehicle.makeId && models.length) setPicking('model');
              }}
            />
            {modelsStatus === 'error' && vehicle.makeId ? (
              <Pressable
                onPress={() => void loadVehicleModels(vehicle.makeId!)}
                hitSlop={8}
                accessibilityRole="button"
                style={s.helper}
              >
                <Text
                  variant="caption"
                  color="primary"
                >
                  We couldn&apos;t load models for {vehicle.make}. Tap to try
                  again.
                </Text>
              </Pressable>
            ) : (
              <Text
                variant="caption"
                color="textFaint"
                style={s.helper}
              >
                Models load after you pick a make
              </Text>
            )}
          </View>

          <View style={s.pair}>
            <Input
              label="Year"
              containerStyle={s.flex}
              value={vehicle.year}
              onChangeText={(year) =>
                setQuoteVehicle({ year: year.replace(/\D/g, '').slice(0, 4) })
              }
              placeholder="2019"
              keyboardType="number-pad"
              maxLength={4}
            />
            <Input
              label="Colour"
              containerStyle={s.flex}
              value={vehicle.colour}
              onChangeText={(colour) => setQuoteVehicle({ colour })}
              placeholder="Silver"
            />
          </View>

          <Input
            label="Plate number"
            value={vehicle.registrationNo}
            onChangeText={(registrationNo) =>
              setQuoteVehicle({ registrationNo: registrationNo.toUpperCase() })
            }
            placeholder="ABC-123-XY"
            autoCapitalize="characters"
          />

          <Input
            label="Chassis number"
            value={vehicle.chassisNo}
            onChangeText={(chassisNo) =>
              setQuoteVehicle({ chassisNo: chassisNo.toUpperCase() })
            }
            placeholder="On your vehicle licence"
            autoCapitalize="characters"
          />

          <Input
            label="Engine number"
            value={vehicle.engineNo}
            onChangeText={(engineNo) =>
              setQuoteVehicle({ engineNo: engineNo.toUpperCase() })
            }
            placeholder="On your vehicle licence"
            autoCapitalize="characters"
          />
        </View>

        {picking === 'make' ? (
          <OptionSheet
            title="Vehicle make"
            options={makes.map((make) => ({ key: make.id, label: make.name }))}
            selectedKey={vehicle.makeId}
            onSelect={(option) =>
              // A new make invalidates the model chosen under the old one.
              // Both the id (for the API) and the label (for the UI) are kept.
              setQuoteVehicle({
                makeId: option.key,
                make: option.label,
                modelId: null,
                model: null,
              })
            }
            onDismiss={() => setPicking(null)}
          />
        ) : null}

        {picking === 'model' ? (
          <OptionSheet
            title="Vehicle model"
            options={models.map((model) => ({
              key: model.id,
              label: model.name,
            }))}
            selectedKey={vehicle.modelId}
            onSelect={(option) =>
              setQuoteVehicle({ modelId: option.key, model: option.label })
            }
            onDismiss={() => setPicking(null)}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View>
      <StepIntro
        title="Value & use"
        body="Insure for what it would cost to replace today."
      />

      <CurrencyInput
        label="Vehicle value"
        value={value}
        onChange={(next) => setQuote({ value: next })}
        placeholder="4,200,000"
      />

      <View style={s.section}>
        <ChipGroup
          label="Body type"
          options={BODY_TYPES}
          value={bodyType}
          onChange={(next) => setQuote({ bodyType: next })}
        />
      </View>

      <View style={s.section}>
        <ChipGroup
          label="How is it used?"
          options={USE_TYPES}
          value={vehicle.isCommercial ? 'Commercial' : 'Private'}
          onChange={(use) =>
            setQuoteVehicle({ isCommercial: use === 'Commercial' })
          }
        />
      </View>

      <SignatureField />
    </View>
  );
}

/**
 * POST Insurance/VehicleQuote.
 *
 * Registration, chassis and engine numbers are all required by the endpoint,
 * so step 1 cannot be left without them.
 */
export const motorForm: QuoteFormSpec = {
  steps: 2,
  isStepComplete: (quote, step) => {
    const { vehicle } = quote;
    if (step === 1) {
      return (
        vehicle.makeId !== null &&
        vehicle.modelId !== null &&
        vehicle.year.length === 4 &&
        vehicle.colour.trim().length > 0 &&
        vehicle.registrationNo.trim().length > 0 &&
        vehicle.chassisNo.trim().length > 0 &&
        vehicle.engineNo.trim().length > 0
      );
    }
    return (
      isAmount(quote.value) && quote.bodyType !== null && hasSignature(quote)
    );
  },
  Body,
};
