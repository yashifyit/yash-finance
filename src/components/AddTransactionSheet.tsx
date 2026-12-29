import { label } from '@/lib/language';
import { money } from '@/lib/ledger';
import { Receipt } from './Receipt';
import { VoiceInput } from './VoiceInput';
import { useAccounts } from '@/hooks/useAccounts';
import { quickEntry } from '@/lib/quickEntry';
import { useState, useEffect } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useCategories } from '@/hooks/useCategories';
import { useTransactions, TransactionWithCategory } from '@/hooks/useTransactions';
import { useSettings } from '@/hooks/useSettings';
import { CURRENCIES, getIconComponent } from '@/lib/constants';
import { format, parseISO } from 'date-fns';
import { toast as sonnerToast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarIcon, Check, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import { transactionSchema, validateInput } from '@/lib/validations';
import { calculateExpenseBudgetWarnings } from '@/lib/budgetWarnings';

interface AddTransactionSheetProps {
  initialText?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editTransaction?: TransactionWithCategory | null;
}

export function AddTransactionSheet({ initialText, open, onOpenChange, editTransaction }: AddTransactionSheetProps) {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [date, setDate] = useState<Date>(new Date());
  const { data: accounts = [] } = useAccounts();
  const [account, setAccount] = useState('');
  const [description, setDescription] = useState('');
  const [foreign, setForeign] = useState('');
  const [rate, setRate] = useState('');
  const converted = foreign ? Math.round(Number(amount) * Number(rate) * 100) / 100 : Number(amount);
  const [repeat, setRepeat] = useState('');
  const [merchant, setMerchant] = useState('');
  const [tags, setTags] = useState('');
  const [note, setNote] = useState('');

  const { categories, isLoading: categoriesLoading } = useCategories();
  const { transactions, isLoading: transactionsLoading, addTransaction, updateTransaction, deleteTransaction, isAdding } = useTransactions(date);
  const queryClient = useQueryClient();
  const { settings } = useSettings();
  const currencySymbol = settings?.currency_symbol || '₹';

  const [copy, setCopy] = useState(false);
  const isEditMode = !!editTransaction && !copy;
  const favorites = new Set(settings?.starter_categories);
  const sortedCategories = [...categories].sort((a,b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
  const selectedCategory = categories.find((category) => category.id === categoryId);
  const budgetWarnings = type === 'expense' && !transactionsLoading
    ? calculateExpenseBudgetWarnings({
        transactions,
        amount: converted,
        categoryId,
        categoryBudgetLimit: settings?.allocations?.[format(date, "yyyy-MM")]?.[categoryId] ?? selectedCategory?.budget_limit ?? null,
        monthlyBudgetLimit: settings?.budget_plan?.[format(date, 'yyyy-MM')] ?? settings?.monthly_budget ?? null,
        excludeTransactionId: isEditMode ? editTransaction.id : undefined,
      })
    : [];

  // Populate form when editing
  useEffect(() => {
    setCopy(false);
    setAccount(editTransaction?.account_id || '');
    setRepeat('');
    setDescription('');
    if (editTransaction) {
      setType(editTransaction.type as 'expense' | 'income');
      setAmount(String(editTransaction.original_amount ?? editTransaction.amount));
      setRate(String(editTransaction.conversion_rate ?? ''));
      setForeign(editTransaction.original_currency ?? '');
      setCategoryId(editTransaction.category_id);
      setDate(parseISO(editTransaction.date));
      setMerchant(editTransaction.merchant || '');
      setTags(editTransaction.tags?.join(', ') || '');
      setNote(editTransaction.note || '');
    } else {
      resetForm();
      const draft = initialText && quickEntry(initialText, new Date());
      if (draft) {
        setType(draft.type);
        setAmount(String(draft.amount));
        setDate(parseISO(draft.date));
        setMerchant(draft.merchant);
        setNote(draft.note);
      }
    }
  }, [editTransaction, initialText, open]);

  const handleSubmit = () => {
    if (foreign && (!(Number(rate)>0) || !(Number(amount)>0))) {
      toast({ title: 'Enter a positive amount and exchange rate', variant:'destructive' });
      return;
    }
    const parsedAmount = converted;
    
    const transactionData = {
      type,
      amount: parsedAmount,
      original_amount: foreign ? Number(amount) : null,
      original_currency: foreign || null,
      conversion_rate: foreign ? Number(rate) : null,
      category_id: categoryId,
      date: format(date, 'yyyy-MM-dd'),
      ...(!isEditMode && repeat ? { repeat_frequency: repeat } : {}),
      account_id: account || null,
      merchant: merchant.trim() || null,
      tags: [...new Set(tags.split(',').map(tag => tag.trim()).filter(Boolean))],
      note: note.trim() || null,
      is_recurring: isEditMode && editTransaction.is_recurring,
      recurring_id: isEditMode ? editTransaction.recurring_id : null,
    };

    const validation = validateInput(transactionSchema, transactionData);
    if (validation.success === false) {
      toast({ title: validation.error, variant: 'destructive' });
      return;
    }

    if (isEditMode) {
      updateTransaction({ id: editTransaction.id, ...transactionData }, {
        onSuccess: () => {
          toast({ title: 'Transaction updated' });
          resetForm();
          onOpenChange(false);
        },
        onError: () => {
          toast({ title: 'Failed to update transaction', variant: 'destructive' });
        }
      });
    } else {
      addTransaction(transactionData, {
        onSuccess: () => {
          toast({ title: `${type === 'expense' ? 'Expense' : 'Income'} added` });
          resetForm();
          onOpenChange(false);
        },
        onError: () => {
          toast({ title: 'Failed to add transaction', variant: 'destructive' });
        }
      });
    }
  };

  const handleDelete = () => {
    if (!editTransaction) return;
    const original = editTransaction;

    deleteTransaction(original.id, {
      onSuccess: () => {
        sonnerToast('Transaction deleted', {
          duration: 5000,
          action: {
            label: 'Undo',
            onClick: async () => {
              const { categories: _c, ...row } = original;
              const { error } = await supabase
                .from('transactions')
                .insert({ ...row, device_id: row.user_id });
              if (error) {
                sonnerToast.error('Could not restore transaction');
              } else {
                queryClient.invalidateQueries({ queryKey: ['transactions'] });
                sonnerToast.success('Transaction restored');
              }
            },
          },
        });
        resetForm();
        onOpenChange(false);
      },
      onError: () => {
        toast({ title: 'Failed to delete transaction', variant: 'destructive' });
      }
    });
  };

  const resetForm = () => {
    setForeign('');
    setRate('');
    setAmount('');
    setCategoryId(null);
    setDate(new Date());
    setRepeat('');
    setDescription('');
    setAccount('');
    setMerchant('');
    setTags('');
    setNote('');
    setType('expense');
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[85vh] rounded-t-3xl flex flex-col">
        <SheetHeader className="pb-4 flex-shrink-0">
          <SheetTitle className="text-center text-xl">
            {isEditMode ? 'Edit Transaction' : 'Add Transaction'}
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 overflow-y-auto flex-1 pb-safe-bottom-4">
          {!isEditMode && <details>
            <summary>Quick entry or paste a payment SMS</summary>
            <Textarea className="my-2" aria-label="Payment description" value={description}
              placeholder="Spent 250 on dinner yesterday" onChange={e => setDescription(e.target.value)} />
            <Button variant="outline" onClick={() => {
              const draft = quickEntry(description, new Date());
              if (!draft) return toast({title: 'Specify one payment and whether you paid or received it.'});
              setAmount(String(draft.amount));
              setDate(parseISO(draft.date));
              setType(draft.type);
              setMerchant(draft.merchant);
              setNote(draft.note);
              setDescription('');
              toast({title: 'Review amount, date and category before saving.'});
            }}>Fill draft</Button>
            <VoiceInput onText={setDescription} />
          </details>}
          <div className="flex gap-2 p-1 bg-muted rounded-xl">
            <button
              onClick={() => setType('expense')}
              className={cn(
                'flex-1 py-3 rounded-lg font-medium transition-all',
                type === 'expense' 
                  ? 'bg-card shadow-sm text-destructive' 
                  : 'text-muted-foreground'
              )}
            >
              Expense
            </button>
            <button
              onClick={() => setType('income')}
              className={cn(
                'flex-1 py-3 rounded-lg font-medium transition-all',
                type === 'income' 
                  ? 'bg-card shadow-sm text-success' 
                  : 'text-muted-foreground'
              )}
            >
              Income
            </button>
          </div>

          {/* Amount Input */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">{label('Amount', 'राशि')}</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-3xl font-light text-muted-foreground">
                {foreign || currencySymbol}
              </span>
              <Input
                id="entry-amount" aria-label="Amount" type="number"
                inputMode="decimal"
                placeholder="0"
                min="0.01"
                max="10000000"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-12 text-4xl font-semibold h-20 border-0 bg-muted rounded-xl focus-visible:ring-2"
              />
            </div>
          </div>

          <details open={!!foreign || undefined}>
            <summary>Foreign currency</summary>
            <select className="bg-card my-2" value={foreign} aria-label="Original currency" onChange={e => setForeign(e.target.value)}>
              <option value="">Home currency</option>
              {CURRENCIES.map(c => <option key={c.code}>{c.code}</option>)}
            </select>
            {foreign && <>
              <label>Rate in {settings?.currency} per {foreign}
                <Input type="number" min="0" step="any" value={rate} onChange={e => setRate(e.target.value)} />
              </label>
              <p>Recorded value {money(converted, settings?.currency)}. Recurring entries use this fixed home amount.</p>
            </>}
          </details>
          {budgetWarnings.length > 0 && (
            <div className="space-y-2" aria-live="polite">
              {budgetWarnings.map((warning) => {
                const label = warning.type === 'category' ? 'Category budget' : 'Monthly budget';
                const remainingText = money(warning.remaining, settings?.currency);
                return (
                  <div key={warning.type} role="status" className="flex items-start gap-2 rounded-lg border border-border bg-muted p-3 text-sm text-foreground">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                    <p>
                      <span className="font-medium">{label} exceeded.</span>{' '}
                      {remainingText} remaining.
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Category Selector */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-muted-foreground">{label('Category', 'श्रेणी')}</label>
            {categoriesLoading ? (
              <div className="grid grid-cols-4 gap-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="skeleton-loader h-20 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-3">
                {sortedCategories.map((category) => {
                  const IconComponent = getIconComponent(category.icon);
                  const isSelected = categoryId === category.id;

                  return (
                    <button
                      key={category.id}
                      onClick={() => setCategoryId(isSelected ? null : category.id)}
                      className={cn(
                        'flex flex-col items-center gap-2 p-3 rounded-xl transition-all',
                        isSelected 
                          ? 'bg-foreground text-background' 
                          : 'bg-muted hover:bg-muted/80'
                      )}
                    >
                      <div 
                        className={cn(
                          'h-10 w-10 rounded-full flex items-center justify-center',
                          isSelected ? 'bg-background/20' : ''
                        )}
                        style={{ 
                          backgroundColor: isSelected ? undefined : `${category.color}20`,
                        }}
                      >
                        <IconComponent 
                          className="h-5 w-5" 
                          style={{ color: isSelected ? 'currentColor' : category.color || undefined }}
                        />
                      </div>
                      <span className="text-xs font-medium truncate w-full text-center">
                        {category.name}
                      </span>
                      {isSelected && (
                        <Check className="h-4 w-4 absolute top-1 right-1" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Date Picker */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">{label('Date', 'तारीख')}</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal h-12 rounded-xl bg-muted border-0"
                >
                  <CalendarIcon className="mr-3 h-4 w-4 text-muted-foreground" />
                  {format(date, 'EEEE, MMMM d, yyyy')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={(d) => d && setDate(d)}
                  initialFocus
                  className="pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>

          {!isEditMode && <label className="block">Repeat
            <select className="p-2 ml-3 bg-muted rounded-lg" value={repeat} onChange={e => setRepeat(e.target.value)}>
              <option value="">Once</option>
              {['daily','weekly','monthly','yearly'].map(value => <option key={value}>{value}</option>)}
            </select>
            {repeat && <p className="text-xs">Save the first entry now. Future entries post automatically at 00:05 UTC on each due date.</p>}
          </label>}
          <select className="bg-card w-full p-2" aria-label="Account" value={account} onChange={e => setAccount(e.target.value)}>
            <option value="">Unassigned account</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <Input aria-label="Merchant or payee"   placeholder="Merchant or payee" value={merchant} onChange={e => setMerchant(e.target.value)} />
          <Input aria-label="Tags" placeholder="Tags, separated by commas" value={tags} onChange={e => setTags(e.target.value)} />
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">{label('Note (optional)', 'नोट (वैकल्पिक)')}</label>
            <Textarea
              aria-label="Note" placeholder="Add a note..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              className="resize-none h-20 rounded-xl bg-muted border-0"
            />
          </div>

          {isEditMode && <Receipt owner={editTransaction.user_id} transaction={editTransaction.id} />}
          <div className="space-y-3">
            <Button 
              onClick={handleSubmit}
              disabled={isAdding || !amount}
              className="w-full h-14 rounded-xl text-lg font-semibold"
            >
              {isAdding 
                ? (isEditMode ? 'Saving...' : 'Adding...') 
                : (isEditMode ? 'Save Changes' : `Add ${type === 'expense' ? 'Expense' : 'Income'}`)
              }
            </Button>

            {isEditMode && <Button variant="secondary" disabled={isAdding} onClick={() => {
              setCopy(true);
              setDate(new Date());
              document.getElementById('entry-amount')?.focus();
            }}>Use as template</Button>}
            {isEditMode && (
              <Button 
                disabled={isAdding} onClick={handleDelete}
                variant="outline"
                className="w-full h-12 rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Transaction
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
