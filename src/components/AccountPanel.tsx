import { useState } from 'react';
import { useAtlas } from '../store';
import { Field, TextInput, ConfirmButton } from './ui';
export function AccountPanel() {
  const cloud = useAtlas((s) => s.cloud),
    email = useAtlas((s) => s.email),
    canEdit = useAtlas((s) => s.canEdit),
    saveState = useAtlas((s) => s.saveState);
  const [address, setAddress] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    setMessage('');
    try {
      const { cloudClient } = await import('../data/cloud');
      const { error } = await cloudClient().auth.signInWithOtp({
        email: address.trim(),
        options: { emailRedirectTo: window.location.origin + '/settings' },
      });
      if (error) throw error;
      setMessage('Check your email. Open the sign-in link in this browser.');
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const signOut = async () => {
    try {
      if (saveState !== 'saved') throw new Error('Export a backup and resolve unsynced changes before signing out.');
      const { cloudClient } = await import('../data/cloud');
      const { error } = await cloudClient().auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  if (!cloud)
    return (
      <p className="rounded-xl bg-teal-50 p-4 text-sm text-teal-950">
        Local mode · Your records stay in this browser. Export full backups regularly. Connect Supabase using the README when you’re ready
        to share across devices.
      </p>
    );
  return (
    <div className="space-y-3 rounded-xl border border-line p-4">
      <p className="text-sm">
        {email
          ? `Signed in as ${email} · ${canEdit ? 'Editor' : 'Read only'}`
          : 'Shared atlas · Read only until you sign in with an allowed email.'}
      </p>
      {email ? (
        <ConfirmButton onConfirm={() => void signOut()} confirmText="Sign out">
          Sign out
        </ConfirmButton>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <Field label="Email address">
            <TextInput type="email" autoComplete="email" required value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Sending…' : 'Email sign-in link'}
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </div>
  );
}
