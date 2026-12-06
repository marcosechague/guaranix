import { useBoxClock } from '@guaranix/ui/data';
import { Navigate, Outlet } from 'react-router';

/** WOD screens of a box that turned them off in Ajustes go back home instead of showing empty. */
export function WorkoutsRoute() {
  return useBoxClock().workoutsEnabled === false ? <Navigate to="/" replace /> : <Outlet />;
}
