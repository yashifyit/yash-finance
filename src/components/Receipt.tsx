import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from './ui/button';

export function Receipt({owner, transaction}:{owner:string,transaction:string}) {
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const path = owner + '/' + transaction;
  const bucket = supabase.storage.from('receipts');

  async function run(action: 'show' | 'delete' | 'upload', file?:File) {
    setBusy(true);
    setStatus('Working…');
    try {
      if (action === 'delete') {
        const result = await bucket.remove([path]);
        if (result.error) throw result.error;
        setUrl('');
        setStatus('Receipt removed');
        return;
      }
      if (file) {
        const result = await bucket.upload(path, file, { upsert:true, cacheControl:'0' });
        if (result.error) throw result.error;
      }
      const {data,error} = await bucket.createSignedUrl(path, 120);
      if (error) throw error;
      setUrl(data.signedUrl);
      setStatus('');
    } catch {
      setStatus(action === 'show' ? 'Receipt unavailable. Attach a photo or try again.' : 'Could not update receipt. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return <details className="space-y-2">
    <summary>Receipt</summary>
    <Button variant="outline" disabled={busy} onClick={() => run('show')}>View receipt</Button>
    <label className="block">Attach or replace photo (up to 5 MB)
      <input className="block max-w-full" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
        onChange={event => {
          const file = event.target.files?.[0];
          if (file) void run('upload', file);
          event.target.value = '';
        }}/>
    </label>
    <p role="status">{status}</p>
    {url && <>
      <img src={url} alt="Attached receipt" />
      <Button disabled={busy} variant="outline" onClick={() => {
        if (window.confirm('Remove the attached receipt?')) void run('delete');
      }}>Remove receipt</Button>
    </>}
  </details>;
}
