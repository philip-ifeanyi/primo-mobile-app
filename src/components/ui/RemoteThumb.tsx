import { colors, radius } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { Image as ExpoImage } from 'expo-image';
import { type ComponentProps, useState } from 'react';
import { StyleSheet, View } from 'react-native';

type IconName = ComponentProps<typeof Feather>['name'];

type RemoteThumbProps = {
  /** The catalogue's `imageUrl`, which is often null and sometimes dead. */
  uri: string | null;
  /** Shown when there is no image, or it fails to load. */
  icon?: IconName;
  size?: number;
};

/**
 * A product thumbnail that degrades to an icon.
 *
 * Every image the catalogue gives us is a link to someone else's site —
 * `g-takaful.net`, `dyfedinsurance.co.ke`, an Experian blog — and they are
 * not all alive: one product's artwork 404s and another's category image
 * answers a hotlink with 403. Without a fallback those leave a grey hole
 * in the middle of a card, so a failed load falls back to an icon.
 */
export function RemoteThumb({
  uri,
  icon = 'shield',
  size = 44,
}: RemoteThumbProps) {
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };

  if (!uri || failed) {
    return (
      <View style={[styles.thumb, styles.fallback, box]}>
        <Feather
          name={icon}
          size={Math.round(size * 0.45)}
          color={colors.textMuted}
        />
      </View>
    );
  }

  return (
    <ExpoImage
      source={uri}
      style={[styles.thumb, box]}
      contentFit="cover"
      transition={160}
      onError={() => setFailed(true)}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  thumb: {
    borderRadius: radius.input,
    backgroundColor: colors.field,
  },
  fallback: { alignItems: 'center', justifyContent: 'center' },
});
