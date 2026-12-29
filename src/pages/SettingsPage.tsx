import { MonthPlan } from '@/components/MonthPlan';
import { ReminderPreferences } from '@/components/Reminders';
import { label } from '@/lib/language';
import { LockPreference } from '@/components/DeviceLock';
import { SubscriptionReview } from '@/components/SubscriptionReview';
import { PlanningTools } from '@/components/PlanningTools';
import { SharedExpenses } from '@/components/SharedExpenses';
import { DataExport } from '@/components/DataExport';
import { StatementImport } from '@/components/StatementImport';
import { ErrorState } from '@/components/ErrorState';
import { money, allRows } from '@/lib/ledger';
import { useState } from 'react';
import { BottomNav } from '@/components/BottomNav';
import { AddTransactionSheet } from '@/components/AddTransactionSheet';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useSettings } from '@/hooks/useSettings';
import { useCategories } from '@/hooks/useCategories';
import { useRecurringTransactions } from '@/hooks/useRecurringTransactions';
import { useTransactions } from '@/hooks/useTransactions';
import { useAuth } from '@/hooks/useAuth';
import { CURRENCIES, getIconComponent, CATEGORY_ICONS } from '@/lib/constants';
import { Moon, Download, RefreshCw, Plus, Trash2, ChevronRight, LogOut, Pencil } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { format, endOfMonth, startOfMonth, subMonths } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { buildTransactionsCsv } from '@/lib/csv';
import { UserProfileSection } from '@/components/UserProfileSection';
import { SavingsGoalsSection } from '@/components/SavingsGoalsSection';
import { ConfirmDeleteDialog } from '@/components/ConfirmDeleteDialog';

