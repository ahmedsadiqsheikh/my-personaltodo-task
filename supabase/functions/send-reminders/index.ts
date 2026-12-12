// Supabase Edge Function: send-reminders
// Runs from cron every minute. Sends Web Push notifications for reminders whose
// time has arrived, even when the app and browser are closed.
//
// Required secrets (Dashboard -> Edge Functions -> Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
//
// Deploy: supabase functions deploy send-reminders
// Local type check needs Deno; it is not part of the Vite build.

import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:ahmed@example.com';
const CRON_SECRET = Deno.env.get('CRON_SECRET') ?? '';

const LATE_WINDOW_MS = 2 * 60 * 60 * 1000; // send reminders that are up to 2 hours late
const BATCH_SIZE = 50;

type Job = {
  id: string;
  device_key: string;
  tag: string;
  fires_at: string;
  title: string;
  body: string | null;
  payload: Record<string, unknown> | null;
};

type Device = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

Deno.serve(async (req: Request) => {
  if (CRON_SECRET && req.headers.get('x-cron-secret') !== CRON_SECRET) {
    return new Response('Unauthorized', { status: 401 });
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return new Response('Missing configuration secrets', { status: 500 });
  }

  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const now = new Date();
  const earliest = new Date(now.getTime() - LATE_WINDOW_MS);

  const { data: jobs, error } = await supabase
    .from('apm_scheduled_pushes')
    .select('id, device_key, tag, fires_at, title, body, payload')
    .is('sent_at', null)
    .lte('fires_at', now.toISOString())
    .gte('fires_at', earliest.toISOString())
    .order('fires_at', { ascending: true })
    .limit(BATCH_SIZE);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const dueJobs = (jobs ?? []) as Job[];
  if (dueJobs.length === 0) {
    return new Response(JSON.stringify({ sent: 0 }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const deviceKeys = [...new Set(dueJobs.map((job) => job.device_key))];
  const { data: devices, error: deviceError } = await supabase
    .from('apm_push_devices')
    .select('device_key, endpoint, p256dh, auth')
    .in('device_key', deviceKeys);

  if (deviceError) {
    return new Response(JSON.stringify({ error: deviceError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const deviceByKey = new Map<string, Device>();
  for (const device of devices ?? []) {
    deviceByKey.set(device.device_key as string, device as Device);
  }

  const sentIds: string[] = [];
  const skippedIds: string[] = [];
  const deadEndpoints: string[] = [];

  for (const job of dueJobs) {
    const device = deviceByKey.get(job.device_key);
    if (!device) {
      skippedIds.push(job.id);
      continue;
    }

    const payload = {
      title: job.title,
      body: job.body ?? "It's time for your scheduled task!",
      tag: job.tag,
      ...(job.payload ?? {}),
    };

    try {
      await webpush.sendNotification(
        {
          endpoint: device.endpoint,
          keys: { p256dh: device.p256dh, auth: device.auth },
        },
        JSON.stringify(payload),
        { TTL: 1800, urgency: 'high' }
      );
      sentIds.push(job.id);
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        deadEndpoints.push(device.endpoint);
        skippedIds.push(job.id);
      } else {
        console.error('Push failed', job.id, err);
      }
    }
  }

  if (sentIds.length > 0) {
    await supabase
      .from('apm_scheduled_pushes')
      .update({ sent_at: new Date().toISOString() })
      .in('id', sentIds);
  }

  // Reminders older than the send window can never be delivered now.
  await supabase
    .from('apm_scheduled_pushes')
    .delete()
    .is('sent_at', null)
    .lt('fires_at', earliest.toISOString());

  if (deadEndpoints.length > 0) {
    await supabase.from('apm_push_devices').delete().in('endpoint', deadEndpoints);
  }

  return new Response(
    JSON.stringify({ sent: sentIds.length, skipped: skippedIds.length, deadDevices: deadEndpoints.length }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
