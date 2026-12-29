import { money } from '@/lib/ledger';
import { useSettings } from '@/hooks/useSettings';
import { recordFailure } from '@/lib/diagnostics';
import Papa from 'papaparse';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { useAuth } from '@/hooks/useAuth';
import { fields, Mapping, parseRow, signature } from '@/lib/statement';
import { supabase } from '@/integrations/supabase/client';
import { Button } from './ui/button';
import { ErrorState } from './ErrorState';
import { toast } from 'sonner';

export function StatementImport() {
  const {settings} = useSettings();
  const [rows, setRows] = useState<Record<string,string>[]>([]);
  const [mapping, setMapping] = useState<Mapping>({});
  const [batch, setBatch] = useState('');
  const [overrides, setOverrides] = useState<Record<number,boolean>>({});
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const cache = useQueryClient();
  const { categories } = useCategories();
  const { transactions, isLoading, isError, refetch } = useTransactions(undefined, !!rows.length);
  const existing = new Set(transactions.map(signature));
  const merchantCategories = new Map<string,string>();
  for (const entry of transactions) {
    const key = entry.merchant?.trim().toLowerCase();
    if (key && entry.category_id && !merchantCategories.has(key)) merchantCategories.set(key,entry.category_id);
  }
  const columns = Object.keys(rows[0] || {});
  const preview = rows.map((raw, index) => {
    try {
      const { category, ...entry } = parseRow(raw, mapping);
      const key = signature(entry);
      const duplicate = existing.has(key);
      existing.add(key);
      const category_id = categories.find(c => c.name === category)?.id ||
        merchantCategories.get(entry.merchant?.toLowerCase()) || null;
      const suggested = categories.find(c => c.id === category_id)?.name;
      return { entry: { ...entry, category_id, user_id:user.id, device_id:user.id,
        import_key: batch + '-' + index }, duplicate, checked: overrides[index] ?? !duplicate,
        label: [entry.date, entry.type, money(entry.amount, settings?.currency), entry.note, suggested || 'Uncategorized'].join(' · ') };
    } catch (err) {
      return { entry:null, checked:false, duplicate:false, label: (err as Error).message };
    }
  });
  const selected = preview.filter(row => row.checked).map(row => row.entry);

  async function load(file: File) {
    setRows([]);
    setOverrides({});
    if (!file) return;
    const data = await file.text();
    const result = Papa.parse<Record<string,string>>(data, {header:true,skipEmptyLines:'greedy'});
    if (result.errors.length || !result.data.length) return toast.error('Check your CSV headings and column counts');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
    setBatch(Array.from(new Uint8Array(digest)).join('-'));
    const names = result.meta.fields;
    setMapping(Object.fromEntries(fields.map(field => [field, names.find(name => name.toLowerCase() === field.toLowerCase()) || ''])));
    setRows(result.data);
  }

  async function save() {
    setBusy(true);
    const {error, count} = await supabase.from('transactions').upsert(selected, {
      onConflict:'user_id,import_key', ignoreDuplicates:true, count:'exact',
    });
    setBusy(false);
    if (error) {
      recordFailure('import');
      return toast.error('Import failed. Review the rows and retry.');
    }
    toast.success('Imported ' + count + ' entries');
    setRows([]);
    await cache.invalidateQueries({queryKey:['transactions', user.id]});
  }

  return <details className="rounded-2xl p-4 bg-card shadow-premium">
    <summary>Import statement CSV</summary>
    <p className="my-3 text-sm">Use YYYY-MM-DD dates. Map debit and credit, or amount and type. Possible duplicates start unchecked. Merchant suggestions use your most recent categorized purchase.</p>
    <input className="max-w-full" aria-label="Statement CSV" type="file" accept=".csv" disabled={busy}
      onChange={e => { void load(e.target.files[0]); e.target.value = ''; }} />
    {rows.length > 0 && <fieldset disabled={busy}>
      {fields.map(field => <label key={field} className="flex justify-between py-2">{field}
        <select className="bg-card" value={mapping[field]} onChange={event => {
          setMapping({...mapping,[field]:event.target.value}); setOverrides({});
        }}>
          <option value="">Skip</option>
          {columns.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>)}
      {isError ? <ErrorState onRetry={refetch} /> : <div className="max-h-72 overflow-auto">
        {preview.map((row,index) => <label className="block text-sm py-2" key={index}>
          <input type="checkbox" checked={row.checked} disabled={!row.entry}
            onChange={e => setOverrides({...overrides,[index]:e.target.checked})} />
          {' '}Row {index+2} · {row.label} {row.duplicate && '· Possible duplicate'}
        </label>)}
      </div>}
      <Button disabled={!selected.length || isLoading || isError} onClick={save}>Import {selected.length} entries</Button>
    </fieldset>}
  </details>;
}
