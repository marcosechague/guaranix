import { useBoxClock } from '@guaranix/ui/data';
import { Navigate, Outlet } from 'react-router';
import { showsProgress } from './nav-items';

/** Progreso of a box with neither WOD marks nor exercise progress goes back home. */
export function ProgressRoute() {
  return showsProgress(useBoxClock()) ? <Outlet /> : <Navigate to="/" replace />;
}
