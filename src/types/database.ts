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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string
          changes: Json | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          user_id: string | null
        }
        Insert: {
          action: string
          changes?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          changes?: Json | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          client_logged_id: string | null
          created_at: string
          id: string
          logged_at: string
          logged_by: string | null
          session_id: string
          student_id: string
          sync_source: Database["public"]["Enums"]["attendance_source"]
        }
        Insert: {
          client_logged_id?: string | null
          created_at?: string
          id?: string
          logged_at?: string
          logged_by?: string | null
          session_id: string
          student_id: string
          sync_source?: Database["public"]["Enums"]["attendance_source"]
        }
        Update: {
          client_logged_id?: string | null
          created_at?: string
          id?: string
          logged_at?: string
          logged_by?: string | null
          session_id?: string
          student_id?: string
          sync_source?: Database["public"]["Enums"]["attendance_source"]
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_logged_by_fkey"
            columns: ["logged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "feeding_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_session_attendance_summary"
            referencedColumns: ["session_id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_cycle_nutrition_progress"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_student_eligibility"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["id"]
          },
        ]
      }
      feeding_cycles: {
        Row: {
          created_at: string
          end_date: string
          id: string
          name: string
          school_year_id: string
          start_date: string
          status: Database["public"]["Enums"]["cycle_status"]
          target_days: number
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          name: string
          school_year_id: string
          start_date: string
          status?: Database["public"]["Enums"]["cycle_status"]
          target_days?: number
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          name?: string
          school_year_id?: string
          start_date?: string
          status?: Database["public"]["Enums"]["cycle_status"]
          target_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "feeding_cycles_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feeding_cycles_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["school_year_id"]
          },
        ]
      }
      feeding_sessions: {
        Row: {
          created_at: string
          created_by: string | null
          cycle_id: string
          id: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          menu: string
          notes: string | null
          session_date: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          cycle_id: string
          id?: string
          meal_type?: Database["public"]["Enums"]["meal_type"]
          menu: string
          notes?: string | null
          session_date: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          id?: string
          meal_type?: Database["public"]["Enums"]["meal_type"]
          menu?: string
          notes?: string | null
          session_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "feeding_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feeding_sessions_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "feeding_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_levels: {
        Row: {
          id: number
          name: string
          order_index: number
        }
        Insert: {
          id: number
          name: string
          order_index: number
        }
        Update: {
          id?: number
          name?: string
          order_index?: number
        }
        Relationships: []
      }
      health_records: {
        Row: {
          age_in_months: number
          assessment_phase: Database["public"]["Enums"]["assessment_phase"]
          bmi: number | null
          created_at: string
          height_cm: number
          id: string
          measured_by: string | null
          measurement_date: string
          notes: string | null
          nutritional_status: Database["public"]["Enums"]["nutritional_status"]
          student_id: string
          weight_kg: number
        }
        Insert: {
          age_in_months: number
          assessment_phase?: Database["public"]["Enums"]["assessment_phase"]
          bmi?: number | null
          created_at?: string
          height_cm: number
          id?: string
          measured_by?: string | null
          measurement_date?: string
          notes?: string | null
          nutritional_status: Database["public"]["Enums"]["nutritional_status"]
          student_id: string
          weight_kg: number
        }
        Update: {
          age_in_months?: number
          assessment_phase?: Database["public"]["Enums"]["assessment_phase"]
          bmi?: number | null
          created_at?: string
          height_cm?: number
          id?: string
          measured_by?: string | null
          measurement_date?: string
          notes?: string | null
          nutritional_status?: Database["public"]["Enums"]["nutritional_status"]
          student_id?: string
          weight_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "health_records_measured_by_fkey"
            columns: ["measured_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_cycle_nutrition_progress"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_student_eligibility"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      inventory_items: {
        Row: {
          category_id: string | null
          created_at: string
          current_stock: number
          id: string
          is_active: boolean
          minimum_threshold: number
          name: string
          unit: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          current_stock?: number
          id?: string
          is_active?: boolean
          minimum_threshold?: number
          name: string
          unit: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          current_stock?: number
          id?: string
          is_active?: boolean
          minimum_threshold?: number
          name?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          reference_id: string | null
          reference_type: string | null
          severity: Database["public"]["Enums"]["notification_severity"]
          title: string
          type: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          reference_id?: string | null
          reference_type?: string | null
          severity?: Database["public"]["Enums"]["notification_severity"]
          title: string
          type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          reference_id?: string | null
          reference_type?: string | null
          severity?: Database["public"]["Enums"]["notification_severity"]
          title?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      school_years: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_current: boolean
          name: string
          start_date: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_current?: boolean
          name: string
          start_date: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_current?: boolean
          name?: string
          start_date?: string
        }
        Relationships: []
      }
      sections: {
        Row: {
          adviser_id: string | null
          created_at: string
          grade_level_id: number
          id: string
          name: string
          school_year_id: string
        }
        Insert: {
          adviser_id?: string | null
          created_at?: string
          grade_level_id: number
          id?: string
          name: string
          school_year_id: string
        }
        Update: {
          adviser_id?: string | null
          created_at?: string
          grade_level_id?: number
          id?: string
          name?: string
          school_year_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_adviser_id_fkey"
            columns: ["adviser_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sections_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sections_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["grade_level_id"]
          },
          {
            foreignKeyName: "sections_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "school_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sections_school_year_id_fkey"
            columns: ["school_year_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["school_year_id"]
          },
        ]
      }
      session_consumption: {
        Row: {
          created_at: string
          id: string
          item_id: string
          quantity_used: number
          session_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          quantity_used: number
          session_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          quantity_used?: number
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_consumption_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_consumption_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_consumption_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "feeding_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_consumption_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "v_session_attendance_summary"
            referencedColumns: ["session_id"]
          },
        ]
      }
      stock_deliveries: {
        Row: {
          created_at: string
          delivery_date: string
          id: string
          notes: string | null
          received_by: string | null
          reference_number: string | null
          supplier: string | null
        }
        Insert: {
          created_at?: string
          delivery_date?: string
          id?: string
          notes?: string | null
          received_by?: string | null
          reference_number?: string | null
          supplier?: string | null
        }
        Update: {
          created_at?: string
          delivery_date?: string
          id?: string
          notes?: string | null
          received_by?: string | null
          reference_number?: string | null
          supplier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_deliveries_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_delivery_items: {
        Row: {
          delivery_id: string
          expiry_date: string | null
          id: string
          item_id: string
          quantity: number
          unit_cost: number | null
        }
        Insert: {
          delivery_id: string
          expiry_date?: string | null
          id?: string
          item_id: string
          quantity: number
          unit_cost?: number | null
        }
        Update: {
          delivery_id?: string
          expiry_date?: string | null
          id?: string
          item_id?: string
          quantity?: number
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_delivery_items_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "stock_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_delivery_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_delivery_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_status"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          item_id: string
          movement_type: Database["public"]["Enums"]["movement_type"]
          notes: string | null
          quantity: number
          reference_id: string | null
          reference_type: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id: string
          movement_type: Database["public"]["Enums"]["movement_type"]
          notes?: string | null
          quantity: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          item_id?: string
          movement_type?: Database["public"]["Enums"]["movement_type"]
          notes?: string | null
          quantity?: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_status"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          birthdate: string
          created_at: string
          enrolled_at: string
          first_name: string
          guardian_contact: string | null
          guardian_name: string | null
          id: string
          is_4ps_beneficiary: boolean
          last_name: string
          lrn: string
          middle_name: string | null
          notes: string | null
          qr_code: string
          section_id: string | null
          sex: Database["public"]["Enums"]["sex_t"]
          status: Database["public"]["Enums"]["student_status"]
          suffix: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          birthdate: string
          created_at?: string
          enrolled_at?: string
          first_name: string
          guardian_contact?: string | null
          guardian_name?: string | null
          id?: string
          is_4ps_beneficiary?: boolean
          last_name: string
          lrn: string
          middle_name?: string | null
          notes?: string | null
          qr_code: string
          section_id?: string | null
          sex: Database["public"]["Enums"]["sex_t"]
          status?: Database["public"]["Enums"]["student_status"]
          suffix?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          birthdate?: string
          created_at?: string
          enrolled_at?: string
          first_name?: string
          guardian_contact?: string | null
          guardian_name?: string | null
          id?: string
          is_4ps_beneficiary?: boolean
          last_name?: string
          lrn?: string
          middle_name?: string | null
          notes?: string | null
          qr_code?: string
          section_id?: string | null
          sex?: Database["public"]["Enums"]["sex_t"]
          status?: Database["public"]["Enums"]["student_status"]
          suffix?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["section_id"]
          },
        ]
      }
    }
    Views: {
      v_cycle_nutrition_progress: {
        Row: {
          first_name: string | null
          last_name: string | null
          lrn: string | null
          mid_bmi: number | null
          mid_status: string | null
          post_bmi: number | null
          post_status: string | null
          pre_bmi: number | null
          pre_status: string | null
          section_id: string | null
          student_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["section_id"]
          },
        ]
      }
      v_expiring_stock: {
        Row: {
          category_id: string | null
          days_to_expiry: number | null
          delivery_date: string | null
          delivery_id: string | null
          delivery_item_id: string | null
          expiry_date: string | null
          item_id: string | null
          item_name: string | null
          quantity: number | null
          supplier: string | null
          unit: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_delivery_items_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "stock_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_delivery_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_delivery_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_status"
            referencedColumns: ["id"]
          },
        ]
      }
      v_inventory_status: {
        Row: {
          category: string | null
          current_stock: number | null
          id: string | null
          is_active: boolean | null
          minimum_threshold: number | null
          name: string | null
          stock_status: string | null
          unit: string | null
          updated_at: string | null
        }
        Relationships: []
      }
      v_item_ledger: {
        Row: {
          created_at: string | null
          created_by: string | null
          created_by_name: string | null
          id: string | null
          item_id: string | null
          item_name: string | null
          movement_type: Database["public"]["Enums"]["movement_type"] | null
          notes: string | null
          quantity: number | null
          reference_id: string | null
          reference_type: string | null
          running_balance: number | null
          unit: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "v_inventory_status"
            referencedColumns: ["id"]
          },
        ]
      }
      v_session_attendance_summary: {
        Row: {
          cycle_id: string | null
          enrolled_active: number | null
          meal_type: Database["public"]["Enums"]["meal_type"] | null
          menu: string | null
          session_date: string | null
          session_id: string | null
          students_present: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feeding_sessions_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "feeding_cycles"
            referencedColumns: ["id"]
          },
        ]
      }
      v_student_eligibility: {
        Row: {
          has_baseline: boolean | null
          last_baseline_at: string | null
          lrn: string | null
          student_id: string | null
          total_records: number | null
        }
        Insert: {
          has_baseline?: never
          last_baseline_at?: never
          lrn?: string | null
          student_id?: string | null
          total_records?: never
        }
        Update: {
          has_baseline?: never
          last_baseline_at?: never
          lrn?: string | null
          student_id?: string | null
          total_records?: never
        }
        Relationships: []
      }
      v_student_latest_health: {
        Row: {
          age_in_months: number | null
          assessment_phase:
            | Database["public"]["Enums"]["assessment_phase"]
            | null
          bmi: number | null
          first_name: string | null
          height_cm: number | null
          last_name: string | null
          lrn: string | null
          measurement_date: string | null
          nutritional_status:
            | Database["public"]["Enums"]["nutritional_status"]
            | null
          section_id: string | null
          sex: Database["public"]["Enums"]["sex_t"] | null
          student_id: string | null
          weight_kg: number | null
        }
        Relationships: [
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_cycle_nutrition_progress"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_student_eligibility"
            referencedColumns: ["student_id"]
          },
          {
            foreignKeyName: "health_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "v_student_with_section"
            referencedColumns: ["section_id"]
          },
        ]
      }
      v_student_with_section: {
        Row: {
          address: string | null
          adviser_id: string | null
          adviser_name: string | null
          birthdate: string | null
          created_at: string | null
          enrolled_at: string | null
          first_name: string | null
          grade_level_id: number | null
          grade_level_name: string | null
          grade_order: number | null
          guardian_contact: string | null
          guardian_name: string | null
          id: string | null
          is_4ps_beneficiary: boolean | null
          last_name: string | null
          lrn: string | null
          middle_name: string | null
          notes: string | null
          qr_code: string | null
          school_year_id: string | null
          school_year_name: string | null
          section_id: string | null
          section_name: string | null
          sex: Database["public"]["Enums"]["sex_t"] | null
          status: Database["public"]["Enums"]["student_status"] | null
          suffix: string | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sections_adviser_id_fkey"
            columns: ["adviser_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_create_user: {
        Args: {
          p_email: string
          p_full_name: string
          p_role: Database["public"]["Enums"]["user_role"]
        }
        Returns: {
          temp_password: string
          user_id: string
        }[]
      }
      admin_set_user_active: {
        Args: { p_is_active: boolean; p_user_id: string }
        Returns: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      age_in_months: {
        Args: { birthdate: string; on_date?: string }
        Returns: number
      }
      classify_nutritional_status: {
        Args: {
          age_months: number
          bmi: number
          sex: Database["public"]["Enums"]["sex_t"]
        }
        Returns: Database["public"]["Enums"]["nutritional_status"]
      }
      current_user_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      detect_consecutive_absences: {
        Args: { p_as_of?: string; p_cycle_id: string; p_threshold?: number }
        Returns: {
          consecutive_missed: number
          last_attended: string
          student_id: string
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
      is_school_head: { Args: never; Returns: boolean }
      run_absence_check: {
        Args: { p_cycle_id?: string; p_threshold?: number }
        Returns: {
          notified: number
          students: number
        }[]
      }
      run_expiry_check: {
        Args: { p_days?: number }
        Returns: {
          batches: number
          notified: number
        }[]
      }
      student_has_baseline: { Args: { p_student_id: string }; Returns: boolean }
      sync_attendance: {
        Args: { p_records: Json }
        Returns: {
          duplicates: number
          inserted: number
        }[]
      }
    }
    Enums: {
      assessment_phase: "pre_feeding" | "mid_feeding" | "post_feeding"
      attendance_source: "online" | "offline_synced"
      cycle_status: "planned" | "active" | "completed" | "cancelled"
      meal_type: "breakfast" | "lunch" | "snack"
      movement_type:
        | "stock_in"
        | "consumption"
        | "adjustment"
        | "waste"
        | "expired"
      notification_severity: "info" | "warning" | "critical"
      nutritional_status:
        | "severely_wasted"
        | "wasted"
        | "normal"
        | "overweight"
        | "obese"
      sex_t: "male" | "female"
      student_status: "active" | "graduated" | "transferred" | "dropped"
      user_role: "school_head" | "coordinator" | "teacher"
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
    Enums: {
      assessment_phase: ["pre_feeding", "mid_feeding", "post_feeding"],
      attendance_source: ["online", "offline_synced"],
      cycle_status: ["planned", "active", "completed", "cancelled"],
      meal_type: ["breakfast", "lunch", "snack"],
      movement_type: [
        "stock_in",
        "consumption",
        "adjustment",
        "waste",
        "expired",
      ],
      notification_severity: ["info", "warning", "critical"],
      nutritional_status: [
        "severely_wasted",
        "wasted",
        "normal",
        "overweight",
        "obese",
      ],
      sex_t: ["male", "female"],
      student_status: ["active", "graduated", "transferred", "dropped"],
      user_role: ["school_head", "coordinator", "teacher"],
    },
  },
} as const
