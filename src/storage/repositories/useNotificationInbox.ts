import { useCallback, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppData } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { todayISO } from '../../utils/date';
import { supabaseConfigured } from '../../services/supabase';
import {
  fetchServerNotifications,
  markServerNotificationsRead,
  subscribeToNotifications,
} from '../../services/pushNotifications';
import { InboxItem, ServerNotification, fromServer, localReminders, mergeInbox, pruneReadIds, unreadCount } from '../notificationInbox';

const READ_REMINDERS_KEY = 'everafter.inbox.readReminders';

async function loadReadReminders(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(READ_REMINDERS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

// The bell on Home: the partner's changes and guest uploads from the
// server, plus this phone's own task/payment reminders, newest first.
export function useNotificationInbox() {
  const { data } = useAppData();
  const { userId } = useAuth();
  const [server, setServer] = useState<ServerNotification[]>([]);
  const [readReminders, setReadReminders] = useState<Set<string>>(new Set());

  const reminders = useMemo(() => localReminders(data, todayISO()), [data.tasks, data.vendors]);

  const refresh = useCallback(async () => {
    if (!supabaseConfigured || !userId) return;
    setServer(await fetchServerNotifications().catch(() => []));
  }, [userId]);

  useEffect(() => {
    loadReadReminders().then(setReadReminders);
  }, []);

  useEffect(() => {
    refresh();
    if (!supabaseConfigured || !userId) return;
    return subscribeToNotifications(userId, refresh);
  }, [userId, refresh]);

  const saveReadReminders = (next: Set<string>) => {
    const kept = new Set(pruneReadIds(next, reminders));
    setReadReminders(kept);
    AsyncStorage.setItem(READ_REMINDERS_KEY, JSON.stringify([...kept])).catch(() => {});
  };

  const items = useMemo(() => mergeInbox(fromServer(server), reminders, readReminders), [server, reminders, readReminders]);

  // Optimistic: the dot clears at once; the server catches up (and a failed
  // call just leaves it unread on the next refresh).
  const markRead = (item: InboxItem) => {
    if (item.read) return;
    if (item.source === 'reminder') {
      saveReadReminders(new Set([...readReminders, item.id]));
    } else {
      setServer((rows) => rows.map((r) => (r.id === item.id ? { ...r, read_at: new Date().toISOString() } : r)));
      markServerNotificationsRead([item.id]).catch(() => {});
    }
  };

  const markAllRead = () => {
    saveReadReminders(new Set([...readReminders, ...reminders.map((r) => r.id)]));
    if (server.some((r) => !r.read_at)) {
      const now = new Date().toISOString();
      setServer((rows) => rows.map((r) => (r.read_at ? r : { ...r, read_at: now })));
      markServerNotificationsRead().catch(() => {});
    }
  };

  return { items, unreadCount: unreadCount(items), markRead, markAllRead, refresh };
}
