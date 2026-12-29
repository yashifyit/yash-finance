import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function Recovery() {
  const { user, loading } = useAuth();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  if (loading) return <p>Checking reset link…</p>;
  return <main className="max-w-md mx-auto p-6 space-y-4">
    <h1 className="text-xl font-bold">Reset password</h1>
    {user ? <form className="space-y-3" onSubmit={async event => {
      event.preventDefault();
      setBusy(true);
      const password = String(new FormData(event.currentTarget).get('password'));
      const { error } = await supabase.auth.updateUser({ password });
      setBusy(false);
      if (error) setMessage(error.message);
      else navigate('/', { replace: true });
    }}>
      <Input type="password" autoComplete="new-password" name="password" aria-label="New password" placeholder="New password" required minLength={8} />
      <Button disabled={busy}>Save password</Button>
    </form> : <p>This link has expired or is invalid. <Link className="underline" to="/auth">Request another link</Link></p>}
    <p role="status">{message}</p>
  </main>;
}
