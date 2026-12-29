import { useSettings } from '@/hooks/useSettings';
import { useCategories } from '@/hooks/useCategories';
import { CURRENCIES } from '@/lib/constants';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { toast } from 'sonner';
import { ErrorState } from './ErrorState';

export function FirstRun({onAdd}:{onAdd:()=>void}) {
  const {settings,updateSettings,isUpdating} = useSettings();
  const {categories,isLoading,isError,refetch} = useCategories();
  if (!settings || isLoading) return null;
  if (isError) return <ErrorState onRetry={refetch}/>;
  return <details open={settings.starter_categories == null} className="p-4 rounded-2xl bg-card">
    <summary>Plan your month</summary>
    <form className="space-y-3 mt-3" onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const currency = CURRENCIES.find(c => c.code === data.get('currency'));
      updateSettings({
        currency:currency.code, currency_symbol:currency.symbol,
        monthly_budget:Number(data.get('budget')),
        starter_categories:data.getAll('categories').map(String),
      },{
        onSuccess: onAdd,
        onError: () => toast.error('Could not save preferences. Try again.'),
      });
    }}>
      <label>Currency <select className="bg-card" name="currency" defaultValue={settings.currency}>
        {CURRENCIES.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}
      </select></label>
      <label className="block">Monthly budget (optional)
        <Input type="number" min="0" step="0.01" max="99999999.99" name="budget" defaultValue={settings.monthly_budget || ''}/>
      </label>
      <fieldset><legend>Show these categories first</legend>
        {categories.map(c=><label className="inline-block mr-3 py-2" key={c.id}>
          <input type="checkbox" name="categories" value={c.id} defaultChecked={settings.starter_categories?.includes(c.id)}/> {c.name}
        </label>)}
      </fieldset>
      <Button disabled={isUpdating}>Save and add transaction</Button>
      <Button type="button" variant="ghost" disabled={isUpdating} onClick={() => {
        updateSettings({starter_categories:settings.starter_categories ?? []},{onSuccess:onAdd,onError:onAdd});
      }}>Skip setup</Button>
    </form>
  </details>;
}
