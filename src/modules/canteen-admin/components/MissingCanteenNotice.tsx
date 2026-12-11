import { Card, CardBody, ErrorBanner } from '../../../components/ui';

export function MissingCanteenNotice() {
  return (
    <Card>
      <CardBody>
        <ErrorBanner
          title="No Canteen Assigned"
          message="Your Canteen Admin account is not linked to a canteen yet. Contact your University Admin to assign your canteen before managing menus, inventory, or staff."
        />
      </CardBody>
    </Card>
  );
}
