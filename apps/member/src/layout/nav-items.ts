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
  /** Shown only while the box uses WOD and marks. */
  workouts?: true;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: t('member.nav.home'), icon: House },
  { to: '/reservar', label: t('member.nav.book'), icon: CalendarDays },
  { to: '/wod', label: t('member.nav.wod'), icon: Dumbbell, workouts: true },
  { to: '/progreso', label: t('member.nav.progress'), icon: TrendingUp, workouts: true },
  { to: '/perfil', label: t('member.nav.profile'), icon: UserRound },
];

/** Until the box loads everything shows, so a CrossFit box never sees its tabs blink. */
export function navItemsFor(workoutsEnabled: boolean | undefined): readonly NavItem[] {
  return NAV_ITEMS.filter((item) => !item.workouts || workoutsEnabled !== false);
}
