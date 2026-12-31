export interface Project {
  id: number;
  name: string;
  client_name: string;
  client_details: string;
  hourly_rate: number;
  currency: string;
  color: string;
  is_active: boolean;
  created_at: string;
}

export interface Session {
  id: number;
  project_id: number;
  start_time: string;
  end_time: string | null;
  duration_seconds: number;
  notes: string;
  is_manual: boolean;
}

export interface Settings {
  freelancer_name: string;
  company_name: string;
  vat_number: string;
  address: string;
  default_currency: string;
  invoice_prefix: string;
}

export interface ActiveTimer {
  projectId: number;
  sessionId: number;
  startTime: Date;
}

