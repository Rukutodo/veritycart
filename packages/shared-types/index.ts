export type SourceType = 'url' | 'screenshot' | 'dom' | 'android_share';
export type Severity = 'low' | 'medium' | 'high';
export type SourceLayer = 'forensics' | 'tfidf' | 'distilbert' | 'opencv';

export interface User {
  id: number;
  email: string;
  full_name: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Finding {
  id: number;
  category: string;
  severity: Severity;
  confidence: number;
  trigger_type: string;
  evidence_text: string;
  explanation: string;
  advice: string;
  bbox: { x1: number; y1: number; x2: number; y2: number } | null;
  source_layer: SourceLayer;
}

export interface ReloadDiff {
  timers_load_1: string[];
  timers_load_2: string[];
  stocks_load_1: string[];
  stocks_load_2: string[];
  timer_reset_detected: boolean;
  stock_randomized_detected: boolean;
  timer_before?: string;
  timer_after?: string;
  stock_before?: string;
  stock_after?: string;
}

export interface ScanReport {
  id: number;
  source_type: SourceType;
  url: string | null;
  domain: string;
  risk_score: number;
  verdict: string;
  original_image_url: string | null;
  annotated_image_url: string | null;
  reload_diff: ReloadDiff | null;
  created_at: string;
  findings: Finding[];
  finding_count?: number;
  ml_enabled?: boolean;
}

export interface DashboardSummary {
  total_scans: number;
  avg_risk_score: number;
  high_risk_scans: number;
  total_findings: number;
  unread_notifications: number;
  by_category: { category: string; count: number }[];
  top_domains: { domain: string; scan_count: number; avg_risk: number }[];
  recent_scans: ScanReport[];
}

export interface WatchItem {
  id: number;
  url: string;
  domain: string;
  last_stock_text: string | null;
  last_price: number | null;
  unchanged_streak_count: number;
  last_checked_at: string | null;
  created_at: string;
}

export interface AppNotification {
  id: number;
  scan_id: number | null;
  title: string;
  message: string;
  severity: 'info' | Severity;
  is_read: number;
  created_at: string;
}

export interface ModelMetrics {
  available: boolean;
  model_name?: string;
  dataset_version?: string;
  train_seconds?: number;
  avg_inference_ms?: number;
  message?: string;
  binary?: {
    best_C: number;
    val: { accuracy: number; precision: number; recall: number; f1: number; roc_auc: number };
    golden_eval: { accuracy: number; precision: number; recall: number; f1: number; roc_auc: number };
    golden_hard_negatives?: { correct: number; total: number; accuracy: number };
  };
  multiclass?: {
    supported_classes: string[];
    val: { accuracy: number; macro_f1: number; weighted_f1: number };
    golden_eval: { accuracy: number; macro_f1: number; weighted_f1: number };
  };
}
