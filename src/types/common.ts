export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  page?: number;
  page_size?: number;
  results: T[];
}

export interface ApiErrorEnvelope {
  error?: string;
  detail?: string;
  code?: string;
  active_orders_count?: number;
  active_count?: number;
  attempts_remaining?: number;
  max_items_per_order?: number;
  allowed_limit?: number;
  limit?: number;
  errors?: Record<string, unknown>;
  details?: unknown;
}
