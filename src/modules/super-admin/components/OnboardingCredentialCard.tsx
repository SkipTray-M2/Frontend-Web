import { CheckCircle2 } from 'lucide-react';
import { CopyableField } from '../../../components/ui';
import { formatTenantDomain } from '../../../core/utils/formatters';

interface OnboardingCredentialCardProps {
  universityName: string;
  tenantSlug: string;
  adminName: string;
  email: string;
  temporaryPassword?: string;
}

export function OnboardingCredentialCard({
  universityName,
  tenantSlug,
  adminName,
  email,
  temporaryPassword,
}: OnboardingCredentialCardProps) {
  const portalUrl = `https://${formatTenantDomain(tenantSlug)}`;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
        <div>
          <p className="font-medium">University Admin Provisioned</p>
          <p className="mt-0.5 text-xs text-emerald-800">
            Share these one-time credentials with <strong>{adminName}</strong> ({universityName}).
            They will be required to rotate this password on first sign-in.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <CopyableField label="University Portal URL" value={portalUrl} />
        <CopyableField label="Institutional Email" value={email} />
        {temporaryPassword ? (
          <CopyableField label="Temporary Password" value={temporaryPassword} />
        ) : (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            No temporary password was returned in the API response.
          </p>
        )}
      </div>
    </div>
  );
}
