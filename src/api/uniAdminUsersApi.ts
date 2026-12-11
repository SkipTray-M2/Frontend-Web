import { apiRequest } from '../core/api';
import type {
  BulkCsvUploadResponse,
  CampusUserDto,
  CreateCampusUserRequest,
  CreateCampusUserResponse,
  ListCampusUsersQuery,
} from '../types/accounts';
import type { PaginatedResponse } from '../types/common';

export interface StudentBulkProvisionResponse extends BulkCsvUploadResponse {
  skipped_count?: number;
}

function normalizeCampusUser(raw: CampusUserDto): CampusUserDto {
  const fullName = raw.full_name || raw.name || '';
  return {
    ...raw,
    full_name: fullName,
    name: raw.name || fullName,
  };
}

export async function listCampusUsers(
  query: ListCampusUsersQuery = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<CampusUserDto>> {
  const response = await apiRequest<PaginatedResponse<CampusUserDto> | CampusUserDto[]>(
    '/api/v1/uni-admin/users',
    {
      query: {
        q: query.q,
        role: query.role,
        page: query.page,
      },
      signal,
    },
  );

  if (Array.isArray(response)) {
    const normalized = response.map(normalizeCampusUser);
    return {
      count: normalized.length,
      next: null,
      previous: null,
      page: query.page ?? 1,
      page_size: normalized.length || 20,
      results: normalized,
    };
  }

  return {
    ...response,
    results: response.results.map(normalizeCampusUser),
  };
}

export async function createCampusUser(
  payload: CreateCampusUserRequest,
): Promise<CreateCampusUserResponse> {
  const res = await apiRequest<CreateCampusUserResponse>('/api/v1/uni-admin/users', {
    method: 'POST',
    body: payload,
  });
  return {
    ...normalizeCampusUser(res),
    temporary_password: res.temporary_password,
  };
}

export async function downloadUsersCsvTemplate(): Promise<string> {
  return apiRequest<string>('/api/v1/uni-admin/students/provisioning/template/', {
    method: 'GET',
    responseType: 'text',
  });
}

export function triggerCsvTextDownload(filename: string, csvText: string): void {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function bulkUploadCampusUsers(file: File): Promise<StudentBulkProvisionResponse> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<StudentBulkProvisionResponse>(
    '/api/v1/uni-admin/students/provisioning/import/',
    {
      method: 'POST',
      body: formData,
    },
  );
}
