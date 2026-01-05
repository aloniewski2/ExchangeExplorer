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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      audit_events: {
        Row: {
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          event_type: string
          id: string
          trace_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          event_type: string
          id?: string
          trace_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          event_type?: string
          id?: string
          trace_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "test_users"
            referencedColumns: ["id"]
          },
        ]
      }
      balances: {
        Row: {
          asset: string
          available: number
          id: string
          locked: number
          total: number
          trace_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          asset: string
          available?: number
          id?: string
          locked?: number
          total?: number
          trace_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          asset?: string
          available?: number
          id?: string
          locked?: number
          total?: number
          trace_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "balances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "test_users"
            referencedColumns: ["id"]
          },
        ]
      }
      fills: {
        Row: {
          created_at: string
          fee: number
          id: string
          order_id: string
          price: number
          size: number
          trace_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          fee?: number
          id?: string
          order_id: string
          price: number
          size: number
          trace_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          fee?: number
          id?: string
          order_id?: string
          price?: number
          size?: number
          trace_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fills_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fills_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "test_users"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          client_order_id: string
          created_at: string
          fee: number
          filled_size: number
          id: string
          idempotency_key: string | null
          price: number | null
          side: string
          size: number
          status: string
          symbol: string
          trace_id: string | null
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          client_order_id: string
          created_at?: string
          fee?: number
          filled_size?: number
          id?: string
          idempotency_key?: string | null
          price?: number | null
          side: string
          size: number
          status?: string
          symbol?: string
          trace_id?: string | null
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          client_order_id?: string
          created_at?: string
          fee?: number
          filled_size?: number
          id?: string
          idempotency_key?: string | null
          price?: number | null
          side?: string
          size?: number
          status?: string
          symbol?: string
          trace_id?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "test_users"
            referencedColumns: ["id"]
          },
        ]
      }
      request_log: {
        Row: {
          created_at: string
          duration_ms: number | null
          id: string
          method: string
          request_body: Json | null
          response_snippet: Json | null
          status_code: number | null
          step_name: string | null
          trace_id: string
          url: string
        }
        Insert: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          method: string
          request_body?: Json | null
          response_snippet?: Json | null
          status_code?: number | null
          step_name?: string | null
          trace_id: string
          url: string
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          id?: string
          method?: string
          request_body?: Json | null
          response_snippet?: Json | null
          status_code?: number | null
          step_name?: string | null
          trace_id?: string
          url?: string
        }
        Relationships: []
      }
      state_snapshots: {
        Row: {
          balances: Json | null
          created_at: string
          id: string
          orderbook: Json | null
          orders: Json | null
          positions: Json | null
          snapshot_type: string
          step_name: string | null
          trace_id: string
        }
        Insert: {
          balances?: Json | null
          created_at?: string
          id?: string
          orderbook?: Json | null
          orders?: Json | null
          positions?: Json | null
          snapshot_type: string
          step_name?: string | null
          trace_id: string
        }
        Update: {
          balances?: Json | null
          created_at?: string
          id?: string
          orderbook?: Json | null
          orders?: Json | null
          positions?: Json | null
          snapshot_type?: string
          step_name?: string | null
          trace_id?: string
        }
        Relationships: []
      }
      test_runs: {
        Row: {
          completed_at: string | null
          duration_ms: number | null
          id: string
          report: Json | null
          scenario_id: string | null
          started_at: string
          status: string
          suite_id: string | null
          trace_id: string
        }
        Insert: {
          completed_at?: string | null
          duration_ms?: number | null
          id?: string
          report?: Json | null
          scenario_id?: string | null
          started_at?: string
          status?: string
          suite_id?: string | null
          trace_id: string
        }
        Update: {
          completed_at?: string | null
          duration_ms?: number | null
          id?: string
          report?: Json | null
          scenario_id?: string | null
          started_at?: string
          status?: string
          suite_id?: string | null
          trace_id?: string
        }
        Relationships: []
      }
      test_users: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
