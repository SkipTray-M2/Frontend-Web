import type { PillTone } from '../../../components/ui';
import type { ProvisioningAuditAction, SecurityAuditActionType } from '../../../types/enums';

export function getProvisioningActionTone(action: ProvisioningAuditAction): PillTone {
  switch (action) {
    case 'TENANT_CREATED':
    case 'UNI_ADMIN_PROVISIONED':
    case 'CANTEEN_ADMIN_PROVISIONED':
    case 'STAFF_PROVISIONED':
      return 'indigo';
    case 'TENANT_STATUS_TOGGLED':
    case 'TENANT_SETTINGS_UPDATED':
      return 'amber';
    case 'STRIKES_RESET':
    case 'PASSWORD_ROTATED':
      return 'emerald';
    default:
      return 'slate';
  }
}

export function getSecurityActionTone(actionType: SecurityAuditActionType): PillTone {
  switch (actionType) {
    case 'VERIFICATION_SUCCESS':
      return 'emerald';
    case 'OTP_LOCKED':
    case 'VERIFICATION_FAILED':
      return 'rose';
    case 'COLLECTION_OVERRIDE':
    case 'MANUAL_LOCKOUT_RESET':
      return 'amber';
    case 'OTP_GENERATED':
      return 'indigo';
    default:
      return 'slate';
  }
}
