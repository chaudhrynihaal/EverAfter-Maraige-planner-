// Delivers one notification row (supabase/notifications.sql) to every phone
// its recipient is signed in on, through Expo's push service. Called by the
// database (dispatch_push, via pg_net) — never by the app — so it's deployed
// with --no-verify-jwt and checks a shared secret instead.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PUSH_WEBHOOK_SECRET = Deno.env.get('PUSH_WEBHOOK_SECRET');

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
// Expo accepts up to 100 messages per request.
const EXPO_BATCH = 100;

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

interface ExpoTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!PUSH_WEBHOOK_SECRET || req.headers.get('x-push-secret') !== PUSH_WEBHOOK_SECRET) {
    return json({ error: 'Forbidden' }, 403);
  }

  let notificationId: string | undefined;
  try {
    notificationId = (await req.json())?.notification_id;
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }
  if (!notificationId) return json({ error: 'notification_id required' }, 400);

  const { data: notification, error } = await admin
    .from('notifications')
    .select('id, user_id, title, body, data, pushed_at')
    .eq('id', notificationId)
    .maybeSingle();
  if (error) return json({ error: error.message }, 500);
  // Gone (account deleted) or already delivered: nothing to do, and a
  // retried webhook must not buzz the phone twice.
  if (!notification || notification.pushed_at) return json({ sent: 0 });

  const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', notification.user_id);
  const recipients = (tokens ?? []).map((t: { token: string }) => t.token);

  const stale: string[] = [];
  for (let i = 0; i < recipients.length; i += EXPO_BATCH) {
    const batch = recipients.slice(i, i + EXPO_BATCH);
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(
        batch.map((to) => ({
          to,
          title: notification.title,
          body: notification.body,
          sound: 'default',
          data: { ...(notification.data ?? {}), notificationId: notification.id },
        }))
      ),
    });
    const tickets: ExpoTicket[] = (await response.json().catch(() => ({})))?.data ?? [];
    // A phone that uninstalled the app (or turned push off for good) is
    // reported per ticket; forget its token so it isn't retried forever.
    tickets.forEach((ticket, index) => {
      if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') stale.push(batch[index]);
    });
  }

  if (stale.length > 0) await admin.from('push_tokens').delete().in('token', stale);
  await admin.from('notifications').update({ pushed_at: new Date().toISOString() }).eq('id', notification.id);

  return json({ sent: recipients.length - stale.length });
});
