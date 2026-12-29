import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { get, set, update } from 'idb-keyval';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { TransactionWithCategory } from './useTransactions';

type Entry = Omit<TransactionWithCategory, 'categories'> & {device_id:string};
type Snapshot = {month:string, rows:TransactionWithCategory[], saved:string};

export async function enqueue(entry: Entry) {
  await update<Entry[]>('queue:' + entry.user_id, rows => [...(rows || []), entry]);
  window.dispatchEvent(new Event('queue-change'));
}

export function useOfflineLedger(userId:string, month:string, data?:TransactionWithCategory[]) {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [pending, setPending] = useState<Entry[]>([]);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  useEffect(() => {
    if (!userId || month === 'history') return;
    const key = 'snapshot:' + userId + ':' + month;
    let active = true;
    if (data && !offline) {
      void set(key, {month, rows:data, saved:new Date().toLocaleString()}).catch(() => setSnapshot(undefined));
    } else if (offline) {
      get<Snapshot>(key).then(value => { if (active) setSnapshot(value); }).catch(() => setSnapshot(undefined));
    }
    return () => { active = false; };
  }, [userId, data, month, offline]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const read = () => get<Entry[]>('queue:' + userId).then(rows => {
      if (active) setPending(rows || []);
    }).catch(() => toast.error('Offline queue unavailable'));
    const change = () => { setOffline(!navigator.onLine); void read(); };
    change();
    window.addEventListener('queue-change', change);
    window.addEventListener('online', change);
    window.addEventListener('offline', change);
    return () => {
      active = false;
      window.removeEventListener('queue-change', change);
      window.removeEventListener('online', change);
      window.removeEventListener('offline', change);
    };
  }, [userId]);

  return { offline, pending: pending.filter(row => row.user_id === userId),
    snapshot: snapshot?.month === month ? snapshot : undefined };
}

export function useSyncQueue(userId?:string) {
  const cache = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    let syncing = false;
    let active = true;
    const key = 'queue:' + userId;
    async function sync() {
      if (syncing || !navigator.onLine) return;
      syncing = true;
      try {
        const rows = await get<Entry[]>(key);
        if (!rows?.length || !active) return;
        const {error} = await supabase.from('transactions').upsert(rows, {defaultToNull:false, onConflict:'id', ignoreDuplicates:true});
        if (error) throw error;
        const sent = new Set(rows.map(row => row.id));
        await update<Entry[]>(key, current => (current || []).filter(row => !sent.has(row.id)));
        window.dispatchEvent(new Event('queue-change'));
        await cache.invalidateQueries({queryKey:['transactions',userId]});
      } catch {
        toast.error('Sync failed. Pending entries are saved on this device.', {
          action: {label:'Retry', onClick: () => void sync()},
        });
      } finally {
        syncing = false;
      }
    }
    void sync();
    window.addEventListener('online', sync);
    return () => { active = false; window.removeEventListener('online', sync); };
  }, [userId, cache]);
}
