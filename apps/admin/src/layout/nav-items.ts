import { t } from '@guaranix/shared';
import type { CheckInModes } from '@guaranix/shared/api';
import {
  ChartColumnBig,
  CalendarDays,
  DoorOpen,
  Dumbbell,
  LayoutDashboard,
  ScanLine,
  MessageCircleQuestion,
  QrCode,
  Ticket,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Gets its own tab on phones; everything else goes under "Más". */
  phoneTab?: true;
  /** Shown only while the box uses this way of checking in. */
  checkInMode?: keyof CheckInModes;
  /** Shown only while the box uses WOD and marks. */
  workouts?: true;
  /** Shown only once the box has a turnstile or door (decision 0019). */
  accessDoors?: true;
  /** Money and figures of the whole center: owners and administrators only. */
  managers?: true;
}

/** Tabs that fit in one row on a 360 px phone, next to "Más". */
export const PHONE_TAB_LIMIT = 4;

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: t('admin.nav.home'), icon: LayoutDashboard, phoneTab: true },
  { to: '/alumnos', label: t('admin.nav.members'), icon: Users, phoneTab: true },
  { to: '/clases', label: t('admin.nav.classes'), icon: CalendarDays, phoneTab: true },
  { to: '/entrada', label: t('admin.nav.checkIn'), icon: ScanLine, checkInMode: 'desk' },
  { to: '/wod', label: t('admin.nav.wod'), icon: Dumbbell, workouts: true },
  { to: '/cobros', label: t('admin.nav.payments'), icon: Wallet, phoneTab: true },
  { to: '/planes', label: t('admin.nav.plans'), icon: Ticket },
  { to: '/reportes', label: t('admin.nav.reports'), icon: ChartColumnBig, managers: true },
  { to: '/accesos', label: t('admin.nav.access'), icon: DoorOpen, accessDoors: true },
  { to: '/mi-qr', label: t('admin.nav.myQr'), icon: QrCode, checkInMode: 'staff' },
];

/** Brodi shows the box's money, so only owners and administrators get the link. */
export const BRODI_NAV_ITEM: NavItem = {
  to: '/brodi',
  label: t('admin.nav.brodi'),
  icon: MessageCircleQuestion,
};

/** What the phone bar shows as tabs and what goes under "Más", in sidebar order. */
export function splitForPhone(items: readonly NavItem[]) {
  const tabs = items.filter((item) => item.phoneTab).slice(0, PHONE_TAB_LIMIT);
  return { tabs, more: items.filter((item) => !tabs.includes(item)) };
}

/** Drops what the box turned off in Ajustes; until the box loads, everything shows. */
export function navItemsFor(
  modes: CheckInModes | undefined,
  workoutsEnabled?: boolean,
  hasAccessDoors = false,
  isManager = false,
): readonly NavItem[] {
  return NAV_ITEMS.filter(
    (item) =>
      (!item.checkInMode || !modes || modes[item.checkInMode]) &&
      (!item.workouts || workoutsEnabled !== false) &&
      (!item.accessDoors || hasAccessDoors) &&
      (!item.managers || isManager),
  );
}
