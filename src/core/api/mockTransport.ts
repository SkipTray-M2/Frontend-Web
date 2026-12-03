import type {
  ChangePasswordRequest,
  ChangePasswordResponse,
  MeProfileDto,
  ProvisionUniAdminRequest,
  ProvisionUniAdminResponse,
  UniAdminDto,
} from '../../types/accounts';
import type {
  ProvisioningAuditLogDto,
  SecurityAuditLogDto,
  StrikeAuditLogDto,
} from '../../types/audit';
import type {
  CanteenDto,
  CreateCanteenRequest,
  ProvisionCanteenAdminRequest,
  ProvisionCanteenAdminResponse,
} from '../../types/canteens';
import type { PaginatedResponse } from '../../types/common';
import type { PlatformMetricsDto } from '../../types/platform';
import type {
  ConsumerStrikeDto,
  ResetStrikesRequest,
  ResetStrikesResponse,
} from '../../types/strikes';
import type {
  CreateTenantRequest,
  CurrentTenantSettingsDto,
  TenantDto,
  TenantSettingsDto,
  TenantStatusResponseDto,
  ToggleTenantStatusRequest,
  UpdateTenantSettingsRequest,
} from '../../types/tenants';
import { getAuthAdapter } from '../auth/authAdapter';
import { isValidHexColor, isValidIanaTimezone, isValidSlug } from '../utils/validators';
import { normalizeApiError } from './errors';
import { notifyUnauthorized, type ApiTransport, type RequestOptions } from './transport';

interface MockTenantRecord extends TenantDto {
  active_orders_count: number;
}

function paginate<T>(items: T[], page = 1, pageSize = 10): PaginatedResponse<T> {
  const safePage = Math.max(1, page);
  const start = (safePage - 1) * pageSize;
  const results = items.slice(start, start + pageSize);
  return {
    count: items.length,
    page: safePage,
    page_size: pageSize,
    next: start + pageSize < items.length ? `?page=${safePage + 1}` : null,
    previous: safePage > 1 ? `?page=${safePage - 1}` : null,
    results,
  };
}

