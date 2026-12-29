import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { enqueue, useOfflineLedger } from './useOfflineLedger';
import { allRows } from '@/lib/ledger';
import { useAuth } from './useAuth';
import { startOfMonth, endOfMonth, format } from 'date-fns';

export interface Transaction {
  id: string;
  user_id: string;
  type: 'expense' | 'income';
  amount: number;
  category_id: string | null;
  note: string | null;
  original_amount?: number | null;
  original_currency?: string | null;
  conversion_rate?: number | null;
  account_id?: string | null;
  merchant?: string | null;
  tags?: string[];
  date: string;
  is_recurring: boolean;
  recurring_id: string | null;
  created_at: string;
}

export interface TransactionWithCategory extends Transaction {
  pending?: boolean;
  categories: {
    id: string;
    name: string;
    icon: string;
    color: string | null;
  } | null;
}

export function useTransactions(month?: Date, history = false) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id;
  const targetMonth = month || new Date();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['transactions', userId, history ? 'history' : format(targetMonth, 'yyyy-MM')],
    queryFn: async () => {
      if (!userId) return [];
      
      const start = format(startOfMonth(targetMonth), 'yyyy-MM-dd');
      const end = format(endOfMonth(targetMonth), 'yyyy-MM-dd');
      
      return allRows((offset, endOffset) => {
        let query = supabase.from('transactions').select(`
          *,
          categories (
            id,
            name,
            icon,
            color
          )
        `, { count: 'exact' }).eq('user_id', userId);
        if (!history) query = query.gte('date', start).lte('date', end);
        return query
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id').range(offset, endOffset);
      }) as Promise<TransactionWithCategory[]>;
    },
    enabled: !!userId,
  });

  const monthKey = history ? 'history' : format(targetMonth, 'yyyy-MM');
  const { offline, snapshot, pending } = useOfflineLedger(userId, monthKey, data);
  const saved = data ?? (offline ? snapshot?.rows : undefined) ?? [];
  const transactions: TransactionWithCategory[] = [
    ...pending.filter(row => (history || row.date.startsWith(monthKey)) && !saved.some(item => item.id === row.id))
      .map(row => ({ ...row, pending: true, categories: null })),
    ...saved,
  ];

  const addTransaction = useMutation({
    networkMode: "always",
    mutationFn: async (transaction: Omit<Transaction, 'id' | 'user_id' | 'created_at'>) => {
      if (!navigator.onLine) {
        await enqueue({ ...transaction, id: crypto.randomUUID(), created_at: new Date().toISOString(),
          user_id: userId, device_id: userId });
        return null;
      }
      const { data, error } = await supabase
        .from('transactions')
        .insert({ ...transaction, user_id: userId, device_id: userId })
        .select(`
          *,
          categories (
            id,
            name,
            icon,
            color
          )
        `)
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring_transactions', userId] });
      queryClient.invalidateQueries({ queryKey: ['transactions', userId] });
    },
  });

  const updateTransaction = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Transaction> & { id: string }) => {
      const { data, error } = await supabase
        .from('transactions')
        .update(updates)
        .eq('id', id)
        .eq('user_id', userId)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring_transactions', userId] });
      queryClient.invalidateQueries({ queryKey: ['transactions', userId] });
    },
  });

  const deleteTransaction = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id)
        .eq('user_id', userId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurring_transactions', userId] });
      queryClient.invalidateQueries({ queryKey: ['transactions', userId] });
    },
  });

  // Calculate totals
  const totals = transactions.reduce(
    (acc, t) => {
      const amount = Number(t.amount);
      if (t.type === 'income') {
        acc.income += amount;
      } else {
        acc.expenses += amount;
      }
      return acc;
    },
    { income: 0, expenses: 0 }
  );

  return {
    transactions,
    offline, lastSync: snapshot?.saved,
    isLoading,
    isError,
    refetch,
    totals,
    balance: totals.income - totals.expenses,
    addTransaction: addTransaction.mutate,
    updateTransaction: updateTransaction.mutate,
    deleteTransaction: deleteTransaction.mutate,
    isAdding: addTransaction.isPending || updateTransaction.isPending || deleteTransaction.isPending,
  };
}
