import { useQueryClient } from '@tanstack/react-query';
import { useAccounts } from '@/hooks/useAccounts';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';
import { money } from '@/lib/ledger';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { ErrorState } from './ErrorState';

export function Accounts() {
  const { data: accounts = [], isError, refetch } = useAccounts();
  const { settings } = useSettings();
  const { user } = useAuth();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (isError) return <ErrorState onRetry={refetch} message="Could not load accounts" />;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key));
    setBusy(true);
    const result = fields.has('source')
      ? await supabase.from('transfers').insert({
          source: value('source'), destination: value('destination'), amount: Number(value('amount')),
        }).select('id').single()
      : await supabase.from('accounts').insert({
          name: value('name').trim(), opening: Number(value('opening')), kind: value('kind'),
        }).select('id').single();
    setBusy(false);
    if (result.error) return toast.error('Check your account details and try again');
    form.reset();
    await refetch();
    if (fields.has('source')) toast.success('Transferred', {
      action: {label: 'Undo', onClick: async () => {
        const {error} = await supabase.from('transfers').delete().eq('id', result.data.id);
        if (error) toast.error('Could not reverse transfer');
        await refetch();
      }},
    });
  }

  return <details className="rounded-2xl p-4 bg-card shadow-premium">
    <summary>{accounts.length ? 'Total across accounts ' + money(accounts.reduce((sum, a) => sum + a.balance, 0), settings?.currency) : 'Set up accounts'}</summary>
    <p className="text-sm my-3">Only assigned entries count toward these balances.</p>
    {accounts.map(account => <p key={account.id}>{account.name} · {money(account.balance, settings?.currency)}</p>)}
    <form onSubmit={save} className="space-y-2 my-4">
      <Input name="name" placeholder="Account name" aria-label="Account name" required maxLength={80}/>
      <select className="bg-card" name="kind" aria-label="Account type"><option>Cash</option><option>Bank</option><option>Wallet</option></select>
      <Input name="opening" type="number" step="0.01" placeholder="Opening balance" aria-label="Opening balance"/>
      <Button disabled={busy}>Add account</Button>
    </form>
    {accounts.length > 0 && <form onSubmit={async e => {
      e.preventDefault();
      const id = String(new FormData(e.currentTarget).get('account'));
      setBusy(true);
      const {error} = await supabase.from('transactions').update({account_id:id}).eq('user_id', user.id).is('account_id', null);
      setBusy(false);
      if (error) toast.error('Could not assign entries');
      else await cache.invalidateQueries({queryKey:['transactions', user.id]});
    }}>
      <select name="account" aria-label="Opening account" className="bg-card" required>
        <option value="">Choose account</option>
        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <Button variant="outline" disabled={busy}>Assign all unassigned entries</Button>
    </form>}
    {accounts.length > 1 && <form onSubmit={save} className="space-y-3 mt-4">
      {['source','destination'].map(key => <label key={key} className="block">{key} <select name={key} required className="bg-card">
        <option value="">Choose account</option>
        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select></label>)}
      <Input type="number" step="0.01" min="0.01" name="amount" required aria-label="Transfer amount" placeholder="Transfer amount"/>
      <Button disabled={busy}>Transfer</Button>
    </form>}
  </details>;
}
