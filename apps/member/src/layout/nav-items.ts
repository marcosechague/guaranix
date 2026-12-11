import { t } from '@guaranix/shared';
import {
  CalendarDays,
  Dumbbell,
  House,
  TrendingUp,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** `workouts`: only while the box uses WOD and marks. `progress`: with marks or exercise progress. */
  needs?: 'workouts' | 'progress';
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: t('member.nav.home'), icon: House },
  { to: '/reservar', label: t('member.nav.book'), icon: CalendarDays },
  { to: '/wod', label: t('member.nav.wod'), icon: Dumbbell, needs: 'workouts' },
  { to: '/progreso', label: t('member.nav.progress'), icon: TrendingUp, needs: 'progress' },
  { to: '/perfil', label: t('member.nav.profile'), icon: UserRound },
];

export interface BoxModules {
  workoutsEnabled: boolean | undefined;
  progressEnabled: boolean | undefined;
}

/**
 * Progreso shows marks from the WOD and exercise progress (decision 0020), so it
 * stays while either is on. Until the box loads everything shows, so a CrossFit
 * box never sees its tabs blink.
 */
export function showsProgress({ workoutsEnabled, progressEnabled }: BoxModules): boolean {
  return workoutsEnabled !== false || progressEnabled !== false;
}

export function navItemsFor(modules: BoxModules): readonly NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (item.needs === 'workouts') return modules.workoutsEnabled !== false;
    if (item.needs === 'progress') return showsProgress(modules);
    return true;
  });
}
