import { delMany, keys, get } from 'idb-keyval';
import { useQueryClient } from '@tanstack/react-query';
import type { Json } from '@/integrations/supabase/types';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { allRows } from '@/lib/ledger';
import { toast } from 'sonner';
import { Button } from './ui/button';

export function DataExport() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const cache = useQueryClient();
  const [archive, setArchive] = useState<Json>();
  const [counts, setCounts] = useState<Record<string,{existing:number,missing:number}>>();
  async function restore(file?: File) {
    setBusy(true);
    setCounts(undefined);
    try {
      const backup = file ? JSON.parse(await file.text()) : archive;
      const { data, error } = await supabase.rpc('restore_records', {archive:backup,preview:!!file});
      if (error) throw error;
      if (file) {
        setArchive(backup);
        setCounts(data);
      } else {
        setArchive(undefined);
        await cache.invalidateQueries();
        toast.success('Restored missing records');
      }
    } catch {
      toast.error('Check the file, account and linked records. No changes saved.');
    } finally {
      setBusy(false);
    }
  }
  const [confirmation,setConfirmation] = useState('');
  async function deleteAccount() {
    if (confirmation !== 'DELETE') return;
    setBusy(true);
    try {
      const pending = await get<unknown[]>('queue:' + user.id);
      if (pending?.length) return toast.error('Sync pending entries first.');
      const {error} = await supabase.functions.invoke('delete-account', {
        body:{confirm:confirmation,account:user.id},
      });
      if (error) {
        toast.error(error.context?.status === 403 ? 'Sign out and sign back in before deleting your account.' :
          'Could not finish deletion. Check your account before retrying.');
        return;
      }
      cache.clear();
      const local = await keys();
      await delMany(local.filter(key => String(key).startsWith('snapshot:' + user.id + ':')));
      await supabase.auth.signOut({scope:'local'});
      window.location.replace('/auth');
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    setBusy(true);
    try {
      const tables = ['settings','categories','transactions','recurring_transactions','savings_goals','goal_history','accounts','transfers','chat_messages'] as const;
      const data: Record<string, unknown[]> = {};
      for (const table of tables) {
        data[table] = await allRows<unknown>((start, end) => supabase.from(table)
          .select('*', {count:'exact'}).eq('user_id', user.id).order('id').range(start,end));
      }
      const json = JSON.stringify({ version:1, exported:new Date(), data }, null, 2);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([json],{type:'application/json'}));
      link.download = 'balancio-records.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href),1000);
    } catch {
      toast.error('Could not export every table. Retry when connected.');
    } finally {
      setBusy(false);
    }
  }
  return <section className="p-4 rounded-2xl shadow-premium bg-card">
    <Button variant="outline" disabled={busy} onClick={download}>{busy ? 'Preparing…' : 'Download records as JSON'}</Button>
    <p className="mt-2 text-sm">Includes synced financial records, preferences and chat history. Receipt images are separate.</p>
    <details className="mt-4">
      <summary>Restore missing records</summary>
      <p className="text-sm">Choose a BALANCIO backup from this account. Existing entries and preferences take priority. Restored goals start with their saved balance. Shared groups and receipt images are separate.</p>
      <input className="max-w-full" type="file" accept=".json" aria-label="Backup JSON" disabled={busy}
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) void restore(file);
          event.target.value = '';
        }} />
      {counts && <>
        {Object.entries(counts).map(([name,count]) => <p key={name}>{name} · {count.missing} to restore · {count.existing} to skip</p>)}
        <Button disabled={busy} onClick={() => restore()}>Restore missing rows</Button>
        <Button variant="outline" onClick={() => {setCounts(undefined); setArchive(undefined);}}>Cancel</Button>
      </>}
    </details>
    {!user.is_anonymous && <details className="mt-4">
      <summary>Delete account</summary>
      <p className="text-sm">Sign in within five minutes of deletion. This permanently removes your account, receipts, financial records, and groups you own for all members. Export your records first if you need a copy.</p>
      <label>Type DELETE to confirm
        <input className="block border bg-background p-2" value={confirmation} onChange={e => setConfirmation(e.target.value)} />
      </label>
      <Button variant="destructive" disabled={busy || confirmation !== 'DELETE'} onClick={deleteAccount}>Permanently delete account</Button>
    </details>}
  </section>;
}
