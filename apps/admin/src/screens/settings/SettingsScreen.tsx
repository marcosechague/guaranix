import { t } from '@guaranix/shared';
import { Page, PageHeader, Skeleton } from '@guaranix/ui';
import { LoadError, useBoxClock, usePaymentDetails } from '@guaranix/ui/data';
import { useBoxFeatures } from '../../api/box-features';
import { useCheckInPolicy } from '../../api/check-in-settings';
import { useBookingPolicy } from '../../api/queries';
import { canCoach, canManage } from '../../lib/roles';
import { AccessDoorsCard } from './AccessDoorsCard';
import { BookingPolicyCard } from './BookingPolicyCard';
import { BoxFeaturesCard } from './BoxFeaturesCard';
import { CardPaymentsCard } from './CardPaymentsCard';
import { CheckInModesCard } from './CheckInModesCard';
import { LocationsCard } from './LocationsCard';
import { PaymentDetailsCard } from './PaymentDetailsCard';
import { ProgramsCard } from './ProgramsCard';
import { ProgressExercisesCard } from './ProgressExercisesCard';
import { SchedulesCard } from './SchedulesCard';

export function SettingsScreen() {
  const { role, progressEnabled } = useBoxClock();
  const policy = useBookingPolicy();
  const checkIn = useCheckInPolicy();
  const features = useBoxFeatures();
  const paymentDetails = usePaymentDetails();
  const editable = canManage(role);
  return (
    <Page layout="panel">
      <PageHeader
        size="large"
        title={t('admin.settings.title')}
        subtitle={t('admin.settings.subtitle')}
      />
      {policy.isPending ? (
        <Skeleton className="h-72 rounded-xl" />
      ) : policy.isError ? (
        <LoadError error={policy.error} onRetry={() => void policy.refetch()} />
      ) : (
        <BookingPolicyCard policy={policy.data} editable={editable} />
      )}
      {checkIn.isPending ? (
        <Skeleton className="h-72 rounded-xl" />
      ) : checkIn.isError ? (
        <LoadError error={checkIn.error} onRetry={() => void checkIn.refetch()} />
      ) : (
        <CheckInModesCard policy={checkIn.data} editable={editable} />
      )}
      {features.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : features.isError ? (
        <LoadError error={features.error} onRetry={() => void features.refetch()} />
      ) : (
        <BoxFeaturesCard features={features.data} editable={editable} />
      )}
      {progressEnabled ? <ProgressExercisesCard editable={canCoach(role)} /> : null}
      <ProgramsCard editable={editable} />
      <LocationsCard editable={editable} />
      <AccessDoorsCard editable={editable} />
      <SchedulesCard editable={editable} />
      {paymentDetails.isPending ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : paymentDetails.isError ? (
        <LoadError error={paymentDetails.error} onRetry={() => void paymentDetails.refetch()} />
      ) : (
        <PaymentDetailsCard details={paymentDetails.data} editable={editable} />
      )}
      {editable ? <CardPaymentsCard isOwner={role === 'box_owner'} /> : null}
    </Page>
  );
}
