export interface ConsumerStrikeDto {
  user_id: string;
  name: string;
  email?: string | null;
  id_number: string;
  role?: 'STUDENT' | 'TEACHER' | string;
  strike_count: number;
  suspended_until: string | null;
  last_strike_at?: string | null;
}

export interface ListStrikesQuery {
  q?: string;
  suspended_only?: boolean;
  page?: number;
}

export interface ResetStrikesRequest {
  reason: string;
}

export interface ResetStrikesResponse {
  user_id: string;
  strike_count: number;
  suspended_until: string | null;
}
