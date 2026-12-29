import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function LockPreference() {
  const { user } = useAuth();
  const key = 'lock:' + user.id;
  const [enabled,setEnabled] = useState(localStorage.getItem(key) === 'yes');
  if (!user.identities?.some(identity => identity.provider === 'email')) return null;
  return <label className="block bg-card p-4 rounded-2xl">
    <input type="checkbox" checked={enabled} onChange={event => {
      const next = event.target.checked;
      localStorage.setItem(key,next ? 'yes' : 'no');
      setEnabled(next);
    }}/> Require account password on reopen or after switching apps on this device
  </label>;
}

export function DeviceLock({children}:{children:ReactNode}) {
  const {user,signOut} = useAuth();
  const key = 'lock:' + user?.id;
  const [locked,setLocked] = useState(() => localStorage.getItem(key) === 'yes');
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    const hide = () => {
      if (document.hidden && localStorage.getItem(key) === 'yes') setLocked(true);
    };
    document.addEventListener('visibilitychange',hide);
    return () => document.removeEventListener('visibilitychange',hide);
  },[key]);
  if (!user || !locked || location.pathname === '/reset') return <>{children}</>;
  return <form className="max-w-sm mx-auto p-5 space-y-4" onSubmit={async event => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));
    setBusy(true);
    const {data,error} = await supabase.auth.signInWithPassword({email:user.email,password});
    setBusy(false);
    if (!error && data.user?.id === user.id) setLocked(false);
    else setMessage('Could not unlock. Check your password and connection.');
  }}>
    <h1 className="text-xl font-bold">BALANCIO is locked</h1>
    <Input aria-label="Account password" name="password" required type="password" autoComplete="current-password"/>
    <Button disabled={busy}>Unlock</Button>
    <Button type="button" variant="outline" onClick={() => signOut().catch(err => setMessage(err.message))}>Sign out for recovery</Button>
    <p role="status">{message}</p>
  </form>;
}
