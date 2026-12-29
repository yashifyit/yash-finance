import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { Category } from '@/hooks/useCategories';
import type { Transaction } from '@/hooks/useTransactions';
import { Button } from './ui/button';
import { money } from '@/lib/ledger';

export function CategoryReview({ rows, categories, currency }: {
  rows: Transaction[], categories: Category[], currency: string
}) {
  const items = rows.filter(row => !row.category_id && row.type === 'expense');
  const [selected, select] = useState<string[]>([]);
  const [category, choose] = useState('');
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const cache = useQueryClient();
  const ids = items.filter(row => selected.includes(row.id)).map(row => row.id);

  async function apply(keys: string[], undo = false) {
    setBusy(true);
    const query = supabase.from('transactions').update({category_id: undo ? null : category})
      .eq('user_id', user.id).in('id', keys);
    const {data, error} = await (undo ? query.eq('category_id', category) : query.is('category_id', null)).select('id');
    setBusy(false);
    if (error) return toast.error('Could not update categories');
    select([]);
    await cache.invalidateQueries({queryKey: ['transactions', user.id]});
    if (undo) toast.success('Restored ' + data.length + ' entries');
    else toast.success('Categorized ' + data.length + ' entries', {
      action: { label: 'Undo', onClick: () => void apply(data.map(row => row.id), true) },
    });
  }

  if (!items.length) return null;
  return <details className="p-4 bg-card rounded-2xl">
    <summary>Uncategorized · {money(items.reduce((sum,row) => sum + row.amount, 0), currency)}</summary>
    {items.map(row => <label key={row.id} className="block py-2">
      <input type="checkbox" checked={selected.includes(row.id)} onChange={event =>
        select(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} />
      {' '}{row.date} · {row.note} · {money(row.amount, currency)}
    </label>)}
    <select className="bg-card p-2" aria-label="Assign category" value={category} onChange={e => choose(e.target.value)}>
      <option value="">Choose category</option>
      {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <Button disabled={!category || !ids.length || busy} onClick={() => apply(ids)}>Apply to {ids.length}</Button>
  </details>;
}
