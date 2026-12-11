import { t } from '@guaranix/shared';
import { BottomBar, classNames } from '@guaranix/ui';
import { NavLink } from 'react-router';
import { useBoxClock } from '@guaranix/ui/data';
import { navItemsFor } from './nav-items';

const GRID_COLUMNS: Record<number, string> = {
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

/** Bottom tabs on phones; tablets and desktops use the side rail instead. */
export function TabBar() {
  const items = navItemsFor(useBoxClock());
  return (
    <BottomBar as="nav" aria-label={t('member.nav.label')} className="md:hidden">
      <ul
        className={classNames('mx-auto grid max-w-md', GRID_COLUMNS[items.length] ?? 'grid-cols-5')}
      >
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                classNames(
                  'flex min-h-16 flex-col items-center justify-center gap-1 text-micro font-semibold',
                  'transition-press active:scale-95',
                  isActive ? 'text-accent-text' : 'text-text-secondary hover:text-text',
                )
              }
            >
              <Icon aria-hidden="true" size={22} strokeWidth={1.75} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </BottomBar>
  );
}
