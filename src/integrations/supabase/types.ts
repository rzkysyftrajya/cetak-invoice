export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      organizations: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          slug: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          slug: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      organization_memberships: {
        Row: {
          created_at: string;
          id: string;
          organization_id: string;
          role: "owner" | "admin" | "staff";
          status: "active" | "suspended";
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          organization_id: string;
          role: "owner" | "admin" | "staff";
          status?: "active" | "suspended";
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          organization_id?: string;
          role?: "owner" | "admin" | "staff";
          status?: "active" | "suspended";
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      gps_tracking_sessions: {
        Row: {
          consent_at: string | null;
          consent_version: string | null;
          created_at: string;
          created_by: string;
          customer_name: string;
          end_at: string | null;
          id: string;
          notes: string | null;
          organization_id: string;
          start_at: string | null;
          status: "pending" | "active" | "stopped" | "revoked" | "expired";
          token_hash: string;
          updated_at: string;
          vehicle_label: string;
        };
        Insert: {
          consent_at?: string | null;
          consent_version?: string | null;
          created_at?: string;
          created_by: string;
          customer_name: string;
          end_at?: string | null;
          id?: string;
          notes?: string | null;
          organization_id: string;
          start_at?: string | null;
          status?: "pending" | "active" | "stopped" | "revoked" | "expired";
          token_hash: string;
          updated_at?: string;
          vehicle_label: string;
        };
        Update: {
          consent_at?: string | null;
          consent_version?: string | null;
          created_at?: string;
          created_by?: string;
          customer_name?: string;
          end_at?: string | null;
          id?: string;
          notes?: string | null;
          organization_id?: string;
          start_at?: string | null;
          status?: "pending" | "active" | "stopped" | "revoked" | "expired";
          token_hash?: string;
          updated_at?: string;
          vehicle_label?: string;
        };
        Relationships: [
          {
            foreignKeyName: "gps_tracking_sessions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      gps_location_points: {
        Row: {
          accuracy: number;
          id: string;
          latitude: number;
          longitude: number;
          received_at: string;
          session_id: string;
        };
        Insert: {
          accuracy: number;
          id?: string;
          latitude: number;
          longitude: number;
          received_at?: string;
          session_id: string;
        };
        Update: {
          accuracy?: number;
          id?: string;
          latitude?: number;
          longitude?: number;
          received_at?: string;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "gps_location_points_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "gps_tracking_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          address: string | null;
          company_name: string;
          created_at: string;
          created_by: string | null;
          email: string | null;
          id: string;
          phone: string | null;
          pic_name: string | null;
          updated_at: string;
        };
        Insert: {
          address?: string | null;
          company_name: string;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          id?: string;
          phone?: string | null;
          pic_name?: string | null;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          company_name?: string;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          id?: string;
          phone?: string | null;
          pic_name?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      company_settings: {
        Row: {
          address: string;
          bank_accounts: Json;
          company_name: string;
          default_city: string;
          email: string;
          id: number | null;
          invoice_template: "vicky" | "boy" | "toms";
          logo_path: string | null;
          owner_id: string;
          phone: string;
          signature_path: string | null;
          signer_name: string;
          signer_title: string;
          updated_at: string;
        };
        Insert: {
          address?: string;
          bank_accounts?: Json;
          company_name?: string;
          default_city?: string;
          email?: string;
          id?: number;
          invoice_template?: "vicky" | "boy" | "toms";
          logo_path?: string | null;
          owner_id?: string;
          phone?: string;
          signature_path?: string | null;
          signer_name?: string;
          signer_title?: string;
          updated_at?: string;
        };
        Update: {
          address?: string;
          bank_accounts?: Json;
          company_name?: string;
          default_city?: string;
          email?: string;
          id?: number;
          invoice_template?: "vicky" | "boy" | "toms";
          logo_path?: string | null;
          owner_id?: string;
          phone?: string;
          signature_path?: string | null;
          signer_name?: string;
          signer_title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      invoice_items: {
        Row: {
          booking_date: string | null;
          car_type: string;
          created_at: string;
          billing_unit: string;
          days: number;
          id: string;
          invoice_id: string;
          line_total: number;
          plate_number: string | null;
          position: number;
          price_per_day: number;
          quantity: number;
          route: string | null;
          service_date: string | null;
          service_type: string | null;
          vehicle_id: string | null;
        };
        Insert: {
          booking_date: string;
          car_type: string;
          created_at?: string;
          billing_unit?: string;
          days: number;
          id?: string;
          invoice_id: string;
          line_total: number;
          plate_number?: string | null;
          position: number;
          price_per_day: number;
          quantity?: number;
          route?: string | null;
          service_date?: string | null;
          service_type?: string | null;
          vehicle_id?: string | null;
        };
        Update: {
          booking_date?: string | null;
          car_type?: string;
          billing_unit?: string;
          created_at?: string;
          days?: number;
          id?: string;
          invoice_id?: string;
          line_total?: number;
          plate_number?: string | null;
          position?: number;
          price_per_day?: number;
          quantity?: number;
          route?: string | null;
          service_date?: string | null;
          service_type?: string | null;
          vehicle_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_items_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_additional_charges: {
        Row: {
          amount: number;
          created_at: string;
          description: string;
          id: string;
          invoice_id: string;
          position: number;
        };
        Insert: {
          amount: number;
          created_at?: string;
          description: string;
          id?: string;
          invoice_id: string;
          position: number;
        };
        Update: {
          amount?: number;
          created_at?: string;
          description?: string;
          id?: string;
          invoice_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_additional_charges_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          city: string;
          client_address: string | null;
          client_id: string | null;
          client_name: string;
          created_at: string;
          created_by: string | null;
          grand_total: number;
          id: string;
          invoice_date: string;
          invoice_number: string;
          notes: string | null;
          pic_name: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          city?: string;
          client_address?: string | null;
          client_id?: string | null;
          client_name: string;
          created_at?: string;
          created_by?: string | null;
          grand_total?: number;
          id?: string;
          invoice_date: string;
          invoice_number: string;
          notes?: string | null;
          pic_name?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          city?: string;
          client_address?: string | null;
          client_id?: string | null;
          client_name?: string;
          created_at?: string;
          created_by?: string | null;
          grand_total?: number;
          id?: string;
          invoice_date?: string;
          invoice_number?: string;
          notes?: string | null;
          pic_name?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      rental_booking_requests: {
        Row: {
          car_type: string;
          created_at: string;
          created_by: string;
          customer_name: string;
          id: string;
          status: "Baru" | "Diproses" | "Selesai" | "Batal";
          updated_at: string;
          whatsapp: string;
        };
        Insert: {
          car_type: string;
          created_at?: string;
          created_by?: string;
          customer_name: string;
          id?: string;
          status?: "Baru" | "Diproses" | "Selesai" | "Batal";
          updated_at?: string;
          whatsapp: string;
        };
        Update: {
          car_type?: string;
          created_at?: string;
          created_by?: string;
          customer_name?: string;
          id?: string;
          status?: "Baru" | "Diproses" | "Selesai" | "Batal";
          updated_at?: string;
          whatsapp?: string;
        };
        Relationships: [];
      };
      rental_bookings: {
        Row: {
          booking_status: "Booking" | "Berjalan" | "Selesai" | "Dibatalkan" | "No Show";
          car_type: string;
          city: string;
          contract_sale: number | null;
          contract_setor: number | null;
          created_at: string;
          created_by: string | null;
          customer_name: string;
          daily_rate: number;
          delivery_fee: number;
          deposit: number;
          driver_cost: number;
          end_date: string;
          end_time: string | null;
          id: string;
          notes: string | null;
          normal_rate: number | null;
          paid: number;
          partner_name: string | null;
          payment_status: "Belum Bayar" | "DP" | "Lunas" | "Dibatalkan";
          plate_number: string;
          route: string | null;
          rental_mode: "Kalender" | "24jam";
          rental_type:
            | "rent_to_rent_own_to_partner"
            | "rent_to_rent_partner_to_guest"
            | "contract_partner_vehicle"
            | "contract_own_vehicle";
          service: string;
          selling_price: number | null;
          start_date: string;
          start_time: string | null;
          updated_at: string;
          vehicle_id: string | null;
          whatsapp: string | null;
        };
        Insert: {
          booking_status?: "Booking" | "Berjalan" | "Selesai" | "Dibatalkan" | "No Show";
          car_type: string;
          city?: string;
          contract_sale?: number | null;
          contract_setor?: number | null;
          created_at?: string;
          created_by?: string | null;
          customer_name: string;
          daily_rate?: number;
          delivery_fee?: number;
          deposit?: number;
          driver_cost?: number;
          end_date: string;
          end_time?: string | null;
          id?: string;
          notes?: string | null;
          normal_rate?: number | null;
          paid?: number;
          partner_name?: string | null;
          payment_status?: "Belum Bayar" | "DP" | "Lunas" | "Dibatalkan";
          plate_number: string;
          route?: string | null;
          rental_mode?: "Kalender" | "24jam";
          rental_type?:
            | "rent_to_rent_own_to_partner"
            | "rent_to_rent_partner_to_guest"
            | "contract_partner_vehicle"
            | "contract_own_vehicle";
          service?: string;
          selling_price?: number | null;
          start_date: string;
          start_time?: string | null;
          updated_at?: string;
          vehicle_id?: string | null;
          whatsapp?: string | null;
        };
        Update: {
          booking_status?: "Booking" | "Berjalan" | "Selesai" | "Dibatalkan" | "No Show";
          car_type?: string;
          city?: string;
          contract_sale?: number | null;
          contract_setor?: number | null;
          created_at?: string;
          created_by?: string | null;
          customer_name?: string;
          daily_rate?: number;
          delivery_fee?: number;
          deposit?: number;
          driver_cost?: number;
          end_date?: string;
          end_time?: string | null;
          id?: string;
          notes?: string | null;
          normal_rate?: number | null;
          paid?: number;
          partner_name?: string | null;
          payment_status?: "Belum Bayar" | "DP" | "Lunas" | "Dibatalkan";
          plate_number?: string;
          route?: string | null;
          rental_mode?: "Kalender" | "24jam";
          rental_type?:
            | "rent_to_rent_own_to_partner"
            | "rent_to_rent_partner_to_guest"
            | "contract_partner_vehicle"
            | "contract_own_vehicle";
          service?: string;
          selling_price?: number | null;
          start_date?: string;
          start_time?: string | null;
          updated_at?: string;
          vehicle_id?: string | null;
          whatsapp?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "rental_bookings_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      vehicles: {
        Row: {
          brand: string | null;
          car_type: string;
          capacity: number | null;
          color: string | null;
          created_at: string;
          current_km: number;
          default_price: number | null;
          fleet_code: string | null;
          id: string;
          insurance_date: string | null;
          model: string | null;
          plate_number: string;
          status: "Tersedia" | "Disewa" | "Servis" | "Terjual";
          stnk_date: string | null;
          tax_date: string | null;
          transmission: string;
          updated_at: string;
          year: number | null;
          notes: string | null;
        };
        Insert: {
          brand?: string | null;
          car_type: string;
          capacity?: number | null;
          color?: string | null;
          created_at?: string;
          current_km?: number;
          default_price?: number | null;
          fleet_code?: string | null;
          id?: string;
          insurance_date?: string | null;
          model?: string | null;
          plate_number: string;
          status?: "Tersedia" | "Disewa" | "Servis" | "Terjual";
          stnk_date?: string | null;
          tax_date?: string | null;
          transmission?: string;
          updated_at?: string;
          year?: number | null;
          notes?: string | null;
        };
        Update: {
          brand?: string | null;
          car_type?: string;
          capacity?: number | null;
          color?: string | null;
          created_at?: string;
          current_km?: number;
          default_price?: number | null;
          fleet_code?: string | null;
          id?: string;
          insurance_date?: string | null;
          model?: string | null;
          plate_number?: string;
          status?: "Tersedia" | "Disewa" | "Servis" | "Terjual";
          stnk_date?: string | null;
          tax_date?: string | null;
          transmission?: string;
          updated_at?: string;
          year?: number | null;
          notes?: string | null;
        };
        Relationships: [];
      };
      vehicle_sales: {
        Row: {
          buyer_name: string;
          cost_basis: number;
          created_at: string;
          id: string;
          notes: string | null;
          owner_id: string;
          sale_date: string;
          sale_price: number;
          vehicle_id: string;
        };
        Insert: {
          buyer_name: string;
          cost_basis: number;
          created_at?: string;
          id?: string;
          notes?: string | null;
          owner_id?: string;
          sale_date: string;
          sale_price: number;
          vehicle_id: string;
        };
        Update: {
          buyer_name?: string;
          cost_basis?: number;
          created_at?: string;
          id?: string;
          notes?: string | null;
          owner_id?: string;
          sale_date?: string;
          sale_price?: number;
          vehicle_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vehicle_sales_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      gps_accept_consent: {
        Args: { p_consent_version: string; p_token_hash: string };
        Returns: boolean;
      };
      gps_create_session: {
        Args: {
          p_customer_name: string;
          p_notes: string | null;
          p_organization_id: string;
          p_token_hash: string;
          p_vehicle_label: string;
        };
        Returns: string;
      };
      gps_finish_session: {
        Args: { p_session_id: string };
        Returns: boolean;
      };
      gps_get_public_session: {
        Args: { p_token_hash: string };
        Returns: {
          consent_at: string | null;
          customer_name: string;
          end_at: string | null;
          id: string;
          start_at: string | null;
          status: string;
          vehicle_label: string;
        }[];
      };
      gps_is_manager: {
        Args: { p_organization_id: string };
        Returns: boolean;
      };
      gps_record_location: {
        Args: {
          p_accuracy: number;
          p_latitude: number;
          p_longitude: number;
          p_token_hash: string;
        };
        Returns: string;
      };
      gps_revoke_session: {
        Args: { p_session_id: string };
        Returns: boolean;
      };
      gps_stop_session: {
        Args: { p_token_hash: string };
        Returns: boolean;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_staff: { Args: { _user_id: string }; Returns: boolean };
      next_invoice_number: { Args: never; Returns: string };
      save_invoice: { Args: { p: Json }; Returns: string };
    };
    Enums: {
      app_role: "admin" | "staff";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff"],
    },
  },
} as const;