export function createMockTransport(): ApiTransport {
  const tenants: MockTenantRecord[] = [
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      name: 'RV College of Engineering',
      slug: 'rvce',
      is_active: true,
      created_at: '2026-10-12T08:30:00Z',
      settings: {
        display_name: 'RVCE Food Court',
        logo_url: null,
        primary_color: '#4F46E5',
        timezone: 'Asia/Kolkata',
      },
      active_canteen_count: 4,
      canteen_count: 4,
      active_profiles_count: 3420,
      active_orders_count: 14,
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      name: 'PES University',
      slug: 'pes-university',
      is_active: true,
      created_at: '2026-10-19T10:15:00Z',
      settings: {
        display_name: 'PES Campus Dining',
        logo_url: null,
        primary_color: '#0F766E',
        timezone: 'Asia/Kolkata',
      },
      active_canteen_count: 3,
      canteen_count: 3,
      active_profiles_count: 2890,
      active_orders_count: 0,
    },
    {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      name: 'BMS College of Engineering',
      slug: 'bmsce',
      is_active: false,
      created_at: '2026-11-02T14:20:00Z',
      settings: {
        display_name: 'BMSCE Canteens',
        logo_url: null,
        primary_color: '#B45309',
        timezone: 'Asia/Kolkata',
      },
      active_canteen_count: 0,
      canteen_count: 2,
      active_profiles_count: 1120,
      active_orders_count: 0,
    },
  ];

  const uniAdmins: UniAdminDto[] = [
    {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Ananya Rao',
      email: 'uniadmin@rvce.edu',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      must_change_password: false,
      created_at: '2026-10-12T08:35:00Z',
    },
    {
      id: '22222222-2222-4222-8222-222222222223',
      name: 'Rohan Kulkarni',
      email: 'admin@pes.edu',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenant_name: 'PES University',
      tenant_slug: 'pes-university',
      must_change_password: true,
      created_at: '2026-10-19T10:25:00Z',
    },
  ];

  const provisioningLogs: ProvisioningAuditLogDto[] = [
    {
      id: 'p-log-1',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      actor_id: '11111111-1111-4111-8111-111111111111',
      actor_name: 'Platform Root Admin',
      target_user_id: null,
      target_user_name: null,
      canteen_id: null,
      canteen_name: null,
      action: 'TENANT_CREATED',
      target_role: null,
      ip_address: '10.14.2.19',
      metadata: { slug: 'rvce' },
      created_at: '2026-11-30T09:10:00Z',
    },
    {
      id: 'p-log-2',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      actor_id: '11111111-1111-4111-8111-111111111111',
      actor_name: 'Platform Root Admin',
      target_user_id: '22222222-2222-4222-8222-222222222222',
      target_user_name: 'Ananya Rao',
      canteen_id: null,
      canteen_name: null,
      action: 'UNI_ADMIN_PROVISIONED',
      target_role: 'UNI_ADMIN',
      ip_address: '10.14.2.19',
      metadata: { email: 'uniadmin@rvce.edu' },
      created_at: '2026-11-30T09:14:00Z',
    },
    {
      id: 'p-log-3',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3',
      tenant_name: 'BMS College of Engineering',
      tenant_slug: 'bmsce',
      actor_id: '11111111-1111-4111-8111-111111111111',
      actor_name: 'Platform Root Admin',
      target_user_id: null,
      target_user_name: null,
      canteen_id: null,
      canteen_name: null,
      action: 'TENANT_STATUS_TOGGLED',
      target_role: null,
      ip_address: '10.14.2.19',
      metadata: { is_active: false },
      created_at: '2026-12-01T11:00:00Z',
    },
    {
      id: 'p-log-4',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenant_name: 'PES University',
      tenant_slug: 'pes-university',
      actor_id: '22222222-2222-4222-8222-222222222223',
      actor_name: 'Rohan Kulkarni',
      target_user_id: '44444444-4444-4444-8444-444444444441',
      target_user_name: 'Meera Nair',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      canteen_name: 'North Block Canteen',
      action: 'CANTEEN_ADMIN_PROVISIONED',
      target_role: 'CANTEEN_ADMIN',
      ip_address: '172.16.4.8',
      metadata: { canteen_code: 'NB-01' },
      created_at: '2026-12-01T12:20:00Z',
    },
    {
      id: 'p-log-5',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenant_name: 'PES University',
      tenant_slug: 'pes-university',
      actor_id: '44444444-4444-4444-8444-444444444441',
      actor_name: 'Meera Nair',
      target_user_id: '55555555-5555-4555-8555-555555555551',
      target_user_name: 'Karthik S',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      canteen_name: 'North Block Canteen',
      action: 'STAFF_PROVISIONED',
      target_role: 'STAFF',
      ip_address: '172.16.4.22',
      metadata: { counter: 'Counter A' },
      created_at: '2026-12-01T12:40:00Z',
    },
    {
      id: 'p-log-6',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      actor_id: '22222222-2222-4222-8222-222222222222',
      actor_name: 'Ananya Rao',
      target_user_id: '66666666-6666-4666-8666-666666666661',
      target_user_name: 'Student #1092',
      canteen_id: null,
      canteen_name: null,
      action: 'STRIKES_RESET',
      target_role: 'STUDENT',
      ip_address: '192.168.10.4',
      metadata: { strikes_before: 3, strikes_after: 0 },
      created_at: '2026-12-01T15:10:00Z',
    },
    {
      id: 'p-log-7',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      actor_id: '11111111-1111-4111-8111-111111111111',
      actor_name: 'Platform Root Admin',
      target_user_id: null,
      target_user_name: null,
      canteen_id: null,
      canteen_name: null,
      action: 'TENANT_SETTINGS_UPDATED',
      target_role: null,
      ip_address: '10.14.2.19',
      metadata: { primary_color: '#4F46E5' },
      created_at: '2026-12-01T16:45:00Z',
    },
    {
      id: 'p-log-8',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      actor_id: '22222222-2222-4222-8222-222222222222',
      actor_name: 'Ananya Rao',
      target_user_id: '22222222-2222-4222-8222-222222222222',
      target_user_name: 'Ananya Rao',
      canteen_id: null,
      canteen_name: null,
      action: 'PASSWORD_ROTATED',
      target_role: 'UNI_ADMIN',
      ip_address: '192.168.10.4',
      metadata: { must_change_password: false },
      created_at: '2026-12-01T17:05:00Z',
    },
  ];

  const securityLogs: SecurityAuditLogDto[] = [
    {
      id: 's-log-1',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      canteen_name: 'Main Mess Hall',
      order_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
      order_number: 104,
      actor_id: '55555555-5555-4555-8555-555555555551',
      actor_name: 'Counter Staff 1',
      action_type: 'OTP_LOCKED',
      attempt_count: 5,
      ip_address: '10.22.1.44',
      metadata: { max_attempts: 5 },
      created_at: '2026-12-02T04:15:00Z',
    },
    {
      id: 's-log-2',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      tenant_name: 'RV College of Engineering',
      tenant_slug: 'rvce',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      canteen_name: 'Main Mess Hall',
      order_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
      order_number: 104,
      actor_id: '44444444-4444-4444-8444-444444444441',
      actor_name: 'Canteen Manager',
      action_type: 'MANUAL_LOCKOUT_RESET',
      attempt_count: 0,
      ip_address: '10.22.1.12',
      metadata: { reason: 'Student verified physical ID' },
      created_at: '2026-12-02T04:18:00Z',
    },
    {
      id: 's-log-3',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenant_name: 'PES University',
      tenant_slug: 'pes-university',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      canteen_name: 'Tech Park Cafe',
      order_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
      order_number: 218,
      actor_id: '55555555-5555-4555-8555-555555555552',
      actor_name: 'Counter Staff 2',
      action_type: 'COLLECTION_OVERRIDE',
      attempt_count: 1,
      ip_address: '172.16.4.19',
      metadata: { reason: 'Phone battery depleted at pickup' },
      created_at: '2026-12-02T04:30:00Z',
    },
    {
      id: 's-log-4',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenant_name: 'PES University',
      tenant_slug: 'pes-university',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      canteen_name: 'Tech Park Cafe',
      order_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
      order_number: 219,
      actor_id: '55555555-5555-4555-8555-555555555552',
      actor_name: 'Counter Staff 2',
      action_type: 'OTP_GENERATED',
      attempt_count: 0,
      ip_address: '172.16.4.19',
      metadata: {},
      created_at: '2026-12-02T04:31:00Z',
    },
    {
      id: 's-log-5',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenant_name: 'PES University',
      tenant_slug: 'pes-university',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      canteen_name: 'Tech Park Cafe',
      order_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
      order_number: 219,
      actor_id: '55555555-5555-4555-8555-555555555552',
      actor_name: 'Counter Staff 2',
      action_type: 'VERIFICATION_FAILED',
      attempt_count: 1,
      ip_address: '172.16.4.19',
      metadata: {},
      created_at: '2026-12-02T04:32:00Z',
    },
    {
      id: 's-log-6',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      tenant_name: 'PES University',
      tenant_slug: 'pes-university',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      canteen_name: 'Tech Park Cafe',
      order_id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
      order_number: 219,
      actor_id: '55555555-5555-4555-8555-555555555552',
      actor_name: 'Counter Staff 2',
      action_type: 'VERIFICATION_SUCCESS',
      attempt_count: 2,
      ip_address: '172.16.4.19',
      metadata: {},
      created_at: '2026-12-02T04:33:00Z',
    },
  ];

  let firstLoginPending = true;

  const canteens: CanteenDto[] = [
    {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      name: 'Main Mess Hall',
      code: 'MMH-01',
      is_active: true,
      canteen_admin: {
        id: '44444444-4444-4444-8444-444444444441',
        name: 'Meera Nair',
        email: 'meera.nair@rvce.edu',
      },
      open_orders_count: 14,
      created_at: '2026-10-13T09:00:00Z',
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      name: 'Library Express Kiosk',
      code: 'LEK-02',
      is_active: true,
      canteen_admin: null,
      open_orders_count: 0,
      created_at: '2026-10-20T11:30:00Z',
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      name: 'Sports Complex Cafe',
      code: 'SCC-03',
      is_active: true,
      canteen_admin: {
        id: '44444444-4444-4444-8444-444444444443',
        name: 'Vikram Shetty',
        email: 'vikram.s@rvce.edu',
      },
      open_orders_count: 3,
      created_at: '2026-11-04T08:15:00Z',
    },
  ];

  const strikes: ConsumerStrikeDto[] = [
    {
      user_id: '66666666-6666-4666-8666-666666666661',
      name: 'Aarav Sharma',
      email: 'aarav.sharma@rvce.edu',
      id_number: '1RV22CS014',
      role: 'STUDENT',
      strike_count: 3,
      suspended_until: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 3 * 3600 * 1000).toISOString(),
      last_strike_at: '2026-12-02T11:20:00Z',
    },
    {
      user_id: '66666666-6666-4666-8666-666666666662',
      name: 'Diya Menon',
      email: 'diya.menon@rvce.edu',
      id_number: '1RV23EC048',
      role: 'STUDENT',
      strike_count: 3,
      suspended_until: new Date(Date.now() + 5 * 3600 * 1000 + 42 * 60 * 1000).toISOString(),
      last_strike_at: '2026-12-02T16:05:00Z',
    },
    {
      user_id: '66666666-6666-4666-8666-666666666663',
      name: 'Prof. Raghavendra K',
      email: 'raghavendra.k@rvce.edu',
      id_number: 'FAC-CSE-108',
      role: 'TEACHER',
      strike_count: 2,
      suspended_until: null,
      last_strike_at: '2026-12-01T13:10:00Z',
    },
  ];

  const strikeLogs: StrikeAuditLogDto[] = [
    {
      id: 'st-log-1',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      user_id: '66666666-6666-4666-8666-666666666661',
      user_name: 'Aarav Sharma',
      id_number: '1RV22CS014',
      actor_id: null,
      actor_name: 'System (No-Show Policy)',
      action: 'SUSPENSION_APPLIED',
      strike_count_before: 2,
      strike_count_after: 3,
      reason: 'Order #1042 not collected before slot expiry.',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      canteen_name: 'Main Mess Hall',
      metadata: { order_number: 1042 },
      created_at: '2026-12-02T11:20:00Z',
    },
    {
      id: 'st-log-2',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      user_id: '66666666-6666-4666-8666-666666666662',
      user_name: 'Diya Menon',
      id_number: '1RV23EC048',
      actor_id: null,
      actor_name: 'System (No-Show Policy)',
      action: 'SUSPENSION_APPLIED',
      strike_count_before: 2,
      strike_count_after: 3,
      reason: 'Order #1089 not collected before slot expiry.',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc4',
      canteen_name: 'Sports Complex Cafe',
      metadata: { order_number: 1089 },
      created_at: '2026-12-02T16:05:00Z',
    },
    {
      id: 'st-log-3',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      user_id: '66666666-6666-4666-8666-666666666669',
      user_name: 'Student #1092',
      id_number: '1RV22ME092',
      actor_id: '22222222-2222-4222-8222-222222222222',
      actor_name: 'Ananya Rao',
      action: 'STRIKES_RESET',
      strike_count_before: 3,
      strike_count_after: 0,
      reason: 'Verified medical emergency documentation submitted to Dean office.',
      canteen_id: null,
      canteen_name: null,
      metadata: { approved_by: 'UNI_ADMIN' },
      created_at: '2026-12-01T15:10:00Z',
    },
  ];

  return {
    async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
      const method = options.method ?? 'GET';
      const query = options.query ?? {};
      const authAdapter = await getAuthAdapter();
      const session = await authAdapter.getSession();

      if (!session || session.access_token === 'mock-expired-token') {
        notifyUnauthorized();
        throw normalizeApiError(401, { code: 'TOKEN_EXPIRED' });
      }

      if (path === '/api/v1/accounts/me' && method === 'GET') {
        if (session.access_token === 'mock-uni-admin-token') {
          const profile: MeProfileDto = {
            id: session.user.id,
            name: 'Ananya Rao',
            email: session.user.email,
            role: 'UNI_ADMIN',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            canteen_id: null,
            must_change_password: false,
            avatar_url: null,
          };
          return profile as T;
        }
        if (session.access_token === 'mock-uni-admin-first-token') {
          const profile: MeProfileDto = {
            id: session.user.id,
            name: 'Ananya Rao (First Login)',
            email: session.user.email,
            role: 'UNI_ADMIN',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            canteen_id: null,
            must_change_password: firstLoginPending,
            avatar_url: null,
          };
          return profile as T;
        }
        if (session.access_token === 'mock-staff-token') {
          const profile: MeProfileDto = {
            id: session.user.id,
            name: 'Karthik S',
            email: session.user.email,
            role: 'STAFF',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
            must_change_password: false,
            avatar_url: null,
          };
          return profile as T;
        }
        if (session.access_token === 'mock-student-token') {
          const profile: MeProfileDto = {
            id: session.user.id,
            name: 'Student User',
            email: session.user.email,
            role: 'STUDENT',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            canteen_id: null,
            must_change_password: false,
            avatar_url: null,
          };
          return profile as T;
        }
        const profile: MeProfileDto = {
          id: session.user.id,
          name: 'Platform Root Admin',
          email: session.user.email,
          role: 'SUPER_ADMIN',
          tenant_id: null,
          canteen_id: null,
          must_change_password: false,
          avatar_url: null,
        };
        return profile as T;
      }

      const isSuperAdmin = session.access_token === 'mock-super-admin-token';
      const isUniAdmin =
        session.access_token === 'mock-uni-admin-token' ||
        session.access_token === 'mock-uni-admin-first-token';
      const uniTenantId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';

      if (path === '/api/v1/accounts/change-password' && method === 'POST') {
        const payload = options.body as ChangePasswordRequest;
        if (!payload?.new_password || payload.new_password.length < 8) {
          throw normalizeApiError(400, {
            code: 'VALIDATION_ERROR',
            error: 'New password must be at least 8 characters.',
          });
        }
        firstLoginPending = false;
        const tenant = tenants.find((t) => t.id === uniTenantId)!;
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}`,
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          actor_id: session.user.id,
          actor_name: 'Ananya Rao',
          target_user_id: session.user.id,
          target_user_name: 'Ananya Rao',
          canteen_id: null,
          canteen_name: null,
          action: 'PASSWORD_ROTATED',
          target_role: 'UNI_ADMIN',
          ip_address: '127.0.0.1',
          metadata: { must_change_password: false },
          created_at: new Date().toISOString(),
        });
        const res: ChangePasswordResponse = { must_change_password: false };
        return res as T;
      }

      if (path === '/api/v1/tenants/current/settings') {
        const tenant =
          (options.tenantSlug ? tenants.find((t) => t.slug === options.tenantSlug) : undefined) ??
          tenants.find((t) => t.id === uniTenantId) ??
          tenants[0];
        if (!tenant) throw normalizeApiError(404, { error: 'Tenant not found.' });

        if (method === 'GET') {
          const current: CurrentTenantSettingsDto = {
            ...tenant.settings,
            tenant_id: tenant.id,
            tenant_name: tenant.name,
            slug: tenant.slug,
          };
          return current as T;
        }

        if (method === 'PUT') {
          if (!isUniAdmin && !isSuperAdmin) {
            throw normalizeApiError(403, { code: 'FORBIDDEN' });
          }
          const payload = options.body as UpdateTenantSettingsRequest;
          if (!isValidHexColor(payload.primary_color)) {
            throw normalizeApiError(400, { code: 'INVALID_COLOR', error: 'Invalid hex color.' });
          }
          if (!isValidIanaTimezone(payload.timezone)) {
            throw normalizeApiError(400, { code: 'VALIDATION_ERROR', error: 'Invalid timezone.' });
          }
          const nextSettings: TenantSettingsDto = {
            display_name: payload.display_name.trim(),
            logo_url: payload.logo_url ?? null,
            primary_color: payload.primary_color.toUpperCase(),
            timezone: payload.timezone.trim(),
          };
          tenant.settings = nextSettings;
          provisioningLogs.unshift({
            id: `p-log-${Date.now()}`,
            tenant_id: tenant.id,
            tenant_name: tenant.name,
            tenant_slug: tenant.slug,
            actor_id: session.user.id,
            actor_name: 'Ananya Rao',
            target_user_id: null,
            target_user_name: null,
            canteen_id: null,
            canteen_name: null,
            action: 'TENANT_SETTINGS_UPDATED',
            target_role: null,
            ip_address: '127.0.0.1',
            metadata: {
              display_name: nextSettings.display_name,
              primary_color: nextSettings.primary_color,
              timezone: nextSettings.timezone,
            },
            created_at: new Date().toISOString(),
          });
          const updated: CurrentTenantSettingsDto = {
            ...nextSettings,
            tenant_id: tenant.id,
            tenant_name: tenant.name,
            slug: tenant.slug,
          };
          return updated as T;
        }
      }

      if (path === '/api/v1/canteens/' && method === 'GET') {
        if (!isUniAdmin && !isSuperAdmin) {
          throw normalizeApiError(403, { code: 'FORBIDDEN' });
        }
        return canteens.filter((c) => c.tenant_id === uniTenantId) as T;
      }

      if (path === '/api/v1/canteens/' && method === 'POST') {
        if (!isUniAdmin) throw normalizeApiError(403, { code: 'FORBIDDEN' });
        const payload = options.body as CreateCanteenRequest;
        const normalizedCode = payload.code.trim().toUpperCase();
        if (!payload.name.trim() || !normalizedCode) {
          throw normalizeApiError(400, { error: 'Canteen name and code are required.' });
        }
        if (canteens.some((c) => c.tenant_id === uniTenantId && c.code.toUpperCase() === normalizedCode)) {
          throw normalizeApiError(409, { code: 'CODE_EXISTS' });
        }
        const created: CanteenDto = {
          id: crypto.randomUUID(),
          tenant_id: uniTenantId,
          name: payload.name.trim(),
          code: normalizedCode,
          is_active: payload.is_active ?? true,
          canteen_admin: null,
          open_orders_count: 0,
          created_at: new Date().toISOString(),
        };
        canteens.unshift(created);
        return created as T;
      }

      const deleteCanteenMatch = /^\/api\/v1\/canteens\/([^/]+)$/.exec(path);
      if (deleteCanteenMatch && method === 'DELETE') {
        if (!isUniAdmin) throw normalizeApiError(403, { code: 'FORBIDDEN' });
        const idx = canteens.findIndex(
          (c) => c.id === deleteCanteenMatch[1] && c.tenant_id === uniTenantId,
        );
        if (idx === -1) throw normalizeApiError(404, { error: 'Canteen not found.' });
        const target = canteens[idx]!;
        if (target.open_orders_count > 0) {
          throw normalizeApiError(409, {
            code: 'ACTIVE_ORDERS_EXIST',
            active_orders_count: target.open_orders_count,
          });
        }
        canteens.splice(idx, 1);
        return undefined as T;
      }

      if (path === '/api/v1/accounts/provision-canteen-admin' && method === 'POST') {
        if (!isUniAdmin) throw normalizeApiError(403, { code: 'FORBIDDEN' });
        const payload = options.body as ProvisionCanteenAdminRequest;
        const targetCanteen = canteens.find(
          (c) => c.id === payload.canteen_id && c.tenant_id === uniTenantId,
        );
        if (!targetCanteen) throw normalizeApiError(404, { error: 'Target canteen not found.' });
        if (!payload.email.trim() || payload.password.length < 8) {
          throw normalizeApiError(400, { error: 'Valid email and password (8+ chars) required.' });
        }
        const adminId = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const normalizedEmail = payload.email.trim().toLowerCase();
        targetCanteen.canteen_admin = {
          id: adminId,
          name: payload.name.trim(),
          email: normalizedEmail,
        };
        const tenant = tenants.find((t) => t.id === uniTenantId)!;
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}`,
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          actor_id: session.user.id,
          actor_name: 'Ananya Rao',
          target_user_id: adminId,
          target_user_name: payload.name.trim(),
          canteen_id: targetCanteen.id,
          canteen_name: targetCanteen.name,
          action: 'CANTEEN_ADMIN_PROVISIONED',
          target_role: 'CANTEEN_ADMIN',
          ip_address: '127.0.0.1',
          metadata: { canteen_code: targetCanteen.code, email: normalizedEmail },
          created_at: createdAt,
        });
        const res: ProvisionCanteenAdminResponse = {
          id: adminId,
          name: payload.name.trim(),
          email: normalizedEmail,
          role: 'CANTEEN_ADMIN',
          tenant_id: uniTenantId,
          canteen_id: targetCanteen.id,
          canteen_name: targetCanteen.name,
          must_change_password: true,
          created_at: createdAt,
        };
        return res as T;
      }

      if (path === '/api/v1/accounts/strikes' && method === 'GET') {
        if (!isUniAdmin) throw normalizeApiError(403, { code: 'FORBIDDEN' });
        const q = String(query.q ?? '').trim().toLowerCase();
        const suspendedOnly = String(query.suspended_only ?? '') === 'true';
        const filtered = strikes.filter((item) => {
          if (
            q &&
            !item.name.toLowerCase().includes(q) &&
            !item.id_number.toLowerCase().includes(q) &&
            !(item.email ?? '').toLowerCase().includes(q)
          ) {
            return false;
          }
          if (suspendedOnly) {
            if (!item.suspended_until) return false;
            if (new Date(item.suspended_until).getTime() <= Date.now()) return false;
          }
          return true;
        });
        return paginate(filtered, Number(query.page ?? 1), 10) as T;
      }

      const resetStrikesMatch = /^\/api\/v1\/accounts\/([^/]+)\/reset-strikes$/.exec(path);
      if (resetStrikesMatch && method === 'POST') {
        if (!isUniAdmin) throw normalizeApiError(403, { code: 'FORBIDDEN' });
        const payload = options.body as ResetStrikesRequest;
        if (!payload?.reason || payload.reason.trim().length < 5) {
          throw normalizeApiError(400, {
            error: 'A mandatory audit reason (at least 5 characters) is required.',
          });
        }
        const record = strikes.find((s) => s.user_id === resetStrikesMatch[1]);
        if (!record) throw normalizeApiError(404, { error: 'Consumer strike record not found.' });
        const previousCount = record.strike_count;
        record.strike_count = 0;
        record.suspended_until = null;
        const nowIso = new Date().toISOString();
        const tenant = tenants.find((t) => t.id === uniTenantId)!;
        strikeLogs.unshift({
          id: `st-log-${Date.now()}`,
          tenant_id: uniTenantId,
          user_id: record.user_id,
          user_name: record.name,
          id_number: record.id_number,
          actor_id: session.user.id,
          actor_name: 'Ananya Rao',
          action: 'STRIKES_RESET',
          strike_count_before: previousCount,
          strike_count_after: 0,
          reason: payload.reason.trim(),
          canteen_id: null,
          canteen_name: null,
          metadata: { id_number: record.id_number },
          created_at: nowIso,
        });
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}-s`,
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          actor_id: session.user.id,
          actor_name: 'Ananya Rao',
          target_user_id: record.user_id,
          target_user_name: record.name,
          canteen_id: null,
          canteen_name: null,
          action: 'STRIKES_RESET',
          target_role: record.role ?? 'STUDENT',
          ip_address: '127.0.0.1',
          metadata: { strikes_before: previousCount, strikes_after: 0, reason: payload.reason.trim() },
          created_at: nowIso,
        });
        const res: ResetStrikesResponse = {
          user_id: record.user_id,
          strike_count: 0,
          suspended_until: null,
        };
        return res as T;
      }

      if (path === '/api/v1/audit/strikes' && method === 'GET') {
        if (!isUniAdmin && !isSuperAdmin) {
          throw normalizeApiError(403, { code: 'FORBIDDEN' });
        }
        const q = String(query.q ?? '').trim().toLowerCase();
        const filtered = strikeLogs.filter((row) => {
          if (isUniAdmin && row.tenant_id !== uniTenantId) return false;
          if (
            q &&
            !(row.user_name ?? '').toLowerCase().includes(q) &&
            !(row.id_number ?? '').toLowerCase().includes(q) &&
            !(row.reason ?? '').toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });
        return paginate(filtered, Number(query.page ?? 1), 10) as T;
      }

      if (path === '/api/v1/audit/provisioning' && method === 'GET' && isUniAdmin) {
        const action = String(query.action ?? '').trim();
        const filtered = provisioningLogs.filter((row) => {
          if (row.tenant_id !== uniTenantId) return false;
          if (action && row.action !== action) return false;
          return true;
        });
        return paginate(filtered, Number(query.page ?? 1), 10) as T;
      }

      if (path === '/api/v1/audit/security' && method === 'GET' && isUniAdmin) {
        const canteenId = String(query.canteen_id ?? '').trim().toLowerCase();
        const actionType = String(query.action_type ?? '').trim();
        const filtered = securityLogs.filter((row) => {
          if (row.tenant_id !== uniTenantId) return false;
          if (canteenId && row.canteen_id.toLowerCase() !== canteenId) return false;
          if (actionType && row.action_type !== actionType) return false;
          return true;
        });
        return paginate(filtered, Number(query.page ?? 1), 10) as T;
      }

      if (!isSuperAdmin) {
        throw normalizeApiError(403, { code: 'NOT_SUPER_ADMIN' });
      }

      if (path === '/api/v1/platform/metrics' && method === 'GET') {
        const activeTenants = tenants.filter((t) => t.is_active).length;
        const metrics: PlatformMetricsDto = {
          total_tenants: tenants.length,
          active_tenants: activeTenants,
          suspended_tenants: tenants.length - activeTenants,
          total_canteens: tenants.reduce((sum, t) => sum + t.canteen_count, 0),
          recent_provisioning_events: provisioningLogs.slice(0, 5).map((log) => ({
            id: log.id,
            tenant_id: log.tenant_id,
            tenant_name: log.tenant_name,
            tenant_slug: log.tenant_slug,
            actor_id: log.actor_id,
            actor_name: log.actor_name,
            target_user_id: log.target_user_id,
            target_user_name: log.target_user_name,
            action: log.action,
            target_role: (log.target_role as MeProfileDto['role']) ?? null,
            created_at: log.created_at,
            metadata: log.metadata,
          })),
        };
        return metrics as T;
      }

      if (path === '/api/v1/tenants/' && method === 'GET') {
        const q = String(query.q ?? '').trim().toLowerCase();
        const isActiveParam = query.is_active;
        const page = Number(query.page ?? 1);

        const filtered = tenants.filter((t) => {
          if (
            q &&
            !t.name.toLowerCase().includes(q) &&
            !t.slug.toLowerCase().includes(q) &&
            !t.settings.display_name.toLowerCase().includes(q)
          ) {
            return false;
          }
          if (isActiveParam !== undefined && isActiveParam !== '') {
            const want = String(isActiveParam) === 'true';
            if (t.is_active !== want) return false;
          }
          return true;
        });
        return paginate(filtered, page) as T;
      }

      if (path === '/api/v1/tenants/' && method === 'POST') {
        const payload = options.body as CreateTenantRequest;
        if (!isValidSlug(payload.slug)) {
          throw normalizeApiError(400, { code: 'INVALID_SLUG', error: 'Invalid university slug.' });
        }
        if (!isValidHexColor(payload.primary_color)) {
          throw normalizeApiError(400, { code: 'INVALID_COLOR', error: 'Invalid hex color.' });
        }
        if (!isValidIanaTimezone(payload.timezone)) {
          throw normalizeApiError(400, { code: 'VALIDATION_ERROR', error: 'Invalid timezone.' });
        }
        if (tenants.some((t) => t.slug === payload.slug)) {
          throw normalizeApiError(409, { code: 'SLUG_EXISTS' });
        }

        const created: MockTenantRecord = {
          id: crypto.randomUUID(),
          name: payload.name.trim(),
          slug: payload.slug.trim(),
          is_active: true,
          created_at: new Date().toISOString(),
          settings: {
            display_name: payload.display_name.trim(),
            logo_url: payload.logo_url ?? null,
            primary_color: payload.primary_color.toUpperCase(),
            timezone: payload.timezone.trim(),
          },
          active_canteen_count: 0,
          canteen_count: 0,
          active_profiles_count: 0,
          active_orders_count: 0,
        };
        tenants.unshift(created);
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}`,
          tenant_id: created.id,
          tenant_name: created.name,
          tenant_slug: created.slug,
          actor_id: session.user.id,
          actor_name: 'Platform Root Admin',
          target_user_id: null,
          target_user_name: null,
          canteen_id: null,
          canteen_name: null,
          action: 'TENANT_CREATED',
          target_role: null,
          ip_address: '127.0.0.1',
          metadata: { slug: created.slug },
          created_at: new Date().toISOString(),
        });
        return created as T;
      }

      const settingsMatch = /^\/api\/v1\/tenants\/([^/]+)\/settings$/.exec(path);
      if (settingsMatch && method === 'PUT') {
        const tenant = tenants.find((t) => t.id === settingsMatch[1]);
        if (!tenant) throw normalizeApiError(404, { error: 'Tenant not found.' });
        const payload = options.body as UpdateTenantSettingsRequest;
        if (!isValidHexColor(payload.primary_color)) {
          throw normalizeApiError(400, { code: 'INVALID_COLOR', error: 'Invalid hex color.' });
        }
        const nextSettings: TenantSettingsDto = {
          display_name: payload.display_name.trim(),
          logo_url: payload.logo_url ?? null,
          primary_color: payload.primary_color.toUpperCase(),
          timezone: payload.timezone.trim(),
        };
        tenant.settings = nextSettings;
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}`,
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          actor_id: session.user.id,
          actor_name: 'Platform Root Admin',
          target_user_id: null,
          target_user_name: null,
          canteen_id: null,
          canteen_name: null,
          action: 'TENANT_SETTINGS_UPDATED',
          target_role: null,
          ip_address: '127.0.0.1',
          metadata: { primary_color: nextSettings.primary_color },
          created_at: new Date().toISOString(),
        });
        return nextSettings as T;
      }

      const statusMatch = /^\/api\/v1\/tenants\/([^/]+)\/status$/.exec(path);
      if (statusMatch && method === 'PATCH') {
        const tenant = tenants.find((t) => t.id === statusMatch[1]);
        if (!tenant) throw normalizeApiError(404, { error: 'Tenant not found.' });
        const payload = options.body as ToggleTenantStatusRequest;
        tenant.is_active = payload.is_active;
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}`,
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          actor_id: session.user.id,
          actor_name: 'Platform Root Admin',
          target_user_id: null,
          target_user_name: null,
          canteen_id: null,
          canteen_name: null,
          action: 'TENANT_STATUS_TOGGLED',
          target_role: null,
          ip_address: '127.0.0.1',
          metadata: { is_active: payload.is_active },
          created_at: new Date().toISOString(),
        });
        const res: TenantStatusResponseDto = {
          id: tenant.id,
          is_active: tenant.is_active,
          updated_at: new Date().toISOString(),
        };
        return res as T;
      }

      const deleteMatch = /^\/api\/v1\/tenants\/([^/]+)$/.exec(path);
      if (deleteMatch && method === 'DELETE') {
        const idx = tenants.findIndex((t) => t.id === deleteMatch[1]);
        if (idx === -1) throw normalizeApiError(404, { error: 'Tenant not found.' });
        const tenant = tenants[idx]!;
        if (tenant.active_orders_count > 0) {
          throw normalizeApiError(409, {
            code: 'ACTIVE_ORDERS_EXIST',
            active_orders_count: tenant.active_orders_count,
          });
        }
        tenants.splice(idx, 1);
        return undefined as T;
      }

      if (path === '/api/v1/accounts/uni-admins' && method === 'GET') {
        const tenantId = String(query.tenant_id ?? '').trim();
        const filtered = tenantId
          ? uniAdmins.filter((admin) => admin.tenant_id === tenantId)
          : uniAdmins;
        return paginate(filtered, Number(query.page ?? 1), 20) as T;
      }

      if (path === '/api/v1/accounts/provision-uni-admin' && method === 'POST') {
        const payload = options.body as ProvisionUniAdminRequest;
        const tenant = tenants.find((t) => t.id === payload.tenant_id);
        if (!tenant) throw normalizeApiError(404, { error: 'Target university not found.' });
        if (!tenant.is_active) throw normalizeApiError(409, { code: 'TENANT_INACTIVE' });
        if (uniAdmins.some((a) => a.email.toLowerCase() === payload.email.trim().toLowerCase())) {
          throw normalizeApiError(409, { code: 'EMAIL_EXISTS' });
        }
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        uniAdmins.unshift({
          id,
          name: payload.name.trim(),
          email: payload.email.trim().toLowerCase(),
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          must_change_password: true,
          created_at: createdAt,
        });
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}`,
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          actor_id: session.user.id,
          actor_name: 'Platform Root Admin',
          target_user_id: id,
          target_user_name: payload.name.trim(),
          canteen_id: null,
          canteen_name: null,
          action: 'UNI_ADMIN_PROVISIONED',
          target_role: 'UNI_ADMIN',
          ip_address: '127.0.0.1',
          metadata: { email: payload.email.trim().toLowerCase() },
          created_at: createdAt,
        });
        const res: ProvisionUniAdminResponse = {
          id,
          name: payload.name.trim(),
          email: payload.email.trim().toLowerCase(),
          role: 'UNI_ADMIN',
          tenant_id: tenant.id,
          canteen_id: null,
          must_change_password: true,
          created_at: createdAt,
        };
        return res as T;
      }

      if (path === '/api/v1/audit/provisioning' && method === 'GET') {
        const tenantId = String(query.tenant_id ?? '').trim();
        const action = String(query.action ?? '').trim();
        const filtered = provisioningLogs.filter((row) => {
          if (tenantId && row.tenant_id !== tenantId) return false;
          if (action && row.action !== action) return false;
          return true;
        });
        return paginate(filtered, Number(query.page ?? 1), 10) as T;
      }

      if (path === '/api/v1/audit/security' && method === 'GET') {
        const tenantId = String(query.tenant_id ?? '').trim();
        const canteenId = String(query.canteen_id ?? '').trim().toLowerCase();
        const actionType = String(query.action_type ?? '').trim();
        const filtered = securityLogs.filter((row) => {
          if (tenantId && row.tenant_id !== tenantId) return false;
          if (canteenId && row.canteen_id.toLowerCase() !== canteenId) return false;
          if (actionType && row.action_type !== actionType) return false;
          return true;
        });
        return paginate(filtered, Number(query.page ?? 1), 10) as T;
      }

      throw normalizeApiError(404, { error: `Unknown mock endpoint: ${method} ${path}` });
    },
  };
}
