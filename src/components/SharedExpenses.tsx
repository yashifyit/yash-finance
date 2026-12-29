import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';
import { allRows, money } from '@/lib/ledger';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { ErrorState } from './ErrorState';

export function SharedExpenses() {
  const {user} = useAuth();
  const {settings} = useSettings();
  const [busy,setBusy] = useState(false);
  const {data,isError,refetch} = useQuery({
    queryKey:['groups',user.id],
    queryFn:async () => {
      const [groups,members,entries] = await Promise.all([
        allRows((a,b) => supabase.from('expense_groups').select('*',{count:'exact'}).order('id').range(a,b)),
        allRows((a,b) => supabase.from('group_members').select('*',{count:'exact'}).order('group_id').order('member').range(a,b)),
        allRows((a,b) => supabase.from('group_entries').select('*',{count:'exact'}).order('id').range(a,b)),
      ]);
      return {groups,members,entries};
    },
  });
  if (isError) return <ErrorState onRetry={refetch}/>;
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    const {error} = await supabase.rpc('manage_group',{
      action:form.name, g:form.dataset.group || null, unit:settings?.currency || 'INR',
      label:String(fields.get('label') || 'Settlement'), destination:String(fields.get('member') || '') || null,
      cents:Math.round(Number(fields.get('amount'))*100),
    });
    if (error) toast.error('Check group details and retry');
    else { form.reset(); await refetch(); }
    setBusy(false);
  }
  return <details className="p-4 rounded-2xl bg-card shadow-premium">
    <summary>Shared expenses</summary>
    <p className="text-sm my-3">Share your member ID with the organizer to join. All members can see the group history. Positive balances are owed to you.</p>
    <code className="break-all">{user.id}</code>
    <form name="create" onSubmit={submit} className="my-3">
      <Input name="label" required aria-label="New group" placeholder="Trip or household name"/>
      <Button disabled={busy}>Create group</Button>
    </form>
    <Button variant="outline" onClick={() => refetch()}>Refresh groups</Button>
    {data?.groups.map(group => {
      const people = data.members.filter(person => person.group_id === group.id);
      const entries = data.entries.filter(entry => entry.group_id === group.id);
      return <details key={group.id} className="my-4 space-y-3">
        <summary>{group.name} · {group.currency}</summary>
        {people.map(person => <p key={person.member}>
          {person.nickname} {person.member === user.id && '(you)'} · {money(entries.reduce((total,row) => total + (row.shares[person.member] || 0),0)/100,group.currency)}
        </p>)}
        {group.owner === user.id && <form name="invite" data-group={group.id} onSubmit={submit}>
          <Input name="member" required placeholder="Member ID" aria-label="Member ID"/>
          <Input name="label" required placeholder="Nickname" aria-label="Nickname"/>
          <Button disabled={busy}>Add member</Button>
        </form>}
        {people.length > 1 && ['pay','settle'].map(action => <form key={action} name={action} data-group={group.id} onSubmit={submit}>
          {action === 'pay' ? <Input name="label" required aria-label="Shared purchase" placeholder="What did you pay for?" /> :
            <select className="bg-card" required name="member" aria-label="Repaid member">
              {people.filter(p => p.member !== user.id).map(p => <option key={p.member} value={p.member}>{p.nickname}</option>)}
            </select>}
          <Input type="number" required min="0.01" step="0.01" name="amount" aria-label="Amount paid" placeholder={group.currency}/>
          <Button disabled={busy}>{action === 'pay' ? 'Split equally' : 'Record repayment'}</Button>
        </form>)}
        {entries.map(entry => <p key={entry.id}>{entry.description} · {new Date(entry.created_at).toLocaleDateString()}</p>)}
      </details>;
    })}
  </details>;
}
