// This phone's push registration and the server side of the bell list
// (supabase/notifications.sql, supabase/functions/send-push).
//
// Push needs a development or store build: Expo Go can't receive remote
// pushes on Android, and getting a token fails there. Every failure here is
// quiet — the bell list works without push.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { coupleClient } from './auth';
import { supabaseConfigured } from './supabase';
import { ServerNotification } from '../storage/notificationInbox';

let registeredToken: string | null = null;

// Only after the person has allowed notifications (onboarding's "Allow
// Notifications") — this never asks by itself.
export async function registerPushToken(): Promise<string | null> {
  if (!supabaseConfigured) return null;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return null;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Wedding updates',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await coupleClient.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
    if (error) return null;
    registeredToken = token;
    return token;
  } catch {
    return null;
  }
}

// Before signing out, so the next account on this phone doesn't get the
// previous one's pushes. Needs the session, so it runs first.
export async function unregisterPushToken(): Promise<void> {
  if (!registeredToken) return;
  await coupleClient.rpc('unregister_push_token', { p_token: registeredToken }).then(
    () => undefined,
    () => undefined
  );
  registeredToken = null;
}

const INBOX_LIMIT = 50;

export async function fetchServerNotifications(): Promise<ServerNotification[]> {
  const { data, error } = await coupleClient
    .from('notifications')
    .select('id, kind, topic, count, title, body, data, updated_at, read_at')
    .order('updated_at', { ascending: false })
    .limit(INBOX_LIMIT);
  if (error) throw error;
  return (data ?? []) as ServerNotification[];
}

// No ids = mark everything read.
export async function markServerNotificationsRead(ids?: string[]): Promise<void> {
  const { error } = await coupleClient.rpc('mark_notifications_read', { p_ids: ids ?? null });
  if (error) throw error;
}

// Calls back whenever a row for this person lands or changes.
export function subscribeToNotifications(userId: string, onChange: () => void): () => void {
  const channel = coupleClient
    .channel(`notifications:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, onChange)
    .subscribe();
  return () => {
    coupleClient.removeChannel(channel);
  };
}