export default function SettingsPage() {
  const [review,setReview] = useState(false);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [planMonth, setPlanMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [budget, setBudget] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('receipt');
  const [newCategoryColor, setNewCategoryColor] = useState('#6B7280');
  const [newCategoryBudget, setNewCategoryBudget] = useState('');
  const [showExportSheet, setShowExportSheet] = useState(false);
  const [exportRange, setExportRange] = useState<'month' | '3months' | 'all'>('month');
  const [isExporting, setIsExporting] = useState(false);

  const { settings, updateSettings, isLoading, isUpdating, isError, refetch } = useSettings();
  const { isError: categoriesError, refetch: reloadCategories, categories, addCategory, updateCategory, deleteCategory, isAdding: isAddingCategory, isUpdating: isUpdatingCategory } = useCategories();
  const { isError: recurringError, refetch: reloadRecurring, recurringTransactions, updateRecurring, deleteRecurring } = useRecurringTransactions();
  const { transactions } = useTransactions();
  const { signOut, user } = useAuth();
  const [categoryToDelete, setCategoryToDelete] = useState<{ id: string; name: string; count: number | null } | null>(null);
  const [recurringToDelete, setRecurringToDelete] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<{ id: string; name: string; icon: string; color: string; budget: string } | null>(null);

  const askDeleteCategory = async (id: string, name: string) => {
    setCategoryToDelete({ id, name, count: null });
    const { count } = await supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', id);
    setCategoryToDelete(prev => (prev?.id === id ? { ...prev, count: count ?? 0 } : prev));
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      toast({ title: error instanceof Error ? error.message : 'Sign out failed', variant: 'destructive' });
    }
  };


  const handleExportCSV = async () => {
    if (!user) return;
    setIsExporting(true);
    try {
      let query = supabase
        .from('transactions')
        .select('date, type, amount, note, merchant, tags, categories ( name )', { count: 'exact' })
        .eq('user_id', user.id)
        .order('date', { ascending: false }).order('id');
      if (exportRange !== 'all') {
        const start = exportRange === 'month'
          ? startOfMonth(new Date())
          : startOfMonth(subMonths(new Date(), 2));
        query = query.lte('date', format(endOfMonth(new Date()), 'yyyy-MM-dd')).gte('date', format(start, 'yyyy-MM-dd'));
      }
      const data = await allRows((from, to) => query.range(from, to));
      if (!data || data.length === 0) {
        toast({ title: 'No transactions to export', variant: 'destructive' });
        return;
      }
      const csv = buildTransactionsCsv(data);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expenses-${exportRange}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: 'Export complete' });
      setShowExportSheet(false);
    } catch {
      toast({ title: 'Export failed', variant: 'destructive' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) {
      toast({ title: 'Please enter a category name', variant: 'destructive' });
      return;
    }

    addCategory({
      name: newCategoryName.trim(),
      icon: newCategoryIcon,
      color: newCategoryColor,
      budget_limit: newCategoryBudget ? parseFloat(newCategoryBudget) : null,
    }, {
      onSuccess: () => {
        toast({ title: 'Category added' });
        setNewCategoryName('');
        setNewCategoryBudget('');
        setShowCategorySheet(false);
      }
    });
  };

  const handleEditCategory = () => {
    if (!editingCategory) return;
    if (!editingCategory.name.trim()) {
      toast({ title: 'Please enter a category name', variant: 'destructive' });
      return;
    }
    updateCategory({
      id: editingCategory.id,
      name: editingCategory.name.trim(),
      icon: editingCategory.icon,
      color: editingCategory.color,
      budget_limit: editingCategory.budget ? parseFloat(editingCategory.budget) : null,
    }, {
      onSuccess: () => {
        toast({ title: 'Category updated' });
        setEditingCategory(null);
      }
    });
  };

  if (isError || categoriesError) return <><ErrorState onRetry={() => Promise.all([refetch(), reloadCategories()])} /><BottomNav onAddClick={() => setShowAddSheet(true)} /><AddTransactionSheet open={showAddSheet} onOpenChange={setShowAddSheet} /></>;

  const COLORS = [
    '#EF4444', '#F59E0B', '#10B981', '#3B82F6', 
    '#8B5CF6', '#EC4899', '#6B7280', '#14B8A6'
  ];

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <header className="px-5 pt-safe-top pb-4">
        <div className="flex items-center justify-between pt-4">
          <h1 className="text-2xl font-bold text-foreground">{label('Settings', 'सेटिंग्स')}</h1>
        </div>
      </header>

      <main className="px-5 space-y-6">
        {/* User Profile */}
        <UserProfileSection />

        {/* Savings Goals */}
        <SavingsGoalsSection />

        <label className="flex justify-between bg-card p-4 rounded-2xl">Language / भाषा
          <select className="bg-card" value={document.documentElement.lang} onChange={event => {
            localStorage.setItem('language', event.target.value);
            location.reload();
          }}><option value="en">English</option><option value="hi">हिन्दी</option></select>
        </label>
        <section className="bg-card rounded-2xl shadow-premium overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground">{label('Appearance', 'दिखावट')}</h2>
          </div>
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Moon className="h-5 w-5 text-muted-foreground" />
              <span className="font-medium">{label('Dark Mode', 'डार्क मोड')}</span>
            </div>
            <Switch
              checked={settings?.dark_mode || false}
              onCheckedChange={(checked) => updateSettings({ dark_mode: checked })}
            />
          </div>
        </section>

        {/* Budget & Currency */}
        <section className="bg-card rounded-2xl shadow-premium overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground">{label('Budget & Currency', 'बजट और मुद्रा')}</h2>
          </div>
          <div className="divide-y divide-border">
            <div className="p-4">
              <label className="text-sm text-muted-foreground mb-2 block">{label('Currency', 'मुद्रा')}</label>
              <Select
                value={settings?.currency || 'INR'}
                onValueChange={(value) => {
                  const currency = CURRENCIES.find(c => c.code === value);
                  updateSettings({ 
                    currency: value, 
                    currency_symbol: currency?.symbol || '₹' 
                  });
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(c => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.symbol} {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="p-4">
              <p className="text-sm text-muted-foreground mb-4">Changing currency updates the display unit. Stored amounts stay the same.</p>
              <label htmlFor="budget">{label('Monthly budget', 'मासिक बजट')}</label>
              <form className="space-y-2" onSubmit={event => {
                event.preventDefault();
                if (budget === null || isUpdating) return;
                updateSettings({ monthly_budget: Number(budget) }, {
                  onSuccess: () => setBudget(null),
                  onError: () => toast({ title: 'Budget save failed. Try again.', variant: 'destructive' }),
                });
              }}>
                <Input id="budget" type="number" min="0" max="99999999.99" step="0.01"
                  placeholder="No monthly budget set" disabled={isUpdating}
                  value={budget ?? (settings?.monthly_budget || '')} onChange={e => setBudget(e.target.value)} />
                {budget !== null && <div className="flex gap-2">
                  <Button disabled={isUpdating}>{Number(budget) ? 'Save' : 'Clear budget'}</Button>
                  <Button type="button" variant="outline" disabled={isUpdating} onClick={() => setBudget(null)}>{label('Cancel', 'रद्द करें')}</Button>
                </div>}
              </form>
              <details className="mt-4">
                <summary>Override one month</summary>
                <Input type="month" aria-label="Budget month" value={planMonth} onChange={e => setPlanMonth(e.target.value)} />
                {settings && planMonth && <MonthPlan key={planMonth} month={planMonth}/>}
              </details>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="bg-card rounded-2xl shadow-premium overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h2 className="font-semibold text-foreground">{label('Categories', 'श्रेणियाँ')}</h2>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setShowCategorySheet(true)}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>
          <div className="divide-y divide-border">
            {categories.map(category => {
              const IconComponent = getIconComponent(category.icon);
              return (
                <div key={category.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div 
                      className="h-10 w-10 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: `${category.color}20` }}
                    >
                      <IconComponent 
                        className="h-5 w-5" 
                        style={{ color: category.color || undefined }}
                      />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{category.name}</p>
                      {category.budget_limit && (
                        <p className="text-xs text-muted-foreground">
                          Budget: {money(Number(category.budget_limit), settings?.currency)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditingCategory({
                        id: category.id,
                        name: category.name,
                        icon: category.icon,
                        color: category.color || '#6B7280',
                        budget: category.budget_limit != null ? String(category.budget_limit) : '',
                      })}
                    >
                      <Pencil className="h-4 w-4 text-muted-foreground" />
                    </Button>
                    {!category.is_default && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => askDeleteCategory(category.id, category.name)}
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {recurringError ? <ErrorState onRetry={reloadRecurring} /> : recurringTransactions.length > 0 && (
        <section className="bg-card rounded-2xl shadow-premium overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground">Recurring Transactions</h2>
          </div>
          {recurringTransactions.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <RefreshCw className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No recurring transactions</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recurringTransactions.map(rt => (
                <div key={rt.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-foreground">
                      {money(Number(rt.amount), settings?.currency)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {rt.frequency} • Next: {format(new Date(rt.next_due_date), 'MMM d')}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      const input = window.prompt('Amount for future entries', String(rt.amount));
                      if (input === null) return;
                      const amount = Number(input);
                      if (!(amount > 0 && amount < 10000000)) return toast({title:'Enter a valid amount'});
                      updateRecurring({id: rt.id, amount}, {onError: () => toast({title:'Could not change schedule'})});
                    }}>Edit</Button>
                  <Button variant="ghost"
                    onClick={() => updateRecurring({ id: rt.id, is_active: !rt.is_active }, {
                      onError: () => toast({title: 'Schedule update failed'}),
                    })}
                  >{rt.is_active ? 'Pause' : 'Resume and catch up'}</Button>
                  <Button variant="ghost" aria-label="Delete schedule"
                    onClick={() => setRecurringToDelete(rt.id)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        )}
        <StatementImport />
        <details className="p-4 rounded-2xl bg-card" onToggle={e => setReview(e.currentTarget.open)}>
          <summary>Find possible subscriptions</summary>
          {review && <SubscriptionReview />}
        </details>
        <PlanningTools />
        <SharedExpenses />
        <LockPreference />
        <ReminderPreferences />
        <DataExport />
        <details className="p-4 rounded-2xl bg-card">
          <summary>Failed operations on this device</summary>
          {['save','import','assistant'].map(operation => <p key={operation}>{operation} · {localStorage.getItem('failed-' + operation) || '0'}</p>)}
        </details>
        <section className="bg-card rounded-2xl shadow-premium overflow-hidden">
          <button
            onClick={() => setShowExportSheet(true)}
            className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Download className="h-5 w-5 text-muted-foreground" />
              <span className="font-medium">Export to CSV</span>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </button>
        </section>

        <Sheet open={showExportSheet} onOpenChange={setShowExportSheet}>
          <SheetContent side="bottom" className="rounded-t-3xl">
            <SheetHeader>
              <SheetTitle>Export to CSV</SheetTitle>
            </SheetHeader>
            <div className="mt-4 space-y-2">
              {([
                ['month', 'This month'],
                ['3months', 'Last 3 months'],
                ['all', 'All time'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setExportRange(value)}
                  className={cn(
                    'w-full p-4 rounded-xl border text-left font-medium transition-colors',
                    exportRange === value ? 'border-foreground bg-muted' : 'border-border hover:bg-muted/50'
                  )}
                >
                  {label}
                </button>
              ))}
              <Button className="w-full mt-4" onClick={handleExportCSV} disabled={isExporting}>
                {isExporting ? 'Exporting…' : 'Export'}
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        {/* Account */}
        <section className="bg-card rounded-2xl shadow-premium overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground">{label('Account', 'खाता')}</h2>
          </div>
          <div className="p-4">
            <p className="text-sm text-muted-foreground mb-3">{user?.email}</p>
            <Button
              variant="destructive"
              onClick={handleSignOut}
              className="w-full"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </section>
      </main>

      {/* Add Category Sheet */}
      <Sheet open={showCategorySheet} onOpenChange={setShowCategorySheet}>
        <SheetContent side="bottom" className="h-[70vh] rounded-t-3xl">
          <SheetHeader className="pb-4">
            <SheetTitle>Add Category</SheetTitle>
          </SheetHeader>
          <div className="space-y-6">
            <div>
              <label className="text-sm font-medium text-muted-foreground">Name</label>
              <Input
                placeholder="Category name"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="mt-2"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">Icon</label>
              <div className="grid grid-cols-6 gap-2 mt-2">
                {CATEGORY_ICONS.slice(0, 12).map(({ name, icon: Icon }) => (
                  <button
                    key={name}
                    onClick={() => setNewCategoryIcon(name)}
                    className={cn(
                      'p-3 rounded-xl transition-all',
                      newCategoryIcon === name 
                        ? 'bg-foreground text-background' 
                        : 'bg-muted hover:bg-muted/80'
                    )}
                  >
                    <Icon className="h-5 w-5 mx-auto" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">Color</label>
              <div className="flex gap-2 mt-2">
                {COLORS.map(color => (
                  <button
                    key={color}
                    onClick={() => setNewCategoryColor(color)}
                    className={cn(
                      'h-10 w-10 rounded-full transition-transform',
                      newCategoryColor === color && 'ring-2 ring-offset-2 ring-foreground scale-110'
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-muted-foreground">Budget Limit (optional)</label>
              <Input
                type="number"
                placeholder="0"
                value={newCategoryBudget}
                onChange={(e) => setNewCategoryBudget(e.target.value)}
                className="mt-2"
              />
            </div>

            <Button 
              onClick={handleAddCategory}
              disabled={isAddingCategory}
              className="w-full h-12"
            >
              {isAddingCategory ? 'Adding...' : 'Add Category'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Edit Category Sheet */}
      <Sheet open={!!editingCategory} onOpenChange={(o) => !o && setEditingCategory(null)}>
        <SheetContent side="bottom" className="h-[70vh] rounded-t-3xl overflow-y-auto">
          <SheetHeader className="pb-4">
            <SheetTitle>Edit Category</SheetTitle>
          </SheetHeader>
          {editingCategory && (
            <div className="space-y-6">
              <div>
                <label className="text-sm font-medium text-muted-foreground">Name</label>
                <Input
                  placeholder="Category name"
                  value={editingCategory.name}
                  onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                  className="mt-2"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">Icon</label>
                <div className="grid grid-cols-6 gap-2 mt-2">
                  {CATEGORY_ICONS.slice(0, 12).map(({ name, icon: Icon }) => (
                    <button
                      key={name}
                      onClick={() => setEditingCategory({ ...editingCategory, icon: name })}
                      className={cn(
                        'p-3 rounded-xl transition-all',
                        editingCategory.icon === name
                          ? 'bg-foreground text-background'
                          : 'bg-muted hover:bg-muted/80'
                      )}
                    >
                      <Icon className="h-5 w-5 mx-auto" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">Color</label>
                <div className="flex gap-2 mt-2">
                  {COLORS.map(color => (
                    <button
                      key={color}
                      onClick={() => setEditingCategory({ ...editingCategory, color })}
                      className={cn(
                        'h-10 w-10 rounded-full transition-transform',
                        editingCategory.color === color && 'ring-2 ring-offset-2 ring-foreground scale-110'
                      )}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-muted-foreground">Budget Limit (optional)</label>
                <Input
                  type="number"
                  placeholder="0"
                  value={editingCategory.budget}
                  onChange={(e) => setEditingCategory({ ...editingCategory, budget: e.target.value })}
                  className="mt-2"
                />
              </div>

              <Button
                onClick={handleEditCategory}
                disabled={isUpdatingCategory}
                className="w-full h-12"
              >
                {isUpdatingCategory ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <BottomNav onAddClick={() => setShowAddSheet(true)} />

      <ConfirmDeleteDialog
        open={!!categoryToDelete}
        onOpenChange={(o) => !o && setCategoryToDelete(null)}
        title={`Delete "${categoryToDelete?.name ?? ''}"?`}
        description={
          categoryToDelete?.count == null
            ? 'Checking linked transactions…'
            : categoryToDelete.count === 0
              ? 'No transactions use this category. This cannot be undone.'
              : `${categoryToDelete.count} transaction${categoryToDelete.count === 1 ? '' : 's'} will become Uncategorized. This cannot be undone.`
        }
        onConfirm={() => {
          if (categoryToDelete) deleteCategory(categoryToDelete.id);
          setCategoryToDelete(null);
        }}
      />

      <ConfirmDeleteDialog
        open={!!recurringToDelete}
        onOpenChange={(o) => !o && setRecurringToDelete(null)}
        title="Delete recurring item?"
        description="Future transactions will no longer be created. Past transactions are kept."
        onConfirm={() => {
          if (recurringToDelete) deleteRecurring(recurringToDelete);
          setRecurringToDelete(null);
        }}
      />
      <AddTransactionSheet open={showAddSheet} onOpenChange={setShowAddSheet} />
    </div>
  );
}
