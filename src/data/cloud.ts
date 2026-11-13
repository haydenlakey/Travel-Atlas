import { createClient, type SupabaseClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;
export const cloudConfigured = !!(url && key);
export const cloudConfigError = !!url !== !!key;
let client: SupabaseClient | undefined;
export function cloudClient() {
  if (!cloudConfigured) throw new Error('Both Supabase URL and publishable key are required.');
  if (key!.startsWith('sb_secret_')) throw new Error('Use a publishable key, never a secret key in Vite.');
  if (key!.startsWith('eyJ')) {
    try {
      if (JSON.parse(atob(key!.split('.')[1])).role === 'service_role') throw new Error('SERVICE_ROLE');
    } catch (e) {
      if ((e as Error).message === 'SERVICE_ROLE') throw new Error('Use the anon key, never a service-role key in Vite.');
    }
  }
  return (client ??= createClient(url!, key!, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } }));
}
export const cloudCachePrefix = () => `our-atlas:cloud:${url}:`;
