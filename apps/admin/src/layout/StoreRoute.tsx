import { useBoxClock } from '@guaranix/ui/data';
import { Navigate, Outlet } from 'react-router';
import { canFrontDesk } from '../lib/roles';
import { PageSkeleton } from './PageSkeleton';

/** The store needs it in the box's GuaraniX plan; without it, or for coaches, back home. */
export function StoreRoute() {
  const { storeEnabled, role } = useBoxClock();
  if (storeEnabled === undefined) return <PageSkeleton />;
  return storeEnabled && canFrontDesk(role) ? <Outlet /> : <Navigate to="/" replace />;
}
