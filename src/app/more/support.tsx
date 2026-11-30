import { FlowHeader } from '@/components/buy/FlowHeader';
import { Text } from '@/components/ui/Text';
import { useAppState } from '@/state/app';
import { colors, fonts, radius, sizes } from '@/theme';
import Feather from '@expo/vector-icons/Feather';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { type ComponentProps } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * How to reach a person.
 *
 * There is no support endpoint on the backend — no ticketing, no chat — so
 * this hands off to the channels that do exist rather than pretending to
 * open a case. If a helpdesk is added later this is the screen that should
 * post to it.
 */
const SUPPORT_EMAIL = 'support@primo.ng';
const SUPPORT_PHONE = '+2341234567890';
/** WhatsApp wants the number without a leading + or any punctuation. */
const SUPPORT_WHATSAPP = '2341234567890';

type Channel = {
  icon: ComponentProps<typeof Feather>['name'];
  title: string;
  detail: string;
  url: string;
};

export default function Support() {
  const router = useRouter();
  const user = useAppState((state) => state.user);

  const version = Constants.expoConfig?.version ?? '1.0.0';

  /**
   * The subject line carries the app version so support is not guessing
   * which build a problem came from. The account's email is in the body
   * rather than the address, so the user can see exactly what is being sent.
   */
  const emailUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    `Primo app support (v${version})`
  )}&body=${encodeURIComponent(
    `\n\n---\nAccount: ${user.email || 'not signed in'}\nApp version: ${version}`
  )}`;

  const channels: Channel[] = [
    {
      icon: 'message-circle',
      title: 'WhatsApp',
      detail: 'Usually the fastest reply',
      url: `https://wa.me/${SUPPORT_WHATSAPP}`,
    },
    {
      icon: 'mail',
      title: 'Email us',
      detail: SUPPORT_EMAIL,
      url: emailUrl,
    },
    {
      icon: 'phone',
      title: 'Call us',
      detail: '8am to 6pm, Monday to Friday',
      url: `tel:${SUPPORT_PHONE}`,
    },
  ];

  const open = (url: string) => {
    // A device with no mail client, or no dialler, rejects the scheme —
    // better to do nothing than to crash on a link.
    void Linking.openURL(url).catch(() => undefined);
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      <FlowHeader
        title="Support"
        onBack={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Text
          variant="bodySm"
          color="textMuted"
          style={styles.intro}
        >
          Something not working, or a claim you want to talk through? Pick
          whichever suits you.
        </Text>

        <View style={styles.group}>
          {channels.map((channel, index) => (
            <Pressable
              key={channel.title}
              onPress={() => open(channel.url)}
              accessibilityRole="link"
              accessibilityLabel={`${channel.title}. ${channel.detail}`}
              style={({ pressed }) => [
                styles.row,
                index > 0 && styles.rowDivider,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.icon}>
                <Feather
                  name={channel.icon}
                  size={18}
                  color={colors.ink}
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{channel.title}</Text>
                <Text
                  variant="caption"
                  color="textMuted"
                >
                  {channel.detail}
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={18}
                color={colors.textFaint}
              />
            </Pressable>
          ))}
        </View>

        <Text
          color="textFaint"
          style={styles.version}
        >
          Primo v{version}
        </Text>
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
  intro: { marginBottom: 18, lineHeight: 20 },
  group: {
    borderRadius: radius.cardLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { backgroundColor: colors.canvas },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.input,
    backgroundColor: colors.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21 },
  version: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 20,
  },
});
