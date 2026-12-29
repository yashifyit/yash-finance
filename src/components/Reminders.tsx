import { useEffect, useState } from 'react';
import { addDays, format, startOfWeek } from 'date-fns';
import { useAuth } from '@/hooks/useAuth';
import { useRecurringTransactions } from '@/hooks/useRecurringTransactions';
import { useSettings } from '@/hooks/useSettings';
import { useTransactions } from '@/hooks/useTransactions';

export function ReminderPreferences() {
  const {user} = useAuth();
  const key = 'remind:' + user.id;
  const [enabled, setEnabled] = useState(localStorage.getItem(key) === 'yes');
  const [quiet,setQuiet] = useState(localStorage.getItem(key + ':quiet') || '22');
  return <section className="rounded-2xl p-4 bg-card space-y-2">
    <label><input type="checkbox" checked={enabled} onChange={async e => {
      const next = e.target.checked;
      setEnabled(next);
      localStorage.setItem(key,next ? 'yes' : 'no');
      if (next && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
    }}/> Bill, budget and weekly reminders</label>
    <p className="text-sm">Checked when Home opens. Device notifications use generic previews. Details appear in the app.</p>
    {enabled && <label>Eight quiet hours starting at
      <select className="ml-2 bg-card" value={quiet} onChange={e => {
        setQuiet(e.target.value);
        localStorage.setItem(key + ':quiet',e.target.value);
      }}>
        {Array.from({length:24},(_,i) => <option value={i} key={i}>{i}:00</option>)}
      </select> {Intl.DateTimeFormat().resolvedOptions().timeZone}
    </label>}
  </section>;
}

export function Reminders() {
  const { user } = useAuth();
  const { settings } = useSettings();
  const { recurringTransactions } = useRecurringTransactions();
  const { totals,transactions } = useTransactions();
  const key = 'remind:' + user.id;
  const today = new Date();
  const month = format(today,'yyyy-MM');
  const enabled = localStorage.getItem(key) === 'yes';
  const budget = settings?.budget_plan?.[month] ?? settings?.monthly_budget;
  const ratio = budget ? totals.expenses/budget : 0;
  const bills = recurringTransactions.filter(row => row.is_active && row.type === 'expense' &&
    row.next_due_date <= format(addDays(today,3),'yyyy-MM-dd'));
  const week = format(startOfWeek(today,{weekStartsOn:1}),'yyyy-MM-dd');
  const count = transactions.filter(row => row.date >= week && row.date <= format(today,'yyyy-MM-dd')).length;
  const signature = [month,ratio >= 1 ? 100 : ratio >= 0.8 ? 80 : 0,bills.length,week].join('/');
  useEffect(() => {
    if (!enabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    const quiet = Number(localStorage.getItem(key + ':quiet') || 22);
    if ((new Date().getHours() - quiet + 24) % 24 < 8 || localStorage.getItem(key + ':sent') === signature) return;
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(async registration => {
      if (!registration) return;
      await registration.showNotification('BALANCIO',{body:'Your financial review is ready.',tag:'balancio-review'});
      localStorage.setItem(key + ':sent',signature);
    }).catch(() => undefined);
  },[enabled,key,signature]);
  if (!enabled) return null;
  return <section className="rounded-2xl p-4 bg-card">
    <h2 className="font-semibold">Weekly review</h2>
    <p>{count} entries this week in the current month</p>
    {!!bills.length && <p>{bills.length} bills due soon</p>}
    {ratio >= 0.8 && <p>{ratio >= 1 ? 'Monthly budget reached' : 'Over 80% of the budget used'}</p>}
  </section>;
}
