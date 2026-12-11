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

export function normalizeMenuItem(raw: MenuItemDto): MenuItemDto {
  const resolved =
    raw.short_description !== undefined
      ? raw.short_description?.trim() || null
      : raw.description?.trim() || null;

  return {
    ...raw,
    short_description: resolved,
  };
}

export async function listCanteenMenuItems(
  canteenId: string,
  signal?: AbortSignal,
): Promise<MenuItemDto[]> {
  const res = await apiRequest<MenuItemDto[] | PaginatedResponse<MenuItemDto>>(
    `/api/v1/canteens/${canteenId}/items`,
    { signal },
  );
  const items = Array.isArray(res) ? res : res.results;
  return items.map(normalizeMenuItem);
}

export async function updateMenuItemSpecial(
  itemId: string,
  payload: UpdateSpecialRequest,
): Promise<MenuItemDto> {
  const updated = await apiRequest<MenuItemDto>(`/api/v1/canteens/items/${itemId}/special`, {
    method: 'PATCH',
    body: payload,
  });
  return normalizeMenuItem(updated);
}

export async function updateMenuItemSoldOut(
  itemId: string,
  payload: UpdateSoldOutRequest,
): Promise<MenuItemDto> {
  const updated = await apiRequest<MenuItemDto>(`/api/v1/canteens/items/${itemId}/sold-out`, {
    method: 'PATCH',
    body: payload,
  });
  return normalizeMenuItem(updated);
}

export async function createCanteenMenuItem(
  canteenId: string,
  payload: UpsertMenuItemRequest,
): Promise<MenuItemDto> {
  const created = await apiRequest<MenuItemDto>(`/api/v1/canteens/${canteenId}/items`, {
    method: 'POST',
    body: payload,
  });
  return normalizeMenuItem(created);
}

export async function updateCanteenMenuItem(
  canteenId: string,
  itemId: string,
  payload: Partial<UpsertMenuItemRequest>,
): Promise<MenuItemDto> {
  const updated = await apiRequest<MenuItemDto>(`/api/v1/canteens/${canteenId}/items/${itemId}`, {
    method: 'PATCH',
    body: payload,
  });
  return normalizeMenuItem(updated);
}

export function deleteCanteenMenuItem(canteenId: string, itemId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/canteens/${canteenId}/items/${itemId}`, {
    method: 'DELETE',
  });
}
