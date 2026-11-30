import { DatePickerSheet } from '@/components/ui/DatePickerSheet';
import { Input } from '@/components/ui/Input';
import { OptionSheet } from '@/components/ui/OptionSheet';
import { SelectRow } from '@/components/ui/SelectRow';
import { Text } from '@/components/ui/Text';
import { setQuoteTravel, useAppState } from '@/state/app';
import {
  loadTravelCountries,
  travelCountriesFor,
  useCatalogue,
} from '@/state/buy-service';
import { addDays, formatShortDate, fromIsoDate, today } from '@/state/dates';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  formStyles as s,
  hasSignature,
  SignatureField,
  StepIntro,
  type QuoteFormSpec,
} from './shared';

/** A trip can be booked a long way ahead, but not indefinitely. */
const MAX_YEARS_AHEAD = 2;

function Body() {
  const [picking, setPicking] = useState<
    'destination' | 'departure' | 'arrival' | null
  >(null);

  const productId = useAppState((state) => state.quote.productId);
  const travel = useAppState((state) => state.quote.travel);

  // Per product, so it cannot be fetched once for the whole category.
  const countries = useCatalogue(() => travelCountriesFor(productId));

  useEffect(() => {
    if (productId) void loadTravelCountries(productId);
  }, [productId]);

  // The backend rejects a departure of today and a return on the departure
  // day: "Please use a future Departure & Arrival date which must be greater
  // than departure date." So the earliest departure is tomorrow and the
  // earliest return is the day after departure. Anchoring the pickers rather
  // than validating afterwards means an invalid date is never offered, so
  // there is no error for the customer to read and correct.
  const earliestDeparture = addDays(today(), 1);
  const latest = new Date(
    earliestDeparture.getFullYear() + MAX_YEARS_AHEAD,
    earliestDeparture.getMonth(),
    earliestDeparture.getDate()
  );

  // fromIsoDate, not new Date(iso): the plain constructor reads yyyy-mm-dd as
  // UTC midnight, which lands on the previous day for anyone west of
  // Greenwich and would offer a return date before the departure.
  const departure = travel.departureDate
    ? fromIsoDate(travel.departureDate)
    : null;
  const earliestReturn = departure
    ? addDays(departure, 1)
    : addDays(earliestDeparture, 1);

  return (
    <View>
      <StepIntro
        title="Your trip"
        body="Cover runs from the day you leave to the day you get back."
      />

      <View style={s.fields}>
        <View>
          <SelectRow
            label="Destination"
            value={travel.destination}
            placeholder={
              countries.length ? 'Choose a country' : 'Loading countries…'
            }
            onPress={() => {
              if (countries.length) setPicking('destination');
            }}
          />
          <Text
            variant="caption"
            color="textFaint"
            style={s.helper}
          >
            Only the countries this plan covers are listed
          </Text>
        </View>

        <SelectRow
          label="Departure"
          value={formatShortDate(travel.departureDate)}
          placeholder="Select a date"
          onPress={() => setPicking('departure')}
        />

        <SelectRow
          label="Return"
          value={formatShortDate(travel.arrivalDate)}
          placeholder={
            travel.departureDate ? 'Select a date' : 'Pick a departure first'
          }
          onPress={() => {
            if (travel.departureDate) setPicking('arrival');
          }}
        />

        <Input
          label="Passport number"
          value={travel.passportNo}
          onChangeText={(passportNo) =>
            setQuoteTravel({ passportNo: passportNo.toUpperCase() })
          }
          placeholder="A01234567"
          autoCapitalize="characters"
        />
      </View>

      <SignatureField />

      {picking === 'destination' ? (
        <OptionSheet
          title="Destination"
          options={countries.map((country) => ({
            key: country.id,
            label: country.name,
          }))}
          selectedKey={travel.destinationCode}
          onSelect={(option) =>
            // TravelQuote takes the country *name*, so the label is what is
            // sent; the code is kept only to key the picker.
            setQuoteTravel({
              destinationCode: option.key,
              destination: option.label,
            })
          }
          onDismiss={() => setPicking(null)}
        />
      ) : null}

      {picking === 'departure' ? (
        <DatePickerSheet
          title="Departure date"
          value={travel.departureDate}
          fallback={earliestDeparture}
          minimumDate={earliestDeparture}
          maximumDate={latest}
          onConfirm={(iso) => {
            // A later departure can strand the return date on or behind it,
            // and the insurer needs the return to be strictly later.
            const stale =
              travel.arrivalDate !== null && travel.arrivalDate <= iso;
            setQuoteTravel({
              departureDate: iso,
              ...(stale ? { arrivalDate: null } : null),
            });
          }}
          onDismiss={() => setPicking(null)}
        />
      ) : null}

      {picking === 'arrival' ? (
        <DatePickerSheet
          title="Return date"
          value={travel.arrivalDate}
          fallback={earliestReturn}
          minimumDate={earliestReturn}
          maximumDate={latest}
          onConfirm={(iso) => setQuoteTravel({ arrivalDate: iso })}
          onDismiss={() => setPicking(null)}
        />
      ) : null}
    </View>
  );
}

/**
 * POST Insurance/TravelQuote.
 *
 * The passport number is required by the portal's own form and is what the
 * insurer issues the certificate against, so it is required here too even
 * though the DTO marks it nullable.
 */
export const travelForm: QuoteFormSpec = {
  steps: 1,
  isStepComplete: (quote) => {
    const { travel } = quote;
    return (
      travel.destination !== null &&
      travel.departureDate !== null &&
      travel.arrivalDate !== null &&
      // Strictly after, which is the insurer's rule. The pickers already
      // prevent this, but a date restored from a resumed quote has not been
      // through them.
      travel.arrivalDate > travel.departureDate &&
      travel.passportNo.trim().length > 0 &&
      hasSignature(quote)
    );
  },
  Body,
};
