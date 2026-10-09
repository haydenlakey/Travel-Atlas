/**
 * Who may edit. In local demo mode, whoever holds the browser. Phase 3 replaces this with
 * "signed in and on the editors allowlist" (enforced by Supabase row-level security too).
 */
export function useCanEdit(): boolean {
  return true;
}
