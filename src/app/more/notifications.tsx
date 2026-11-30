import { messageFor } from '@/api/errors';
import {
  fetchNotificationSettings,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationSettings,
  type NotificationSettings,
  type UserNotification,
} from '@/api/notifications';
import { FlowHeader } from '@/components/buy/FlowHeader';
import { EmptyArt } from '@/components/ui/EmptyArt';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusRow } from '@/components/ui/StatusRow';
import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { formatShortDate } from '@/state/dates';
import { colors, fonts, radius, sizes } from '@/theme';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SEGMENTS = ['Inbox', 'Settings'] as const;
type Segment = (typeof SEGMENTS)[number];

export default function Notifications() {
  const router = useRouter();
  const [segment, setSegment] = useState<Segment>('Inbox');

  const [inbox, setInbox] = useState<UserNotification[] | null>(null);
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [error, setError] = useState<string | null>(null);

  /**
   * Every write happens after the awaits: this runs from an effect, where a
   * synchronous setState causes the cascading render the lint rules reject.
   */
  const load = useCallback(async () => {
    try {
      const [items, prefs] = await Promise.all([
        fetchNotifications(),
        fetchNotificationSettings(),
      ]);
      setError(null);
      setInbox(items);
      setSettings(prefs);
    } catch (caught) {
      setError(messageFor(caught));
      setInbox([]);
      setSettings({ receiveNotifications: true, notifications: [] });
    }
  }, []);

  // The rule below fires because `load` contains setState and is called from
  // an effect. It cannot see that every setState in there happens after an
  // await, so none of them runs synchronously during this effect and no
  // cascading render is possible. Same situation, and same treatment, as
  // components/auth/LockScreen.tsx.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const unread = (inbox ?? []).filter((item) => !item.isRead).length;

  const readAll = async () => {
    // Optimistic: the list is already on screen, and re-fetching just to
    // grey out some text would make the tap feel broken.
    setInbox((current) =>
      (current ?? []).map((item) => ({ ...item, isRead: true }))
    );
    try {
      await markAllNotificationsRead();
    } catch {
      void load();
    }
  };

  const readOne = async (id: string) => {
    setInbox((current) =>
      (current ?? []).map((item) =>
        item.id === id ? { ...item, isRead: true } : item
      )
    );
    try {
      await markNotificationRead(id);
    } catch {
      void load();
    }
  };

  /**
   * Writes the whole settings object back, because that is the shape the
   * endpoint takes — there is no per-type update.
   */
  const persist = async (next: NotificationSettings) => {
    const previous = settings;
    setSettings(next);
    try {
      await updateNotificationSettings(next);
    } catch (caught) {
      setError(messageFor(caught));
      setSettings(previous);
    }
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'bottom']}
    >
      <FlowHeader
        title="Notifications"
        onBack={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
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
                  {item === 'Inbox' && unread > 0 ? ` (${unread})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {error ? (
          <View style={styles.status}>
            <StatusRow
              tone="error"
              title={error}
            />
          </View>
        ) : null}

        {segment === 'Inbox' ? (
          inbox === null ? (
            <View style={styles.list}>
              <Skeleton
                width="100%"
                height={72}
              />
              <Skeleton
                width="100%"
                height={72}
              />
            </View>
          ) : inbox.length === 0 ? (
            <EmptyState
              art={<EmptyArt icon="bell" />}
              title="Nothing here yet"
              body="Updates about your policies, claims and verification will show up here."
            />
          ) : (
            <>
              {unread > 0 ? (
                <Pressable
                  onPress={() => void readAll()}
                  hitSlop={10}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.readAll,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    variant="label"
                    color="primary"
                  >
                    Mark all as read
                  </Text>
                </Pressable>
              ) : null}

              <View style={styles.list}>
                {inbox.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      if (!item.isRead) void readOne(item.id);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.card,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[styles.dot, item.isRead && styles.dotRead]}
                    />
                    <View style={styles.flex}>
                      <Text
                        style={[styles.title, item.isRead && styles.titleRead]}
                      >
                        {item.title}
                      </Text>
                      {item.body ? (
                        <Text
                          variant="caption"
                          color="textMuted"
                          style={styles.message}
                        >
                          {item.body}
                        </Text>
                      ) : null}
                      {item.createdAt ? (
                        <Text
                          variant="caption"
                          color="textFaint"
                          style={styles.when}
                        >
                          {formatShortDate(item.createdAt.slice(0, 10))}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>
            </>
          )
        ) : settings === null ? (
          <View style={styles.list}>
            <Skeleton
              width="100%"
              height={64}
            />
            <Skeleton
              width="100%"
              height={64}
            />
          </View>
        ) : (
          <View style={styles.group}>
            <SettingRow
              title="Receive notifications"
              description="Turn everything off in one go."
              value={settings.receiveNotifications}
              onChange={(next) =>
                void persist({ ...settings, receiveNotifications: next })
              }
            />

            {settings.notifications.map((item) => (
              <SettingRow
                key={item.name}
                title={item.displayName || item.name}
                description={item.description}
                value={item.isSubscribed}
                // The master switch above is the one that decides whether
                // anything is sent at all, so the per-type rows go inert
                // rather than pretending to still matter.
                disabled={!settings.receiveNotifications}
                onChange={(next) =>
                  void persist({
                    ...settings,
                    notifications: settings.notifications.map((other) =>
                      other.name === item.name
                        ? { ...other, isSubscribed: next }
                        : other
                    ),
                  })
                }
              />
            ))}

            {settings.notifications.length === 0 ? (
              <View style={styles.noTypes}>
                <Text
                  variant="caption"
                  color="textMuted"
                >
                  This account has no individual notification types to
                  configure.
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingRow({
  title,
  description,
  value,
  disabled,
  onChange,
}: {
  title: string;
  description: string | null;
  value: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <View style={[styles.settingRow, disabled && styles.settingDisabled]}>
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        {description ? (
          <Text
            variant="caption"
            color="textMuted"
            style={styles.message}
          >
            {description}
          </Text>
        ) : null}
      </View>
      <Toggle
        value={value}
        onChange={onChange}
        disabled={disabled}
        accessibilityLabel={title}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.canvas },
  body: {
    paddingTop: 16,
    paddingHorizontal: sizes.screenPaddingFlow,
    paddingBottom: 32,
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.input,
    backgroundColor: colors.field,
    marginBottom: 18,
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
  status: { marginBottom: 14 },
  readAll: { alignSelf: 'flex-end', marginBottom: 10 },
  pressed: { opacity: 0.7 },
  list: { gap: 10 },
  card: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 6,
  },
  dotRead: { backgroundColor: 'transparent' },
  title: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20 },
  titleRead: { fontFamily: fonts.bodyRegular },
  message: { marginTop: 3, lineHeight: 18 },
  when: { marginTop: 6 },
  group: {
    borderRadius: radius.cardLg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  settingDisabled: { opacity: 0.5 },
  noTypes: { padding: 16 },
});
