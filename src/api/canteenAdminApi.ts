import { apiRequest } from '../core/api';
import type {
  CanteenReviewDto,
  CanteenScheduleDto,
  CanteenStaffDto,
  CanteenTaxConfigDto,
  CreateInvProductRequest,
  InvProductDto,
  MarkNoShowResponse,
  PatchCanteenScheduleRequest,
  ProvisionCanteenStaffRequest,
  ProvisionCanteenStaffResponse,
  ReplyReviewRequest,
  StockMovementRequest,
  StockMovementResponse,
  StockTransactionDto,
  UpdateCanteenScheduleRequest,
  UpdateCanteenTaxConfigRequest,
} from '../types/canteenAdmin';
import type { PaginatedResponse } from '../types/common';

export async function listInventoryProducts(
  canteenId: string,
  signal?: AbortSignal,
): Promise<InvProductDto[]> {
  const res = await apiRequest<InvProductDto[] | { results: InvProductDto[] }>(
    `/api/v1/canteens/${canteenId}/inventory/products`,
    { signal },
  );
  return Array.isArray(res) ? res : res.results;
}

export function createInventoryProduct(
  canteenId: string,
  payload: CreateInvProductRequest,
): Promise<InvProductDto> {
  return apiRequest<InvProductDto>(`/api/v1/canteens/${canteenId}/inventory/products`, {
    method: 'POST',
    body: payload,
  });
}

export interface ListInventoryLedgerParams {
  productId?: string;
  page?: number;
  limit?: number;
}

export function listInventoryLedger(
  canteenId: string,
  params: ListInventoryLedgerParams = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<StockTransactionDto>> {
  return apiRequest<PaginatedResponse<StockTransactionDto>>(
    `/api/v1/canteens/${canteenId}/inventory/ledger`,
    {
      query: {
        product_id: params.productId,
        page: params.page ?? 1,
        limit: params.limit ?? 25,
      },
      signal,
    },
  );
}

export function recordStockMovement(
  canteenId: string,
  payload: StockMovementRequest,
): Promise<StockMovementResponse> {
  return apiRequest<StockMovementResponse>(`/api/v1/canteens/${canteenId}/inventory/movements`, {
    method: 'POST',
    body: payload,
  });
}

export async function listCanteenStaff(signal?: AbortSignal): Promise<CanteenStaffDto[]> {
  const res = await apiRequest<CanteenStaffDto[] | { results: CanteenStaffDto[] }>(
    '/api/v1/accounts/staff',
    { signal },
  );
  return Array.isArray(res) ? res : res.results;
}

export function provisionCanteenStaff(
  payload: ProvisionCanteenStaffRequest,
): Promise<ProvisionCanteenStaffResponse> {
  return apiRequest<ProvisionCanteenStaffResponse>('/api/v1/accounts/provision-staff', {
    method: 'POST',
    body: payload,
  });
}

export function getCanteenSchedule(
  canteenId: string,
  signal?: AbortSignal,
): Promise<CanteenScheduleDto> {
  return apiRequest<CanteenScheduleDto>(`/api/v1/canteens/${canteenId}/schedule`, {
    signal,
  });
}

export function updateCanteenSchedule(
  canteenId: string,
  payload: UpdateCanteenScheduleRequest,
): Promise<CanteenScheduleDto> {
  return apiRequest<CanteenScheduleDto>(`/api/v1/canteens/${canteenId}/schedule`, {
    method: 'PUT',
    body: payload,
  });
}

export function patchCanteenSchedule(
  canteenId: string,
  payload: PatchCanteenScheduleRequest,
): Promise<CanteenScheduleDto> {
  return apiRequest<CanteenScheduleDto>(`/api/v1/canteens/${canteenId}/schedule`, {
    method: 'PATCH',
    body: payload,
  });
}

export function getCanteenTaxConfig(
  canteenId: string,
  signal?: AbortSignal,
): Promise<CanteenTaxConfigDto> {
  return apiRequest<CanteenTaxConfigDto>(`/api/v1/canteens/${canteenId}/tax-config`, {
    signal,
  });
}

export function updateCanteenTaxConfig(
  canteenId: string,
  payload: UpdateCanteenTaxConfigRequest,
): Promise<CanteenTaxConfigDto> {
  return apiRequest<CanteenTaxConfigDto>(`/api/v1/canteens/${canteenId}/tax-config`, {
    method: 'PUT',
    body: payload,
  });
}

export async function listCanteenReviews(
  params: { unansweredOnly?: boolean } = {},
  signal?: AbortSignal,
): Promise<CanteenReviewDto[]> {
  const res = await apiRequest<CanteenReviewDto[] | { results: CanteenReviewDto[] }>(
    '/api/v1/reviews',
    {
      query: params.unansweredOnly ? { unanswered_only: true } : undefined,
      signal,
    },
  );
  return Array.isArray(res) ? res : res.results;
}

export function replyToCanteenReview(
  reviewId: string,
  payload: ReplyReviewRequest,
): Promise<CanteenReviewDto> {
  return apiRequest<CanteenReviewDto>(`/api/v1/reviews/${reviewId}/reply`, {
    method: 'POST',
    body: payload,
  });
}

export function markOrderNoShow(orderId: string): Promise<MarkNoShowResponse> {
  return apiRequest<MarkNoShowResponse>(`/api/v1/orders/${orderId}/no-show`, {
    method: 'POST',
  });
}
