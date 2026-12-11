import type {
  ConsumerStrikeDto,
  MeProfileDto,
  ProvisionCanteenAdminRequest,
  ProvisionCanteenAdminResponse,
  ProvisionUniAdminRequest,
  ProvisionUniAdminResponse,
  ResetStrikesRequest,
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
  MenuItemDto,
  UpdateCanteenRequest,
  UpdateSoldOutRequest,
  UpdateSpecialRequest,
} from '../../types/canteens';
import type { PaginatedResponse } from '../../types/common';
import type {
  BatchPrepareRequest,
  BatchPrepareResponse,
  BroadcastDelayRequest,
  BroadcastDelayResponse,
  KitchenOrderDto,
  KitchenQueueResponse,
  OverrideCollectionRequest,
  ResetOtpAttemptsResponse,
  UpdateOrderStatusRequest,
  VerifyPickupRequest,
  VerifyPickupResponse,
} from '../../types/orders';
import type { PlatformMetricsDto } from '../../types/platform';
import type {
  CreateTenantRequest,
  PatchSuperAdminTenantRequest,
  TenantDto,
  TenantSettingsDto,
  TenantStatusResponseDto,
  ToggleTenantStatusRequest,
  UpdateTenantSettingsRequest,
} from '../../types/tenants';
import { getAuthAdapter } from '../auth/authAdapter';
import { generateTempPassword } from '../utils/formatters';
import { isValidEmail, isValidHexColor, isValidIanaTimezone, isValidSlug } from '../utils/validators';
import { normalizeApiError } from './errors';
import {
  getActiveTenantSlug,
  notifyUnauthorized,
  type ApiTransport,
  type RequestOptions,
} from './transport';

interface MockTenantRecord extends TenantDto {
  active_orders_count: number;
}

type CampusUserRole = 'STUDENT' | 'TEACHER' | 'GUEST' | 'STAFF' | 'CANTEEN_ADMIN';

interface CampusUserDto {
  id: string;
  email: string;
  full_name: string;
  name?: string;
  role: CampusUserRole;
  canteen_id: string | null;
  canteen_name: string | null;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
}

interface CreateCampusUserRequest {
  email: string;
  full_name: string;
  role: CampusUserRole;
  canteen_id?: string;
}

interface CreateCampusUserResponse extends CampusUserDto {
  temporary_password?: string;
}

interface BulkCsvRowError {
  row: number;
  email: string;
  reason: string;
}

interface BulkCsvUploadResponse {
  created_count: number;
  failed_count: number;
  errors: BulkCsvRowError[];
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

