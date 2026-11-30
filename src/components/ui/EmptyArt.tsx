import { colors, radius } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import { type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

type IconName = ComponentProps<typeof Feather>['name'];

const TONES = {
  neutral: { background: colors.field, icon: colors.textMuted },
  accent: { background: colors.accent, icon: colors.accentInk },
  danger: { background: colors.field, icon: colors.danger },
} as const;

type EmptyArtProps = {
  icon: IconName;
  tone?: keyof typeof TONES;
};

/**
 * The illustration above an empty state.
 *
 * An icon in a tinted circle rather than a picture: an empty list is a
 * moment to explain something, and a photograph competes with the sentence
 * that does the explaining. It also costs nothing to load, which matters
 * when the reason the list is empty is that the network just failed.
 */
export function EmptyArt({ icon, tone = 'neutral' }: EmptyArtProps) {
  const palette = TONES[tone];

  return (
    <View style={[styles.circle, { backgroundColor: palette.background }]}>
      <Feather
        name={icon}
        size={26}
        color={palette.icon}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
});
