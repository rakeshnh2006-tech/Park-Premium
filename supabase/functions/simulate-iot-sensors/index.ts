// Supabase Edge Function: simulate-iot-sensors
// Explicitly simulated software-only occupancy updater.
// Authenticates the caller via JWT and verifies admin role before mutating slots.
// Deploy with: supabase functions deploy simulate-iot-sensors

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authHeader = req.headers.get('Authorization');

    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing Authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication session' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { location_id, slot_id, new_status, changes = 2 } = body as {
      location_id?: string;
      slot_id?: string;
      new_status?: string;
      changes?: number;
    };

    // Delegate to RLS/is_admin()-protected PostgreSQL RPCs
    if (slot_id && new_status) {
      const { data, error } = await supabase.rpc('simulate_slot_occupancy', {
        p_slot_id: slot_id,
        p_new_status: new_status,
        p_note: 'Edge Function simulated IoT reading',
      });
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({ simulated: true, slot: data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (location_id) {
      const { data, error } = await supabase.rpc('simulate_location_pulse', {
        p_location_id: location_id,
        p_changes: Math.max(1, Math.min(Number(changes) || 2, 12)),
      });
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      return new Response(
        JSON.stringify({ simulated: true, result: data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Provide either location_id or (slot_id and new_status).' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