  const campusUsers: (CampusUserDto & { tenant_id: string })[] = [
    {
      id: '66666666-6666-4666-8666-666666666661',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      email: 'aarav.sharma@rvce.edu',
      full_name: 'Aarav Sharma',
      name: 'Aarav Sharma',
      role: 'STUDENT',
      canteen_id: null,
      canteen_name: null,
      is_active: true,
      must_change_password: false,
      created_at: '2026-10-15T09:10:00Z',
    },
    {
      id: '66666666-6666-4666-8666-666666666663',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      email: 'raghavendra.k@rvce.edu',
      full_name: 'Dr. Raghavendra K',
      name: 'Dr. Raghavendra K',
      role: 'TEACHER',
      canteen_id: null,
      canteen_name: null,
      is_active: true,
      must_change_password: false,
      created_at: '2026-10-18T11:30:00Z',
    },
    {
      id: '77777777-7777-4777-8777-777777777771',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      email: 'visitor.alumni@rvce.edu',
      full_name: 'Sneha Iyer',
      name: 'Sneha Iyer',
      role: 'GUEST',
      canteen_id: null,
      canteen_name: null,
      is_active: true,
      must_change_password: true,
      created_at: '2026-11-05T14:20:00Z',
    },
    {
      id: '55555555-5555-4555-8555-555555555551',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      email: 'staff@rvce.edu',
      full_name: 'Karthik S',
      name: 'Karthik S',
      role: 'STAFF',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      canteen_name: 'Main Mess Hall',
      is_active: true,
      must_change_password: false,
      created_at: '2026-10-14T08:00:00Z',
    },
    {
      id: '44444444-4444-4444-8444-444444444441',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      email: 'meera.nair@rvce.edu',
      full_name: 'Meera Nair',
      name: 'Meera Nair',
      role: 'CANTEEN_ADMIN',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      canteen_name: 'Main Mess Hall',
      is_active: true,
      must_change_password: false,
      created_at: '2026-10-13T09:05:00Z',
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

  let newStaffMustChangePassword = true;

  const canteens: CanteenDto[] = [
    {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      name: 'Main Mess Hall',
      code: 'MMH-01',
      is_active: true,
      assigned_canteen_admin: {
        id: '44444444-4444-4444-8444-444444444441',
        name: 'Vikram Hegde',
        email: 'canteenadmin@rvce.edu',
      },
      active_orders_count: 6,
      created_at: '2026-10-15T09:00:00Z',
    },
    {
      id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      name: 'Kiosk Express North',
      code: 'KEN-02',
      is_active: true,
      assigned_canteen_admin: null,
      active_orders_count: 0,
      created_at: '2026-11-05T11:30:00Z',
    },
  ];

  const strikes: ConsumerStrikeDto[] = [
    {
      user_id: '66666666-6666-4666-8666-666666666661',
      name: 'Aarav Sharma',
      id_number: '1RV23CS014',
      email: 'student@rvce.edu',
      role: 'STUDENT',
      strike_count: 3,
      suspended_until: new Date(Date.now() + 38 * 3600 * 1000).toISOString(),
      last_strike_at: '2026-12-02T14:20:00Z',
      last_strike_reason: 'Repeated no-show on READY lunch order #942',
    },
    {
      user_id: '66666666-6666-4666-8666-666666666662',
      name: 'Priya Menon',
      id_number: '1RV22EC089',
      email: 'priya.m@rvce.edu',
      role: 'STUDENT',
      strike_count: 2,
      suspended_until: null,
      last_strike_at: '2026-12-01T12:45:00Z',
      last_strike_reason: 'Uncollected breakfast slot order',
    },
  ];

  const strikeAuditLogs: StrikeAuditLogDto[] = [
    {
      id: 'sa-1',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      user_id: '66666666-6666-4666-8666-666666666661',
      user_name: 'Aarav Sharma',
      id_number: '1RV23CS014',
      actor_id: null,
      actor_name: 'Automated No-Show Sweep',
      action: 'SUSPENSION_APPLIED',
      delta: 1,
      strikes_after: 3,
      reason: '3rd no-show within 14-day window (48h cooldown)',
      created_at: '2026-12-02T14:20:05Z',
    },
    {
      id: 'sa-2',
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      user_id: '66666666-6666-4666-8666-666666666662',
      user_name: 'Priya Menon',
      id_number: '1RV22EC089',
      actor_id: null,
      actor_name: 'Automated No-Show Sweep',
      action: 'STRIKE_ADDED',
      delta: 1,
      strikes_after: 2,
      reason: 'Order #881 unclaimed past grace window',
      created_at: '2026-12-01T12:45:00Z',
    },
  ];

  const kitchenOrders: KitchenOrderDto[] = [
    {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      order_number: 1004,
      status: 'PLACED',
      pickup_time: '01:00 PM - 01:30 PM',
      target_ready_by_time: new Date(Date.now() + 9 * 60 * 1000).toISOString(),
      is_takeaway: true,
      created_at: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
      items: [
        { id: 'oi-1', menu_item_id: 'mi-1', name: 'Masala Dosa', quantity: 2, is_veg: true },
        { id: 'oi-2', menu_item_id: 'mi-4', name: 'Filter Coffee', quantity: 1, is_veg: true },
      ],
      otp_attempts_remaining: 5,
    },
    {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd2',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      order_number: 1002,
      status: 'ACCEPTED',
      pickup_time: '01:00 PM - 01:30 PM',
      target_ready_by_time: new Date(Date.now() + 6 * 60 * 1000).toISOString(),
      is_takeaway: false,
      created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      items: [
        {
          id: 'oi-3',
          menu_item_id: 'mi-2',
          name: 'Chicken Biryani Bowl',
          quantity: 1,
          is_veg: false,
          notes: 'Extra raita',
        },
      ],
      otp_attempts_remaining: 5,
    },
    {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd3',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      order_number: 1003,
      status: 'ACCEPTED',
      pickup_time: '01:00 PM - 01:30 PM',
      target_ready_by_time: new Date(Date.now() + 7 * 60 * 1000).toISOString(),
      is_takeaway: true,
      created_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
      items: [
        { id: 'oi-4', menu_item_id: 'mi-3', name: 'Paneer Tikka Roll', quantity: 2, is_veg: true },
      ],
      otp_attempts_remaining: 5,
    },
    {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      order_number: 1001,
      status: 'PREPARING',
      pickup_time: '12:30 PM - 01:00 PM',
      target_ready_by_time: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
      is_takeaway: false,
      created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      items: [
        { id: 'oi-5', menu_item_id: 'mi-1', name: 'Masala Dosa', quantity: 1, is_veg: true },
      ],
      otp_attempts_remaining: 5,
    },
    {
      id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd5',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      order_number: 999,
      status: 'READY',
      pickup_time: '12:30 PM - 01:00 PM',
      target_ready_by_time: new Date(Date.now() - 1 * 60 * 1000).toISOString(),
      is_takeaway: true,
      created_at: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
      items: [
        { id: 'oi-6', menu_item_id: 'mi-3', name: 'Paneer Tikka Roll', quantity: 1, is_veg: true },
        { id: 'oi-7', menu_item_id: 'mi-4', name: 'Filter Coffee', quantity: 2, is_veg: true },
      ],
      otp_locked: false,
      otp_attempts_remaining: 5,
    },
  ];

  const menuItems: MenuItemDto[] = [
    {
      id: 'mi-1',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      name: 'Masala Dosa',
      short_description: 'Crisp fermented rice crepe filled with spiced potato masala and served with chutney.',
      category: 'South Indian',
      price: 55,
      is_veg: true,
      is_sold_out: false,
      is_special: true,
      special_tag: 'Fresh Batch',
      special_expires_at: null,
      updated_at: '2026-12-03T07:00:00Z',
    },
    {
      id: 'mi-2',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      name: 'Chicken Biryani Bowl',
      short_description: 'Aromatic basmati rice layered with marinated chicken and raita.',
      category: 'Meals & Bowls',
      price: 140,
      is_veg: false,
      is_sold_out: false,
      is_special: true,
      special_tag: "Chef's Pick",
      special_expires_at: null,
      updated_at: '2026-12-03T07:00:00Z',
    },
    {
      id: 'mi-3',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      name: 'Paneer Tikka Roll',
      short_description: 'Char-grilled cottage cheese wrapped in flaky paratha with mint sauce.',
      category: 'Quick Bites',
      price: 90,
      is_veg: true,
      is_sold_out: false,
      is_special: false,
      special_tag: null,
      special_expires_at: null,
      updated_at: '2026-12-03T07:00:00Z',
    },
    {
      id: 'mi-4',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      name: 'Filter Coffee',
      short_description: null,
      category: 'Beverages',
      price: 25,
      is_veg: true,
      is_sold_out: false,
      is_special: false,
      special_tag: null,
      special_expires_at: null,
      updated_at: '2026-12-03T07:00:00Z',
    },
    {
      id: 'mi-5',
      canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      name: 'Samosa Chaat',
      short_description: 'Crushed crispy samosas topped with spiced chickpeas, yogurt, and tamarind drizzle.',
      category: 'Snacks',
      price: 45,
      is_veg: true,
      is_sold_out: true,
      is_special: false,
      special_tag: null,
      special_expires_at: null,
      updated_at: '2026-12-03T07:00:00Z',
    },
  ];

  return {
    async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
      const method = options.method ?? 'GET';
      const query = options.query ?? {};
      const authAdapter = await getAuthAdapter();
      const session = await authAdapter.getSession();

      if (path === '/api/v1/tenants/current/settings' && method === 'GET' && !session) {
        const reqSlug = options.tenantSlug ?? getActiveTenantSlug();
        const found = tenants.find((t) => t.slug === reqSlug) ?? tenants[0]!;
        return { ...found.settings, slug: found.slug } as T;
      }

      if (!session || session.access_token === 'mock-expired-token') {
        if (!options.skipUnauthorizedRedirect) {
          notifyUnauthorized();
        }
        throw normalizeApiError(401, { code: 'TOKEN_EXPIRED' });
      }

      const resolveMeProfile = (): MeProfileDto => {
        if (session.access_token === 'mock-uni-admin-token') {
          return {
            id: session.user.id,
            name: 'Ananya Rao',
            email: session.user.email,
            role: 'UNI_ADMIN',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            tenant_slug: 'rvce',
            canteen_id: null,
            must_change_password: false,
            avatar_url: null,
          };
        }
        if (session.access_token === 'mock-staff-token') {
          return {
            id: session.user.id,
            name: 'Karthik S',
            email: session.user.email,
            role: 'STAFF',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            tenant_slug: 'rvce',
            canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
            must_change_password: false,
            avatar_url: null,
          };
        }
        if (session.access_token === 'mock-canteen-admin-token') {
          return {
            id: session.user.id,
            name: 'Vikram Hegde',
            email: session.user.email,
            role: 'CANTEEN_ADMIN',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            tenant_slug: 'rvce',
            canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
            must_change_password: false,
            avatar_url: null,
          };
        }
        if (session.access_token === 'mock-new-staff-token') {
          return {
            id: session.user.id,
            name: 'Divya Nair',
            email: session.user.email,
            role: 'STAFF',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            tenant_slug: 'rvce',
            canteen_id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
            must_change_password: newStaffMustChangePassword,
            avatar_url: null,
          };
        }
        if (session.access_token === 'mock-student-token') {
          return {
            id: session.user.id,
            name: 'Aarav Sharma',
            email: session.user.email,
            role: 'STUDENT',
            tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
            tenant_slug: 'rvce',
            canteen_id: null,
            must_change_password: false,
            avatar_url: null,
          };
        }
        return {
          id: session.user.id,
          name: 'Platform Root Admin',
          email: session.user.email,
          role: 'SUPER_ADMIN',
          tenant_id: null,
          tenant_slug: null,
          canteen_id: null,
          must_change_password: false,
          avatar_url: null,
        };
      };

      const me = resolveMeProfile();

      if (path === '/api/v1/accounts/me' && method === 'GET') {
        return me as T;
      }

      if (path === '/api/v1/accounts/complete-password-setup' && method === 'POST') {
        if (session.access_token === 'mock-new-staff-token') {
          newStaffMustChangePassword = false;
        }
        const tenant = tenants.find((t) => t.id === me.tenant_id) ?? tenants[0]!;
        provisioningLogs.unshift({
          id: `p-log-${Date.now()}`,
          tenant_id: tenant.id,
          tenant_name: tenant.name,
          tenant_slug: tenant.slug,
          actor_id: me.id,
          actor_name: me.name,
          target_user_id: me.id,
          target_user_name: me.name,
          canteen_id: me.canteen_id,
          canteen_name: null,
          action: 'PASSWORD_ROTATED',
          target_role: me.role,
          ip_address: '127.0.0.1',
          metadata: { must_change_password: false },
          created_at: new Date().toISOString(),
        });
        return { must_change_password: false } as T;
      }

      // Current tenant branding settings (used by UNI_ADMIN, STAFF, CANTEEN_ADMIN)
      if (path === '/api/v1/tenants/current/settings') {
        const tenant =
          tenants.find((t) => t.id === me.tenant_id) ??
          tenants.find((t) => t.slug === (options.tenantSlug ?? getActiveTenantSlug())) ??
          tenants[0]!;
        if (method === 'GET') {
          return { ...tenant.settings, slug: tenant.slug } as T;
        }
        if (method === 'PUT') {
          if (me.role !== 'UNI_ADMIN') {
            throw normalizeApiError(403, { error: 'Only University Admins may update branding.' });
          }
          const payload = options.body as UpdateTenantSettingsRequest;
          if (!isValidHexColor(payload.primary_color)) {
            throw normalizeApiError(400, { code: 'INVALID_COLOR', error: 'Invalid hex color.' });
          }
          if (!isValidIanaTimezone(payload.timezone)) {
            throw normalizeApiError(400, { code: 'VALIDATION_ERROR', error: 'Invalid timezone.' });
          }
          tenant.settings = {
            display_name: payload.display_name.trim(),
            logo_url: payload.logo_url ?? null,
            primary_color: payload.primary_color.toUpperCase(),
            timezone: payload.timezone.trim(),
          };
          provisioningLogs.unshift({
            id: `p-log-${Date.now()}`,
            tenant_id: tenant.id,
            tenant_name: tenant.name,
            tenant_slug: tenant.slug,
            actor_id: me.id,
            actor_name: me.name,
            target_user_id: null,
            target_user_name: null,
            canteen_id: null,
            canteen_name: null,
            action: 'TENANT_SETTINGS_UPDATED',
            target_role: null,
            ip_address: '127.0.0.1',
            metadata: { primary_color: tenant.settings.primary_color },
            created_at: new Date().toISOString(),
          });
          return { ...tenant.settings, slug: tenant.slug } as T;
        }
      }

      // UNI_ADMIN Governance Endpoints
      if (me.role === 'UNI_ADMIN') {
        const tenant = tenants.find((t) => t.id === me.tenant_id) ?? tenants[0]!;

        if (path === '/api/v1/canteens/' && method === 'GET') {
          return canteens.filter((c) => c.tenant_id === tenant.id) as T;
        }

        if (path === '/api/v1/canteens/' && method === 'POST') {
          const payload = options.body as CreateCanteenRequest;
          const code = payload.code.trim().toUpperCase();
          if (canteens.some((c) => c.tenant_id === tenant.id && c.code === code)) {
            throw normalizeApiError(409, { code: 'CODE_EXISTS' });
          }
          const created: CanteenDto = {
            id: crypto.randomUUID(),
            tenant_id: tenant.id,
            name: payload.name.trim(),
            code,
            is_active: payload.is_active ?? true,
            assigned_canteen_admin: null,
            active_orders_count: 0,
            created_at: new Date().toISOString(),
          };
          canteens.unshift(created);
          return created as T;
        }

        const canteenItemMatch = /^\/api\/v1\/canteens\/([^/]+)\/?$/.exec(path);
        if (canteenItemMatch && method === 'PATCH') {
          const target = canteens.find(
            (c) => c.id === canteenItemMatch[1] && c.tenant_id === tenant.id,
          );
          if (!target) throw normalizeApiError(404, { error: 'Canteen not found.' });
          const payload = options.body as UpdateCanteenRequest;
          if (payload.name !== undefined) {
            const nextName = payload.name.trim();
            if (!nextName) throw normalizeApiError(400, { error: 'Canteen name is required.' });
            target.name = nextName;
          }
          if (payload.code !== undefined) {
            const nextCode = payload.code.trim().toUpperCase();
            if (!/^[A-Z0-9-]{2,16}$/.test(nextCode)) {
              throw normalizeApiError(400, { error: 'Invalid canteen code.' });
            }
            if (
              canteens.some(
                (c) => c.id !== target.id && c.tenant_id === tenant.id && c.code === nextCode,
              )
            ) {
              throw normalizeApiError(409, { code: 'CODE_EXISTS' });
            }
            target.code = nextCode;
          }
          if (payload.is_active !== undefined) {
            target.is_active = payload.is_active;
            tenant.active_canteen_count = canteens.filter(
              (c) => c.tenant_id === tenant.id && c.is_active,
            ).length;
          }
          return { ...target } as T;
        }

        if (canteenItemMatch && method === 'DELETE') {
          const idx = canteens.findIndex((c) => c.id === canteenItemMatch[1]);
          if (idx === -1) throw normalizeApiError(404, { error: 'Canteen not found.' });
          const target = canteens[idx]!;
          if (target.active_orders_count > 0) {
            throw normalizeApiError(409, {
              code: 'ACTIVE_ORDERS_EXIST',
              active_orders_count: target.active_orders_count,
            });
          }
          canteens.splice(idx, 1);
          return undefined as T;
        }

        if (path === '/api/v1/uni-admin/users/template' && method === 'GET') {
          return 'email,full_name,role,canteen_id\n' as T;
        }

        if (path === '/api/v1/uni-admin/users' && method === 'GET') {
          const q = String(query.q ?? '').trim().toLowerCase();
          const roleFilter = String(query.role ?? '').trim().toUpperCase();
          const filtered = campusUsers.filter((u) => {
            if (u.tenant_id !== tenant.id) return false;
            if (roleFilter && u.role !== roleFilter) return false;
            if (
              q &&
              !u.full_name.toLowerCase().includes(q) &&
              !u.email.toLowerCase().includes(q)
            ) {
              return false;
            }
            return true;
          });
          return paginate(filtered, Number(query.page ?? 1), 10) as T;
        }

        if (path === '/api/v1/uni-admin/users' && method === 'POST') {
          const payload = options.body as CreateCampusUserRequest;
          const normalizedEmail = payload.email.trim().toLowerCase();
          const trimmedName = payload.full_name.trim();
          const validRoles: CampusUserRole[] = [
            'STUDENT',
            'TEACHER',
            'GUEST',
            'STAFF',
            'CANTEEN_ADMIN',
          ];
          if (!isValidEmail(normalizedEmail)) {
            throw normalizeApiError(400, { error: 'Valid email address is required.' });
          }
          if (!trimmedName) {
            throw normalizeApiError(400, { error: 'Full name is required.' });
          }
          if (!validRoles.includes(payload.role)) {
            throw normalizeApiError(400, { error: 'Unsupported campus user role.' });
          }
          if (
            campusUsers.some(
              (u) => u.tenant_id === tenant.id && u.email.toLowerCase() === normalizedEmail,
            )
          ) {
            throw normalizeApiError(409, { code: 'EMAIL_EXISTS' });
          }
          const needsCanteen = payload.role === 'STAFF' || payload.role === 'CANTEEN_ADMIN';
          const linkedCanteen = payload.canteen_id
            ? canteens.find((c) => c.id === payload.canteen_id && c.tenant_id === tenant.id)
            : undefined;
          if (needsCanteen && !linkedCanteen) {
            throw normalizeApiError(400, {
              error: `A valid canteen_id is required for ${payload.role} accounts.`,
            });
          }
          const createdId = crypto.randomUUID();
          const createdAt = new Date().toISOString();
          const tempPw = generateTempPassword();
          const record: CampusUserDto & { tenant_id: string } = {
            id: createdId,
            tenant_id: tenant.id,
            email: normalizedEmail,
            full_name: trimmedName,
            name: trimmedName,
            role: payload.role,
            canteen_id: linkedCanteen?.id ?? null,
            canteen_name: linkedCanteen?.name ?? null,
            is_active: true,
            must_change_password: true,
            created_at: createdAt,
          };
          campusUsers.unshift(record);
          if (payload.role === 'CANTEEN_ADMIN' && linkedCanteen) {
            linkedCanteen.assigned_canteen_admin = {
              id: createdId,
              name: trimmedName,
              email: normalizedEmail,
            };
          }
          const res: CreateCampusUserResponse = {
            ...record,
            temporary_password: tempPw,
          };
          return res as T;
        }

        if (path === '/api/v1/uni-admin/users/bulk' && method === 'POST') {
          if (!(options.body instanceof FormData)) {
            throw normalizeApiError(400, { error: 'CSV upload requires multipart/form-data.' });
          }
          const uploaded = options.body.get('file');
          if (!(uploaded instanceof File)) {
            throw normalizeApiError(400, { error: 'CSV file field "file" is required.' });
          }
          const rawCsv = await uploaded.text();
          const lines = rawCsv
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
          if (lines.length < 2) {
            throw normalizeApiError(400, {
              error: 'CSV file must include a header row and at least one user row.',
            });
          }
          const headerCols = lines[0]!.split(',').map((h) => h.trim().toLowerCase());
          const emailIdx = headerCols.indexOf('email');
          const nameIdx = headerCols.indexOf('full_name');
          const roleIdx = headerCols.indexOf('role');
          const canteenIdx = headerCols.indexOf('canteen_id');
          if (emailIdx === -1 || nameIdx === -1 || roleIdx === -1) {
            throw normalizeApiError(400, {
              error: 'Invalid CSV header. Expected: email,full_name,role,canteen_id',
            });
          }

          const validRoles: CampusUserRole[] = [
            'STUDENT',
            'TEACHER',
            'GUEST',
            'STAFF',
            'CANTEEN_ADMIN',
          ];
          let createdCount = 0;
          const rowErrors: BulkCsvRowError[] = [];

          for (let i = 1; i < lines.length; i += 1) {
            const rowNum = i + 1;
            const cols = lines[i]!.split(',').map((c) => c.trim());
            const email = (cols[emailIdx] ?? '').toLowerCase();
            const fullName = cols[nameIdx] ?? '';
            const role = (cols[roleIdx] ?? '').toUpperCase() as CampusUserRole;
            const canteenIdRaw = canteenIdx >= 0 ? cols[canteenIdx] ?? '' : '';

            if (!isValidEmail(email)) {
              rowErrors.push({ row: rowNum, email: email || '—', reason: 'Invalid email format.' });
              continue;
            }
            if (!fullName) {
              rowErrors.push({ row: rowNum, email, reason: 'Missing full_name.' });
              continue;
            }
            if (!validRoles.includes(role)) {
              rowErrors.push({
                row: rowNum,
                email,
                reason: `Invalid role "${cols[roleIdx] ?? ''}". Allowed: STUDENT, TEACHER, GUEST, STAFF, CANTEEN_ADMIN.`,
              });
              continue;
            }
            if (
              campusUsers.some(
                (u) => u.tenant_id === tenant.id && u.email.toLowerCase() === email,
              )
            ) {
              rowErrors.push({ row: rowNum, email, reason: 'Email already exists in tenant.' });
              continue;
            }
            const needsCanteen = role === 'STAFF' || role === 'CANTEEN_ADMIN';
            const linkedCanteen = canteenIdRaw
              ? canteens.find((c) => c.id === canteenIdRaw && c.tenant_id === tenant.id)
              : undefined;
            if (needsCanteen && !linkedCanteen) {
              rowErrors.push({
                row: rowNum,
                email,
                reason: `Role ${role} requires a valid canteen_id.`,
              });
              continue;
            }

            campusUsers.unshift({
              id: crypto.randomUUID(),
              tenant_id: tenant.id,
              email,
              full_name: fullName,
              name: fullName,
              role,
              canteen_id: linkedCanteen?.id ?? null,
              canteen_name: linkedCanteen?.name ?? null,
              is_active: true,
              must_change_password: true,
              created_at: new Date().toISOString(),
            });
            createdCount += 1;
          }

          const result: BulkCsvUploadResponse = {
            created_count: createdCount,
            failed_count: rowErrors.length,
            errors: rowErrors,
          };
          return result as T;
        }

        if (path === '/api/v1/accounts/provision-canteen-admin' && method === 'POST') {
          const payload = options.body as ProvisionCanteenAdminRequest;
          const canteen = canteens.find((c) => c.id === payload.canteen_id);
          if (!canteen) throw normalizeApiError(404, { error: 'Canteen not found.' });
          const adminId = crypto.randomUUID();
          const createdAt = new Date().toISOString();
          canteen.assigned_canteen_admin = {
            id: adminId,
            name: payload.name.trim(),
            email: payload.email.trim().toLowerCase(),
          };
          provisioningLogs.unshift({
            id: `p-log-${Date.now()}`,
            tenant_id: tenant.id,
            tenant_name: tenant.name,
            tenant_slug: tenant.slug,
            actor_id: me.id,
            actor_name: me.name,
            target_user_id: adminId,
            target_user_name: payload.name.trim(),
            canteen_id: canteen.id,
            canteen_name: canteen.name,
            action: 'CANTEEN_ADMIN_PROVISIONED',
            target_role: 'CANTEEN_ADMIN',
            ip_address: '127.0.0.1',
            metadata: { canteen_code: canteen.code },
            created_at: createdAt,
          });
          const res: ProvisionCanteenAdminResponse = {
            id: adminId,
            name: payload.name.trim(),
            email: payload.email.trim().toLowerCase(),
            role: 'CANTEEN_ADMIN',
            tenant_id: tenant.id,
            canteen_id: canteen.id,
            must_change_password: true,
            created_at: createdAt,
          };
          return res as T;
        }

        if (path === '/api/v1/accounts/strikes' && method === 'GET') {
          const q = String(query.q ?? '').trim().toLowerCase();
          const suspendedOnly = String(query.suspended_only ?? '') === 'true';
          const filtered = strikes.filter((s) => {
            if (suspendedOnly) {
              const active = s.suspended_until && new Date(s.suspended_until).getTime() > Date.now();
              if (!active) return false;
            }
            if (
              q &&
              !s.name.toLowerCase().includes(q) &&
              !s.id_number.toLowerCase().includes(q) &&
              !s.email.toLowerCase().includes(q)
            ) {
              return false;
            }
            return true;
          });
          return paginate(filtered, Number(query.page ?? 1), 10) as T;
        }

        const resetStrikeMatch = /^\/api\/v1\/accounts\/([^/]+)\/reset-strikes$/.exec(path);
        if (resetStrikeMatch && method === 'POST') {
          const payload = options.body as ResetStrikesRequest;
          const consumer = strikes.find((s) => s.user_id === resetStrikeMatch[1]);
          if (!consumer) throw normalizeApiError(404, { error: 'Consumer not found.' });
          const previousCount = consumer.strike_count;
          consumer.strike_count = 0;
          consumer.suspended_until = null;
          const nowIso = new Date().toISOString();
          strikeAuditLogs.unshift({
            id: `sa-${Date.now()}`,
            tenant_id: tenant.id,
            user_id: consumer.user_id,
            user_name: consumer.name,
            id_number: consumer.id_number,
            actor_id: me.id,
            actor_name: me.name,
            action: 'STRIKES_RESET',
            delta: -previousCount,
            strikes_after: 0,
            reason: payload.reason,
            created_at: nowIso,
          });
          provisioningLogs.unshift({
            id: `p-log-${Date.now()}`,
            tenant_id: tenant.id,
            tenant_name: tenant.name,
            tenant_slug: tenant.slug,
            actor_id: me.id,
            actor_name: me.name,
            target_user_id: consumer.user_id,
            target_user_name: consumer.name,
            canteen_id: null,
            canteen_name: null,
            action: 'STRIKES_RESET',
            target_role: consumer.role,
            ip_address: '127.0.0.1',
            metadata: { strikes_before: previousCount, reason: payload.reason },
            created_at: nowIso,
          });
          return { ...consumer } as T;
        }

        if (path === '/api/v1/audit/strikes' && method === 'GET') {
          const q = String(query.q ?? '').trim().toLowerCase();
          const action = String(query.action ?? '').trim();
          const filtered = strikeAuditLogs.filter((row) => {
            if (row.tenant_id !== tenant.id) return false;
            if (action && row.action !== action) return false;
            if (
              q &&
              !row.user_name.toLowerCase().includes(q) &&
              !row.id_number.toLowerCase().includes(q)
            ) {
              return false;
            }
            return true;
          });
          return paginate(filtered, Number(query.page ?? 1), 10) as T;
        }

        if (path === '/api/v1/audit/provisioning' && method === 'GET') {
          const action = String(query.action ?? '').trim();
          const filtered = provisioningLogs.filter((row) => {
            if (row.tenant_id !== tenant.id) return false;
            if (action && row.action !== action) return false;
            return true;
          });
          return paginate(filtered, Number(query.page ?? 1), 10) as T;
        }

        if (path === '/api/v1/audit/security' && method === 'GET') {
          const canteenId = String(query.canteen_id ?? '').trim().toLowerCase();
          const actionType = String(query.action_type ?? '').trim();
          const filtered = securityLogs.filter((row) => {
            if (row.tenant_id !== tenant.id) return false;
            if (canteenId && row.canteen_id.toLowerCase() !== canteenId) return false;
            if (actionType && row.action_type !== actionType) return false;
            return true;
          });
          return paginate(filtered, Number(query.page ?? 1), 10) as T;
        }
      }

      // Customer Read-Only Menu Endpoints (STUDENT / TEACHER / GUEST)
      if (me.role === 'STUDENT' || me.role === 'TEACHER' || me.role === 'GUEST') {
        const tenantId = me.tenant_id ?? tenants[0]!.id;

        if (path === '/api/v1/canteens/' && method === 'GET') {
          return canteens.filter((c) => c.tenant_id === tenantId && c.is_active) as T;
        }

        const customerMenuMatch = /^\/api\/v1\/canteens\/([^/]+)\/items\/?$/.exec(path);
        if (customerMenuMatch && method === 'GET') {
          const targetCanteen = canteens.find(
            (c) => c.id === customerMenuMatch[1] && c.tenant_id === tenantId,
          );
          if (!targetCanteen) {
            throw normalizeApiError(404, { error: 'Canteen not found.' });
          }
          return menuItems.filter((m) => m.canteen_id === targetCanteen.id) as T;
        }

        throw normalizeApiError(403, { code: 'RESTRICTED_ROLE', error: 'Access denied.' });
      }

      // STAFF / CANTEEN_ADMIN Kitchen & Counter Endpoints
      if (me.role === 'STAFF' || me.role === 'CANTEEN_ADMIN') {
        const canteenId = me.canteen_id ?? 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';
        const canteen = canteens.find((c) => c.id === canteenId);

        if (path === '/api/v1/canteens/' && method === 'GET') {
          const tenantId = me.tenant_id ?? tenants[0]!.id;
          return canteens.filter((c) => c.tenant_id === tenantId) as T;
        }

        if (path === '/api/v1/orders/kitchen-queue' && method === 'GET') {
          const active = kitchenOrders.filter(
            (o) =>
              o.canteen_id === canteenId &&
              (o.status === 'PLACED' ||
                o.status === 'ACCEPTED' ||
                o.status === 'PREPARING' ||
                o.status === 'READY'),
          );
          const res: KitchenQueueResponse = {
            canteen_id: canteenId,
            canteen_name: canteen?.name ?? 'Main Mess Hall',
            estimated_wait_minutes: Math.max(5, active.length * 4),
            active_count: active.length,
            orders: active,
          };
          return res as T;
        }

        const orderStatusMatch = /^\/api\/v1\/orders\/([^/]+)\/status$/.exec(path);
        if (orderStatusMatch && method === 'PATCH') {
          const payload = options.body as UpdateOrderStatusRequest;
          const order = kitchenOrders.find((o) => o.id === orderStatusMatch[1]);
          if (!order) throw normalizeApiError(404, { error: 'Order not found.' });
          order.status = payload.status;
          if (payload.cancellation_reason) {
            order.rejection_reason = payload.cancellation_reason;
          }
          order.updated_at = new Date().toISOString();
          return { ...order } as T;
        }

        if (path === '/api/v1/orders/batch-prepare' && method === 'POST') {
          const payload = options.body as BatchPrepareRequest;
          const updatedIds: string[] = [];
          for (const order of kitchenOrders) {
            if (payload.order_ids.includes(order.id) && order.status === 'ACCEPTED') {
              order.status = 'PREPARING';
              order.updated_at = new Date().toISOString();
              updatedIds.push(order.id);
            }
          }
          const res: BatchPrepareResponse = {
            order_ids: updatedIds,
            status: 'PREPARING',
          };
          return res as T;
        }

        if (path === '/api/v1/orders/broadcast-delay' && method === 'POST') {
          const payload = options.body as BroadcastDelayRequest;
          const matchingCount = kitchenOrders.filter(
            (o) => o.pickup_time === payload.slot_label,
          ).length;
          const res: BroadcastDelayResponse = {
            notified_count: Math.max(matchingCount, 3),
            slot_label: payload.slot_label,
            delay_minutes: payload.delay_minutes,
          };
          return res as T;
        }

        if (path === '/api/v1/orders/verify-pickup' && method === 'POST') {
          const payload = options.body as VerifyPickupRequest;
          const readyOrder =
            (payload.order_id
              ? kitchenOrders.find((o) => o.id === payload.order_id)
              : kitchenOrders.find((o) => o.status === 'READY')) ?? kitchenOrders[0];

          if (!readyOrder) {
            throw normalizeApiError(404, { error: 'No READY order found to verify.' });
          }
          if (readyOrder.otp_locked) {
            throw normalizeApiError(423, { code: 'OTP_LOCKED' });
          }

          const validOtp = payload.otp === '123456';
          const validQr = Boolean(payload.qr_token && payload.qr_token.startsWith('SKIPTRAY-'));

          if (!validOtp && !validQr) {
            const nextRemaining = Math.max(0, (readyOrder.otp_attempts_remaining ?? 5) - 1);
            readyOrder.otp_attempts_remaining = nextRemaining;
            if (nextRemaining === 0) {
              readyOrder.otp_locked = true;
              throw normalizeApiError(423, { code: 'OTP_LOCKED' });
            }
            throw normalizeApiError(422, {
              code: 'INVALID_OTP',
              attempts_remaining: nextRemaining,
            });
          }

          readyOrder.status = 'COLLECTED';
          const res: VerifyPickupResponse = {
            order_id: readyOrder.id,
            order_number: readyOrder.order_number,
            status: 'COLLECTED',
            collected_at: new Date().toISOString(),
            is_takeaway: readyOrder.is_takeaway,
            items: readyOrder.items,
          };
          return res as T;
        }

        const resetOtpMatch = /^\/api\/v1\/orders\/([^/]+)\/reset-otp-attempts$/.exec(path);
        if (resetOtpMatch && method === 'POST') {
          if (me.role !== 'CANTEEN_ADMIN') {
            throw normalizeApiError(403, { error: 'Only Canteen Admins can reset OTP attempts.' });
          }
          const order = kitchenOrders.find((o) => o.id === resetOtpMatch[1]);
          if (!order) throw normalizeApiError(404, { error: 'Order not found.' });
          order.otp_locked = false;
          order.otp_attempts_remaining = 5;
          const res: ResetOtpAttemptsResponse = {
            order_id: order.id,
            otp_locked: false,
            attempts_remaining: 5,
          };
          return res as T;
        }

        const overrideMatch = /^\/api\/v1\/orders\/([^/]+)\/override-collection$/.exec(path);
        if (overrideMatch && method === 'POST') {
          const payload = options.body as OverrideCollectionRequest;
          if (!payload.id_verified || payload.reason.trim().length < 5) {
            throw normalizeApiError(400, { error: 'ID verification and reason (>= 5 chars) required.' });
          }
          const order = kitchenOrders.find((o) => o.id === overrideMatch[1]);
          if (!order) throw normalizeApiError(404, { error: 'Order not found.' });
          order.status = 'COLLECTED';
          order.otp_locked = false;
          const res: VerifyPickupResponse = {
            order_id: order.id,
            order_number: order.order_number,
            status: 'COLLECTED',
            collected_at: new Date().toISOString(),
            is_takeaway: order.is_takeaway,
            items: order.items,
          };
          return res as T;
        }

        if (path === '/api/v1/canteens/items' && method === 'GET') {
          return menuItems.filter((m) => m.canteen_id === canteenId) as T;
        }

        const canteenItemsListMatch = /^\/api\/v1\/canteens\/([^/]+)\/items\/?$/.exec(path);
        if (canteenItemsListMatch && method === 'GET') {
          return menuItems.filter((m) => m.canteen_id === canteenItemsListMatch[1]) as T;
        }

        if (canteenItemsListMatch && method === 'POST') {
          const payload = options.body as {
            name: string;
            category: string;
            price: number;
            veg_non_veg: 'VEG' | 'NON_VEG' | 'EGG';
            prep_time_minutes: number;
            gst_rate_percent?: number | null;
            hsn_code?: string | null;
            inv_product_id?: string | null;
            is_sold_out?: boolean;
            short_description?: string | null;
            description?: string;
          };
          const created: MenuItemDto = {
            id: crypto.randomUUID(),
            canteen_id: canteenItemsListMatch[1]!,
            name: payload.name.trim(),
            short_description:
              payload.short_description?.trim() || payload.description?.trim() || null,
            category: payload.category.trim(),
            price: payload.price,
            veg_non_veg: payload.veg_non_veg,
            is_veg: payload.veg_non_veg === 'VEG',
            prep_time_minutes: payload.prep_time_minutes,
            gst_rate_percent: payload.gst_rate_percent ?? null,
            hsn_code: payload.hsn_code ?? null,
            inv_product_id: payload.inv_product_id ?? null,
            is_sold_out: Boolean(payload.is_sold_out),
            is_special: false,
            special_tag: null,
            special_expires_at: null,
            updated_at: new Date().toISOString(),
          };
          menuItems.unshift(created);
          return { ...created } as T;
        }

        const canteenItemDetailMatch = /^\/api\/v1\/canteens\/([^/]+)\/items\/([^/]+)\/?$/.exec(
          path,
        );
        if (canteenItemDetailMatch && method === 'PATCH') {
          const [, targetCanteenId, targetItemId] = canteenItemDetailMatch;
          const item = menuItems.find(
            (m) => m.id === targetItemId && m.canteen_id === targetCanteenId,
          );
          if (!item) throw normalizeApiError(404, { error: 'Menu item not found.' });
          const payload = options.body as Record<string, unknown>;
          if (typeof payload.name === 'string') item.name = payload.name.trim();
          if (typeof payload.category === 'string') item.category = payload.category.trim();
          if (typeof payload.price === 'number') item.price = payload.price;
          if (typeof payload.veg_non_veg === 'string') {
            item.veg_non_veg = payload.veg_non_veg;
            item.is_veg = payload.veg_non_veg === 'VEG';
          }
          if (typeof payload.prep_time_minutes === 'number') {
            item.prep_time_minutes = payload.prep_time_minutes;
          }
          if ('gst_rate_percent' in payload) {
            item.gst_rate_percent = (payload.gst_rate_percent as number | null) ?? null;
          }
          if ('hsn_code' in payload) {
            item.hsn_code = (payload.hsn_code as string | null) ?? null;
          }
          if ('inv_product_id' in payload) {
            item.inv_product_id = (payload.inv_product_id as string | null) ?? null;
          }
          if (typeof payload.is_sold_out === 'boolean') {
            item.is_sold_out = payload.is_sold_out;
          }
          if ('short_description' in payload) {
            const rawShort = payload.short_description;
            item.short_description =
              typeof rawShort === 'string' ? rawShort.trim() || null : null;
          }
          item.updated_at = new Date().toISOString();
          return { ...item } as T;
        }

        if (canteenItemDetailMatch && method === 'DELETE') {
          const [, targetCanteenId, targetItemId] = canteenItemDetailMatch;
          const idx = menuItems.findIndex(
            (m) => m.id === targetItemId && m.canteen_id === targetCanteenId,
          );
          if (idx === -1) throw normalizeApiError(404, { error: 'Menu item not found.' });
          menuItems.splice(idx, 1);
          return undefined as T;
        }

        const specialMatch = /^\/api\/v1\/canteens\/items\/([^/]+)\/special$/.exec(path);
        if (specialMatch && method === 'PATCH') {
          const payload = options.body as UpdateSpecialRequest;
          const item = menuItems.find((m) => m.id === specialMatch[1]);
          if (!item) throw normalizeApiError(404, { error: 'Menu item not found.' });
          item.is_special = payload.is_special;
          item.special_tag = payload.is_special ? payload.special_tag ?? "Today's Special" : null;
          item.special_expires_at = payload.is_special ? payload.special_expires_at ?? null : null;
          item.updated_at = new Date().toISOString();
          return { ...item } as T;
        }

        const soldOutMatch = /^\/api\/v1\/canteens\/items\/([^/]+)\/sold-out$/.exec(path);
        if (soldOutMatch && method === 'PATCH') {
          const payload = options.body as UpdateSoldOutRequest;
          const item = menuItems.find((m) => m.id === soldOutMatch[1]);
          if (!item) throw normalizeApiError(404, { error: 'Menu item not found.' });
          item.is_sold_out = payload.is_sold_out;
          item.updated_at = new Date().toISOString();
          return { ...item } as T;
        }
      }

      if (session.access_token !== 'mock-super-admin-token') {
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

      const superAdminTenantPatchMatch = /^\/api\/v1\/super-admin\/tenants\/([^/]+)$/.exec(path);
      if (superAdminTenantPatchMatch && method === 'PATCH') {
        const tenant = tenants.find((t) => t.id === superAdminTenantPatchMatch[1]);
        if (!tenant) throw normalizeApiError(404, { error: 'Tenant not found.' });
        const rawBody = options.body as
          | PatchSuperAdminTenantRequest
          | UpdateTenantSettingsRequest;
        const payload = 'settings' in rawBody ? rawBody.settings : rawBody;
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
        return { ...tenant } as T;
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

      const tenantUniAdminsMatch = /^\/api\/v1\/super-admin\/tenants\/([^/]+)\/uni-admins$/.exec(
        path,
      );
      if (tenantUniAdminsMatch && method === 'GET') {
        const tenantId = tenantUniAdminsMatch[1]!;
        const tenant = tenants.find((t) => t.id === tenantId);
        if (!tenant) throw normalizeApiError(404, { error: 'Target university not found.' });
        const filtered = uniAdmins.filter((admin) => admin.tenant_id === tenantId);
        return paginate(filtered, Number(query.page ?? 1), 20) as T;
      }

      if (tenantUniAdminsMatch && method === 'POST') {
        const tenantId = tenantUniAdminsMatch[1]!;
        const payload = options.body as ProvisionUniAdminRequest;
        const tenant = tenants.find((t) => t.id === tenantId);
        if (!tenant) throw normalizeApiError(404, { error: 'Target university not found.' });
        if (!tenant.is_active) throw normalizeApiError(409, { code: 'TENANT_INACTIVE' });
        const normalizedEmail = payload.email.trim().toLowerCase();
        const trimmedName = payload.name.trim();
        if (uniAdmins.some((a) => a.email.toLowerCase() === normalizedEmail)) {
          throw normalizeApiError(409, { code: 'EMAIL_EXISTS' });
        }
        const issuedPassword = payload.password?.trim() ? payload.password : generateTempPassword();
        const id = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        uniAdmins.unshift({
          id,
          name: trimmedName,
          full_name: trimmedName,
          email: normalizedEmail,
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
          target_user_name: trimmedName,
          canteen_id: null,
          canteen_name: null,
          action: 'UNI_ADMIN_PROVISIONED',
          target_role: 'UNI_ADMIN',
          ip_address: '127.0.0.1',
          metadata: { email: normalizedEmail },
          created_at: createdAt,
        });
        const res: ProvisionUniAdminResponse = {
          id,
          name: trimmedName,
          full_name: trimmedName,
          email: normalizedEmail,
          role: 'UNI_ADMIN',
          tenant_id: tenant.id,
          canteen_id: null,
          must_change_password: true,
          temporary_password: issuedPassword,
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
