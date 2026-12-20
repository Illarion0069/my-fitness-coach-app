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
      app_events: {
        Row: {
          anon_id: string
          created_at: string
          device: string | null
          event_type: string
          id: string
          label: string
          path: string | null
          props: NonNullable<Json>
          referrer: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anon_id: string
          created_at?: string
          device?: string | null
          event_type: string
          id?: string
          label: string
          path?: string | null
          props?: NonNullable<Json>
          referrer?: string | null
          user_id?: string | null
        }
        Update: {
          anon_id?: string
          created_at?: string
          device?: string | null
          event_type?: string
          id?: string
          label?: string
          path?: string | null
          props?: NonNullable<Json>
          referrer?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      body_measurements: {
        Row: {
          chest_cm: number | null
          created_at: string
          hips_cm: number | null
          id: string
          left_arm_cm: number | null
          left_leg_cm: number | null
          measured_at: string
          notes: string | null
          right_arm_cm: number | null
          right_leg_cm: number | null
          trainer_user_id: string
          updated_at: string
          user_id: string
          waist_cm: number | null
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          chest_cm?: number | null
          created_at?: string
          hips_cm?: number | null
          id?: string
          left_arm_cm?: number | null
          left_leg_cm?: number | null
          measured_at?: string
          notes?: string | null
          right_arm_cm?: number | null
          right_leg_cm?: number | null
          trainer_user_id: string
          updated_at?: string
          user_id: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Update: {
          chest_cm?: number | null
          created_at?: string
          hips_cm?: number | null
          id?: string
          left_arm_cm?: number | null
          left_leg_cm?: number | null
          measured_at?: string
          notes?: string | null
          right_arm_cm?: number | null
          right_leg_cm?: number | null
          trainer_user_id?: string
          updated_at?: string
          user_id?: string
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      calendar_feed_tokens: {
        Row: {
          created_at: string
          token: string
          trainer_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          token?: string
          trainer_user_id: string
        }
        Update: {
          created_at?: string
          token?: string
          trainer_user_id?: string
        }
        Relationships: []
      }
      client_achievements: {
        Row: {
          achievement_key: string
          achievement_type: string
          celebrated: boolean
          description_en: string
          description_ru: string
          earned_at: string
          icon: string
          id: string
          title_en: string
          title_ru: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_key: string
          achievement_type: string
          celebrated?: boolean
          description_en: string
          description_ru: string
          earned_at?: string
          icon?: string
          id?: string
          title_en: string
          title_ru: string
          user_id: string
        }
        Update: {
          achievement_key?: string
          achievement_type?: string
          celebrated?: boolean
          description_en?: string
          description_ru?: string
          earned_at?: string
          icon?: string
          id?: string
          title_en?: string
          title_ru?: string
          user_id?: string
        }
        Relationships: []
      }
      client_errors: {
        Row: {
          breadcrumbs: string | null
          created_at: string
          fingerprint: string
          id: string
          level: string
          message: string
          occurred_at: string
          online: boolean
          release: string | null
          route: string | null
          source: string
          stack: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
          user_name: string | null
          user_visible: boolean
          viewport: string | null
        }
        ComputedFields: never
        Insert: {
          breadcrumbs?: string | null
          created_at?: string
          fingerprint: string
          id?: string
          level?: string
          message: string
          occurred_at?: string
          online?: boolean
          release?: string | null
          route?: string | null
          source?: string
          stack?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
          user_visible?: boolean
          viewport?: string | null
        }
        Update: {
          breadcrumbs?: string | null
          created_at?: string
          fingerprint?: string
          id?: string
          level?: string
          message?: string
          occurred_at?: string
          online?: boolean
          release?: string | null
          route?: string | null
          source?: string
          stack?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
          user_visible?: boolean
          viewport?: string | null
        }
        Relationships: []
      }
      client_packages: {
        Row: {
          activated_at: string | null
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          notes: string | null
          package_name: string
          package_type: string
          price_paid: number | null
          purchased_at: string
          total_sessions: number
          updated_at: string
          used_sessions: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          package_name: string
          package_type?: string
          price_paid?: number | null
          purchased_at?: string
          total_sessions: number
          updated_at?: string
          used_sessions?: number
          user_id: string
        }
        Update: {
          activated_at?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          package_name?: string
          package_type?: string
          price_paid?: number | null
          purchased_at?: string
          total_sessions?: number
          updated_at?: string
          used_sessions?: number
          user_id?: string
        }
        Relationships: []
      }
      client_progress_photos: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          photo_type: string
          photo_url: string
          taken_at: string
          trainer_user_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          photo_type: string
          photo_url: string
          taken_at?: string
          trainer_user_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          photo_type?: string
          photo_url?: string
          taken_at?: string
          trainer_user_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      direct_messages: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_type: string | null
          body: string
          client_user_id: string
          created_at: string
          id: string
          is_guest: boolean
          is_system: boolean
          read_at: string | null
          sender_user_id: string
          trainer_tg_message_id: number | null
          trainer_user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          body: string
          client_user_id: string
          created_at?: string
          id?: string
          is_guest?: boolean
          is_system?: boolean
          read_at?: string | null
          sender_user_id: string
          trainer_tg_message_id?: number | null
          trainer_user_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_type?: string | null
          body?: string
          client_user_id?: string
          created_at?: string
          id?: string
          is_guest?: boolean
          is_system?: boolean
          read_at?: string | null
          sender_user_id?: string
          trainer_tg_message_id?: number | null
          trainer_user_id?: string
        }
        Relationships: []
      }
      email_verification_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          email: string
          expires_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          email: string
          expires_at: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          email?: string
          expires_at?: string
          user_id?: string
        }
        Relationships: []
      }
      flow_course_leads: {
        Row: {
          created_at: string
          email: string
          fitness_level: string | null
          id: string
          injuries_limitations: string | null
          main_goal: string | null
          name: string
          preferred_language: string | null
          referral_source: string | null
          selected_package: string
          status: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          fitness_level?: string | null
          id?: string
          injuries_limitations?: string | null
          main_goal?: string | null
          name: string
          preferred_language?: string | null
          referral_source?: string | null
          selected_package: string
          status?: string
          whatsapp?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          fitness_level?: string | null
          id?: string
          injuries_limitations?: string | null
          main_goal?: string | null
          name?: string
          preferred_language?: string | null
          referral_source?: string | null
          selected_package?: string
          status?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      food_photos: {
        Row: {
          created_at: string
          id: string
          log_date: string
          meal_note: string | null
          meal_time: string | null
          meal_type: string
          photo_url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          log_date?: string
          meal_note?: string | null
          meal_time?: string | null
          meal_type?: string
          photo_url: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          log_date?: string
          meal_note?: string | null
          meal_time?: string | null
          meal_type?: string
          photo_url?: string
          user_id?: string
        }
        Relationships: []
      }
      gbp_settings: {
        Row: {
          checklist: NonNullable<Json>
          created_at: string
          fields: NonNullable<Json>
          id: string
          trainer_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          trainer_user_id: string
          updated_at?: string
        }
        Update: {
          checklist?: NonNullable<Json>
          created_at?: string
          fields?: NonNullable<Json>
          id?: string
          trainer_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      guest_bookings: {
        Row: {
          created_at: string
          guest_email: string | null
          guest_lang: string | null
          guest_name: string
          guest_phone: string
          id: string
          notes: string | null
          session_date: string
          session_time: string | null
          status: string
          trainer_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guest_email?: string | null
          guest_lang?: string | null
          guest_name: string
          guest_phone: string
          id?: string
          notes?: string | null
          session_date: string
          session_time?: string | null
          status?: string
          trainer_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          guest_email?: string | null
          guest_lang?: string | null
          guest_name?: string
          guest_phone?: string
          id?: string
          notes?: string | null
          session_date?: string
          session_time?: string | null
          status?: string
          trainer_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      guest_chats: {
        Row: {
          closed_at: string | null
          created_at: string
          guest_name: string
          id: string
          token_hash: string
          trainer_user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          guest_name: string
          id?: string
          token_hash: string
          trainer_user_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          guest_name?: string
          id?: string
          token_hash?: string
          trainer_user_id?: string
        }
        Relationships: []
      }
      nutrition_logs: {
        Row: {
          ai_analysis: Json | null
          ai_analysis_count: number
          ai_analyzed_at: string | null
          ai_feedback: string | null
          ai_score: number | null
          alcohol_ml: number
          coffee_cups: number
          created_at: string
          id: string
          log_date: string
          manual_entries: Json | null
          notes: string | null
          report_marked_at: string | null
          report_pending: boolean
          report_sent_at: string | null
          tea_cups: number
          trainer_override_note: string | null
          trainer_override_score: number | null
          updated_at: string
          user_id: string
          water_ml: number
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: Json | null
          ai_analysis_count?: number
          ai_analyzed_at?: string | null
          ai_feedback?: string | null
          ai_score?: number | null
          alcohol_ml?: number
          coffee_cups?: number
          created_at?: string
          id?: string
          log_date?: string
          manual_entries?: Json | null
          notes?: string | null
          report_marked_at?: string | null
          report_pending?: boolean
          report_sent_at?: string | null
          tea_cups?: number
          trainer_override_note?: string | null
          trainer_override_score?: number | null
          updated_at?: string
          user_id: string
          water_ml?: number
        }
        Update: {
          ai_analysis?: Json | null
          ai_analysis_count?: number
          ai_analyzed_at?: string | null
          ai_feedback?: string | null
          ai_score?: number | null
          alcohol_ml?: number
          coffee_cups?: number
          created_at?: string
          id?: string
          log_date?: string
          manual_entries?: Json | null
          notes?: string | null
          report_marked_at?: string | null
          report_pending?: boolean
          report_sent_at?: string | null
          tea_cups?: number
          trainer_override_note?: string | null
          trainer_override_score?: number | null
          updated_at?: string
          user_id?: string
          water_ml?: number
        }
        Relationships: []
      }
      password_reset_attempts: {
        Row: {
          created_at: string
          error_code: string | null
          id: string
          identifier: string
          ip: string | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_code?: string | null
          id?: string
          identifier: string
          ip?: string | null
          success?: boolean
        }
        Update: {
          created_at?: string
          error_code?: string | null
          id?: string
          identifier?: string
          ip?: string | null
          success?: boolean
        }
        Relationships: []
      }
      password_reset_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          phone: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          id?: string
          phone: string
          used?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          used?: boolean
        }
        Relationships: []
      }
      password_reset_confirmations: {
        Row: {
          created_at: string
          expires_at: string
          login: string
          telegram_chat_id: string
          token: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          login: string
          telegram_chat_id: string
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          login?: string
          telegram_chat_id?: string
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pending_notifications: {
        Row: {
          action_type: string
          client_user_id: string
          created_at: string | null
          details: string
          details_en: string | null
          details_ru: string | null
          id: string
          is_sent: boolean | null
          trainer_user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          client_user_id: string
          created_at?: string | null
          details: string
          details_en?: string | null
          details_ru?: string | null
          id?: string
          is_sent?: boolean | null
          trainer_user_id: string
        }
        Update: {
          action_type?: string
          client_user_id?: string
          created_at?: string | null
          details?: string
          details_en?: string | null
          details_ru?: string | null
          id?: string
          is_sent?: boolean | null
          trainer_user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          archive_reason: string | null
          archived_at: string | null
          avatar_url: string | null
          birth_date: string | null
          calorie_goal_auto: boolean
          created_at: string
          daily_calorie_goal: number | null
          email: string
          full_name: string
          gender: string | null
          height_cm: number | null
          id: string
          nutrition_goal: string
          phone: string
          preferred_language: string | null
          reactivation_sent_at: string | null
          signup_notified_at: string | null
          telegram_chat_id: string | null
          telegram_link_code: string | null
          trainer_user_id: string | null
          updated_at: string
          user_id: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          archive_reason?: string | null
          archived_at?: string | null
          avatar_url?: string | null
          birth_date?: string | null
          calorie_goal_auto?: boolean
          created_at?: string
          daily_calorie_goal?: number | null
          email: string
          full_name: string
          gender?: string | null
          height_cm?: number | null
          id?: string
          nutrition_goal?: string
          phone: string
          preferred_language?: string | null
          reactivation_sent_at?: string | null
          signup_notified_at?: string | null
          telegram_chat_id?: string | null
          telegram_link_code?: string | null
          trainer_user_id?: string | null
          updated_at?: string
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          archive_reason?: string | null
          archived_at?: string | null
          avatar_url?: string | null
          birth_date?: string | null
          calorie_goal_auto?: boolean
          created_at?: string
          daily_calorie_goal?: number | null
          email?: string
          full_name?: string
          gender?: string | null
          height_cm?: number | null
          id?: string
          nutrition_goal?: string
          phone?: string
          preferred_language?: string | null
          reactivation_sent_at?: string | null
          signup_notified_at?: string | null
          telegram_chat_id?: string | null
          telegram_link_code?: string | null
          trainer_user_id?: string | null
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      scheduled_sessions: {
        Row: {
          created_at: string
          deducted_at: string | null
          duration_minutes: number
          id: string
          is_deducted: boolean
          is_recurring: boolean
          notes: string | null
          package_id: string | null
          recurrence_day: number | null
          recurrence_end_date: string | null
          recurrence_time: string | null
          recurring_exceptions: string[]
          session_date: string
          session_time: string | null
          trainer_user_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deducted_at?: string | null
          duration_minutes?: number
          id?: string
          is_deducted?: boolean
          is_recurring?: boolean
          notes?: string | null
          package_id?: string | null
          recurrence_day?: number | null
          recurrence_end_date?: string | null
          recurrence_time?: string | null
          recurring_exceptions?: string[]
          session_date: string
          session_time?: string | null
          trainer_user_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deducted_at?: string | null
          duration_minutes?: number
          id?: string
          is_deducted?: boolean
          is_recurring?: boolean
          notes?: string | null
          package_id?: string | null
          recurrence_day?: number | null
          recurrence_end_date?: string | null
          recurrence_time?: string | null
          recurring_exceptions?: string[]
          session_date?: string
          session_time?: string | null
          trainer_user_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          detail: string | null
          id: string
          ip: string | null
          kind: string
          meta: NonNullable<Json>
          route: string | null
          severity: string
          user_agent: string | null
          user_id: string | null
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          id?: string
          ip?: string | null
          kind: string
          meta?: NonNullable<Json>
          route?: string | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          id?: string
          ip?: string | null
          kind?: string
          meta?: NonNullable<Json>
          route?: string | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: []
      }
      session_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          idempotency_key: string | null
          package_id: string
          reason: string
          session_id: string | null
          used_after: number
          used_before: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          idempotency_key?: string | null
          package_id: string
          reason: string
          session_id?: string | null
          used_after: number
          used_before: number
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          idempotency_key?: string | null
          package_id?: string
          reason?: string
          session_id?: string | null
          used_after?: number
          used_before?: number
          user_id?: string
        }
        Relationships: []
      }
      telegram_link_attempts: {
        Row: {
          chat_id: string
          created_at: string
          id: string
          ip: string | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          created_at?: string
          id?: string
          ip?: string | null
          success?: boolean
        }
        Update: {
          chat_id?: string
          created_at?: string
          id?: string
          ip?: string | null
          success?: boolean
        }
        Relationships: []
      }
      test_results: {
        Row: {
          answers: number[]
          created_at: string
          health_max: number
          health_score: number
          id: string
          nutrition_max: number
          nutrition_score: number
          overall_percentage: number
          test_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: number[]
          created_at?: string
          health_max: number
          health_score: number
          id?: string
          nutrition_max: number
          nutrition_score: number
          overall_percentage: number
          test_type?: string
          user_id: string
        }
        Update: {
          answers?: number[]
          created_at?: string
          health_max?: number
          health_score?: number
          id?: string
          nutrition_max?: number
          nutrition_score?: number
          overall_percentage?: number
          test_type?: string
          user_id?: string
        }
        Relationships: []
      }
      trainer_blocks: {
        Row: {
          block_date: string | null
          block_time: string
          block_type: string
          created_at: string
          duration_minutes: number
          id: string
          is_recurring: boolean
          linked_session_id: string | null
          recurrence_day: number | null
          recurring_exceptions: string[]
          title: string | null
          trainer_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          block_date?: string | null
          block_time: string
          block_type?: string
          created_at?: string
          duration_minutes?: number
          id?: string
          is_recurring?: boolean
          linked_session_id?: string | null
          recurrence_day?: number | null
          recurring_exceptions?: string[]
          title?: string | null
          trainer_user_id: string
          updated_at?: string
        }
        Update: {
          block_date?: string | null
          block_time?: string
          block_type?: string
          created_at?: string
          duration_minutes?: number
          id?: string
          is_recurring?: boolean
          linked_session_id?: string | null
          recurrence_day?: number | null
          recurring_exceptions?: string[]
          title?: string | null
          trainer_user_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_blocks_linked_session_id_fkey"
            columns: ["linked_session_id"]
            isOneToOne: false
            referencedRelation: "scheduled_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      trainer_client_order: {
        Row: {
          client_order: string[]
          id: string
          trainer_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_order?: string[]
          id?: string
          trainer_user_id: string
          updated_at?: string
        }
        Update: {
          client_order?: string[]
          id?: string
          trainer_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      trainer_expenses: {
        Row: {
          amount: number
          created_at: string
          expense_date: string
          id: string
          title: string
          trainer_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          expense_date: string
          id?: string
          title: string
          trainer_user_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          expense_date?: string
          id?: string
          title?: string
          trainer_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      trainer_working_hours: {
        Row: {
          blocked_dates: string[] | null
          created_at: string
          days_off: number[]
          id: string
          trainer_user_id: string
          updated_at: string
          work_end_hour: number
          work_start_hour: number
        }
        ComputedFields: never
        Insert: {
          blocked_dates?: string[] | null
          created_at?: string
          days_off?: number[]
          id?: string
          trainer_user_id: string
          updated_at?: string
          work_end_hour?: number
          work_start_hour?: number
        }
        Update: {
          blocked_dates?: string[] | null
          created_at?: string
          days_off?: number[]
          id?: string
          trainer_user_id?: string
          updated_at?: string
          work_end_hour?: number
          work_start_hour?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whoop_metrics: {
        Row: {
          avg_heart_rate: number | null
          calories: number | null
          created_at: string
          hrv: number | null
          id: string
          max_heart_rate: number | null
          metric_date: string
          raw_data: Json | null
          recovery_score: number | null
          resting_heart_rate: number | null
          sleep_duration_minutes: number | null
          strain: number | null
          updated_at: string
          user_id: string
          workout_count: number | null
        }
        ComputedFields: never
        Insert: {
          avg_heart_rate?: number | null
          calories?: number | null
          created_at?: string
          hrv?: number | null
          id?: string
          max_heart_rate?: number | null
          metric_date: string
          raw_data?: Json | null
          recovery_score?: number | null
          resting_heart_rate?: number | null
          sleep_duration_minutes?: number | null
          strain?: number | null
          updated_at?: string
          user_id: string
          workout_count?: number | null
        }
        Update: {
          avg_heart_rate?: number | null
          calories?: number | null
          created_at?: string
          hrv?: number | null
          id?: string
          max_heart_rate?: number | null
          metric_date?: string
          raw_data?: Json | null
          recovery_score?: number | null
          resting_heart_rate?: number | null
          sleep_duration_minutes?: number | null
          strain?: number | null
          updated_at?: string
          user_id?: string
          workout_count?: number | null
        }
        Relationships: []
      }
      whoop_tokens: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string
          id: string
          refresh_token: string | null
          scopes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          expires_at: string
          id?: string
          refresh_token?: string | null
          scopes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string
          id?: string
          refresh_token?: string | null
          scopes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_password_reset_data: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      compute_calorie_goal: {
        Args: {
          _birth_date: string
          _gender: string
          _height_cm: number
          _nutrition_goal: string
          _weight_kg: number
        }
        Returns: number
      }
      get_public_blocked_dates: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_trainer_blocked_dates: {
        Args: { _trainer: string }
        Returns: string[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_my_client: { Args: { _client_user_id: string }; Returns: boolean }
      latest_weight_kg: { Args: { _user_id: string }; Returns: number }
      mark_direct_messages_read: {
        Args: { _client_user_id: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "trainer" | "client"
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
    Enums: {
      app_role: ["admin", "trainer", "client"],
    },
  },
} as const
