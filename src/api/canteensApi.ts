import { apiRequest } from '../core/api';
import type {
  CanteenDto,
  CreateCanteenRequest,
  MenuItemDto,
  UpdateCanteenRequest,
  UpdateSoldOutRequest,
  UpdateSpecialRequest,
  UpsertMenuItemRequest,
} from '../types/canteens';
import type { PaginatedResponse } from '../types/common';

export async function listCanteens(signal?: AbortSignal): Promise<CanteenDto[]> {
  const res = await apiRequest<CanteenDto[] | PaginatedResponse<CanteenDto>>('/api/v1/canteens/', {
    signal,
  });
  return Array.isArray(res) ? res : res.results;
}

export function createCanteen(payload: CreateCanteenRequest): Promise<CanteenDto> {
  return apiRequest<CanteenDto>('/api/v1/canteens/', {
    method: 'POST',
    body: payload,
  });
}

export function updateCanteen(
  canteenId: string,
  payload: UpdateCanteenRequest,
): Promise<CanteenDto> {
  return apiRequest<CanteenDto>(`/api/v1/canteens/${canteenId}/`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteCanteen(canteenId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/canteens/${canteenId}`, {
    method: 'DELETE',
  });
}

export async function listCanteenMenuItems(
  canteenId: string,
  signal?: AbortSignal,
): Promise<MenuItemDto[]> {
  const res = await apiRequest<MenuItemDto[] | PaginatedResponse<MenuItemDto>>(
    `/api/v1/canteens/${canteenId}/items`,
    { signal },
  );
  return Array.isArray(res) ? res : res.results;
}

export function updateMenuItemSpecial(
  itemId: string,
  payload: UpdateSpecialRequest,
): Promise<MenuItemDto> {
  return apiRequest<MenuItemDto>(`/api/v1/canteens/items/${itemId}/special`, {
    method: 'PATCH',
    body: payload,
  });
}

export function updateMenuItemSoldOut(
  itemId: string,
  payload: UpdateSoldOutRequest,
): Promise<MenuItemDto> {
  return apiRequest<MenuItemDto>(`/api/v1/canteens/items/${itemId}/sold-out`, {
    method: 'PATCH',
    body: payload,
  });
}

export function createCanteenMenuItem(
  canteenId: string,
  payload: UpsertMenuItemRequest,
): Promise<MenuItemDto> {
  return apiRequest<MenuItemDto>(`/api/v1/canteens/${canteenId}/items`, {
    method: 'POST',
    body: payload,
  });
}

export function updateCanteenMenuItem(
  canteenId: string,
  itemId: string,
  payload: Partial<UpsertMenuItemRequest>,
): Promise<MenuItemDto> {
  return apiRequest<MenuItemDto>(`/api/v1/canteens/${canteenId}/items/${itemId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteCanteenMenuItem(canteenId: string, itemId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/canteens/${canteenId}/items/${itemId}`, {
    method: 'DELETE',
  });
}
