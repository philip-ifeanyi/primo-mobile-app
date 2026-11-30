import { request } from './client';
import { IS_API_CONFIGURED } from './config';

/**
 * The notification inbox and the per-type subscription settings.
 *
 * ABP keeps these apart: `GetUserNotifications` is the inbox, and
 * `GetNotificationSettings` is what the user has opted into. The settings
 * are a list of named notification types rather than a fixed set, so the
 * screen renders whatever the server offers instead of hardcoding rows.
 */

export type UserNotification = {
  id: string;
  title: string;
  body: string | null;
  /** ISO date-time. */
  createdAt: string | null;
  isRead: boolean;
  severity: 'Info' | 'Success' | 'Warn' | 'Error' | 'Fatal';
};

const SEVERITIES = ['Info', 'Success', 'Warn', 'Error', 'Fatal'] as const;

/**
 * ABP puts the payload in an untyped `data.properties` bag, so the message
 * has to be dug out of it. The keys vary by notification type, which is why
 * several are tried before falling back to the type's own name.
 */
function readMessage(data: unknown): { title: string | null; body: string | null } {
  if (!data || typeof data !== 'object') return { title: null, body: null };
  const properties = (data as { properties?: Record<string, unknown> })
    .properties;
  if (!properties) return { title: null, body: null };

  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = properties[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return null;
  };

  return {
    title: pick('Title', 'title', 'Subject', 'subject'),
    body: pick('Message', 'message', 'Body', 'body', 'Text', 'text'),
  };
}

/** Turns "App.NewPolicyIssued" into "New policy issued". */
function humanise(name: string): string {
  const last = name.split('.').pop() ?? name;
  const spaced = last.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

type UserNotificationDto = {
  id: string;
  state: number | string;
  notification?: {
    notificationName?: string;
    data?: unknown;
    severity?: number | string;
    creationTime?: string;
  } | null;
};

/** GET services/app/Notification/GetUserNotifications */
export async function fetchNotifications(): Promise<UserNotification[]> {
  if (!IS_API_CONFIGURED) return [];

  const result = await request<{
    unreadCount: number;
    totalCount: number;
    items: UserNotificationDto[];
  }>('/services/app/Notification/GetUserNotifications?MaxResultCount=50');

  return (result?.items ?? []).map((item) => {
    const message = readMessage(item.notification?.data);
    const name = item.notification?.notificationName ?? '';
    const severity = item.notification?.severity;

    return {
      id: item.id,
      title: message.title ?? (name ? humanise(name) : 'Notification'),
      body: message.body,
      createdAt: item.notification?.creationTime ?? null,
      // UserNotificationState: 0 Unread, 1 Read.
      isRead: item.state === 1 || item.state === 'Read',
      severity:
        typeof severity === 'number'
          ? (SEVERITIES[severity] ?? 'Info')
          : SEVERITIES.includes(severity as (typeof SEVERITIES)[number])
            ? (severity as UserNotification['severity'])
            : 'Info',
    };
  });
}

export type NotificationSetting = {
  name: string;
  displayName: string;
  description: string | null;
  isSubscribed: boolean;
};

export type NotificationSettings = {
  receiveNotifications: boolean;
  notifications: NotificationSetting[];
};

/** GET services/app/Notification/GetNotificationSettings */
export async function fetchNotificationSettings(): Promise<NotificationSettings> {
  if (!IS_API_CONFIGURED) {
    return { receiveNotifications: true, notifications: [] };
  }

  const result = await request<NotificationSettings>(
    '/services/app/Notification/GetNotificationSettings'
  );

  return {
    receiveNotifications: result?.receiveNotifications ?? true,
    notifications: (result?.notifications ?? []).filter((item) => item.name),
  };
}

/** PUT services/app/Notification/UpdateNotificationSettings */
export async function updateNotificationSettings(
  settings: NotificationSettings
): Promise<void> {
  if (!IS_API_CONFIGURED) return;

  await request<void>('/services/app/Notification/UpdateNotificationSettings', {
    method: 'PUT',
    body: {
      receiveNotifications: settings.receiveNotifications,
      notifications: settings.notifications.map((item) => ({
        name: item.name,
        isSubscribed: item.isSubscribed,
      })),
    },
  });
}

/** POST services/app/Notification/SetAllNotificationsAsRead */
export async function markAllNotificationsRead(): Promise<void> {
  if (!IS_API_CONFIGURED) return;
  await request<void>(
    '/services/app/Notification/SetAllNotificationsAsRead',
    { method: 'POST' }
  );
}

/** POST services/app/Notification/SetNotificationAsRead */
export async function markNotificationRead(id: string): Promise<void> {
  if (!IS_API_CONFIGURED) return;
  await request<void>('/services/app/Notification/SetNotificationAsRead', {
    method: 'POST',
    body: { id },
  });
}
