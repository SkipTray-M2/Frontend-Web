import { useEffect, useState, type ReactNode } from 'react';
import { StatusIllustration } from '../../../components/graphics';
import { Card, CardBody } from '../../../components/ui';

const PHONE_USER_AGENT_REGEX = /Android.*Mobile|iPhone|iPod|Windows Phone|BlackBerry/i;
const MIN_ALLOWED_WIDTH_PX = 768;

function isPhoneClient(): boolean {
  if (typeof window === 'undefined') return false;
  const isNarrowViewport = window.innerWidth < MIN_ALLOWED_WIDTH_PX;
  const isPhoneUa = PHONE_USER_AGENT_REGEX.test(navigator.userAgent);
  return isNarrowViewport || isPhoneUa;
}

export function PhoneAccessGate({ children }: { children: ReactNode }) {
  const [blocked, setBlocked] = useState<boolean>(() => isPhoneClient());

  useEffect(() => {
    const handleResize = () => {
      setBlocked(isPhoneClient());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (blocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <Card className="w-full max-w-md">
          <CardBody className="p-8 text-center">
            <StatusIllustration variant="phone-denied" />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-rose-600">
              Device Restricted
            </p>
            <h1 className="mt-1 text-lg font-semibold text-slate-900">
              Desktop or Tablet Required
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Access to the Super Admin Control Plane is denied on phones. Please open this portal
              from a laptop, desktop, or tablet browser ({MIN_ALLOWED_WIDTH_PX}px or wider).
            </p>
          </CardBody>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
