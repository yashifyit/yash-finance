export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      group_entries: {
        Row: { id:string,group_id:string,payer:string,description:string,shares:Record<string,number>,created_at:string }
        Insert: never
        Update: never
        Relationships: []
      }
      group_members: {
        Row: { group_id:string,member:string,nickname:string }
        Insert: never
        Update: never
        Relationships: []
      }
      expense_groups: {
        Row: { id:string,owner:string,name:string,currency:string }
        Insert: never
        Update: never
        Relationships: []
      }
      goal_history: {
        Row: { id:string, user_id:string, goal_id:string, amount:number, opening:boolean, created_at:string }
        Insert: never
        Update: never
        Relationships: []
      }
      accounts: {
        Row: { id: string, user_id: string, name: string, kind: string, opening: number }
        Insert: { name: string, kind: string, opening: number }
        Update: { name?: string, opening?: number }
        Relationships: []
      }
      transfers: {
        Row: { id: string, user_id: string, source: string, destination: string, amount: number, created_at: string }
        Insert: { source: string, destination: string, amount: number }
        Update: never
        Relationships: []
      }
      categories: {
        Row: {
          budget_limit: number | null
          color: string | null
          created_at: string | null
          device_id: string
          icon: string
          id: string
          is_default: boolean | null
          name: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          budget_limit?: number | null
          color?: string | null
          created_at?: string | null
          device_id: string
          icon?: string
          id?: string
          is_default?: boolean | null
          name: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          budget_limit?: number | null
          color?: string | null
          created_at?: string | null
          device_id?: string
          icon?: string
          id?: string
          is_default?: boolean | null
          name?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      recurring_transactions: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string | null
          device_id: string
          frequency: string
          id: string
          is_active: boolean | null
          last_processed_date: string | null
          next_due_date: string
          note: string | null
          start_date: string
          type: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string | null
          device_id: string
          frequency: string
          id?: string
          is_active?: boolean | null
          last_processed_date?: string | null
          next_due_date: string
          note?: string | null
          start_date?: string
          type: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string | null
          device_id?: string
          frequency?: string
          id?: string
          is_active?: boolean | null
          last_processed_date?: string | null
          next_due_date?: string
          note?: string | null
          start_date?: string
          type?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recurring_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      savings_goals: {
        Row: {
          color: string | null
          created_at: string | null
          current_amount: number
          deadline: string | null
          device_id: string
          icon: string | null
          id: string
          is_completed: boolean | null
          name: string
          target_amount: number
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          color?: string | null
          created_at?: string | null
          current_amount?: number
          deadline?: string | null
          device_id: string
          icon?: string | null
          id?: string
          is_completed?: boolean | null
          name: string
          target_amount: number
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string | null
          current_amount?: number
          deadline?: string | null
          device_id?: string
          icon?: string | null
          id?: string
          is_completed?: boolean | null
          name?: string
          target_amount?: number
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      settings: {
        Row: {
          created_at: string | null
          currency: string | null
          currency_symbol: string | null
          dark_mode: boolean | null
          device_id: string
          id: string
          challenge?: string | null
          loan?: {principal:number,rate:number,months:number,first:string} | null
          starter_categories?: string[] | null
          allocations?: Record<string, Record<string,number>>
          budget_plan?: Record<string, number>
          monthly_budget: number | null
          updated_at: string | null
          user_age: number | null
          user_id: string | null
          user_name: string | null
          user_occupation: string | null
        }
        Insert: {
          created_at?: string | null
          currency?: string | null
          currency_symbol?: string | null
          dark_mode?: boolean | null
          device_id: string
          id?: string
          challenge?: string | null
          loan?: {principal:number,rate:number,months:number,first:string} | null
          starter_categories?: string[] | null
          allocations?: Record<string, Record<string,number>>
          budget_plan?: Record<string, number>
          monthly_budget?: number | null
          updated_at?: string | null
          user_age?: number | null
          user_id?: string | null
          user_name?: string | null
          user_occupation?: string | null
        }
        Update: {
          created_at?: string | null
          currency?: string | null
          currency_symbol?: string | null
          dark_mode?: boolean | null
          device_id?: string
          id?: string
          challenge?: string | null
          loan?: {principal:number,rate:number,months:number,first:string} | null
          starter_categories?: string[] | null
          allocations?: Record<string, Record<string,number>>
          budget_plan?: Record<string, number>
          monthly_budget?: number | null
          updated_at?: string | null
          user_age?: number | null
          user_id?: string | null
          user_name?: string | null
          user_occupation?: string | null
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string | null
          date: string
          device_id: string
          id: string
          is_recurring: boolean | null
          account_id?: string | null
          merchant: string | null
          tags?: string[]
          note: string | null
          recurring_id: string | null
          type: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string | null
          date?: string
          device_id: string
          id?: string
          is_recurring?: boolean | null
          account_id?: string | null
          merchant?: string | null
          tags?: string[]
          note?: string | null
          recurring_id?: string | null
          type: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string | null
          date?: string
          device_id?: string
          id?: string
          is_recurring?: boolean | null
          account_id?: string | null
          merchant?: string | null
          tags?: string[]
          note?: string | null
          recurring_id?: string | null
          type?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      restore_records: { Args: {archive:Json,preview:boolean}, Returns:Record<string,{existing:number,missing:number}> }
      manage_group: { Args: {g:string|null,action:string,label:string,destination:string|null,cents:number,unit:string}, Returns:undefined }
      account_balances: { Args: Record<string, never>, Returns: {id:string, name:string, balance:number}[] }
      adjust_goal: { Args: { goal_id: string, delta: number }, Returns: number }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
