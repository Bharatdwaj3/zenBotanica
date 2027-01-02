import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Leaf, LayoutDashboard, Calendar } from 'lucide-react';
import { fetchUser } from '../store/avatarSlice';
import { useTendings } from '../hooks/useTendings';
import TendingsSection from '../features/TendingsSection';
import SpecimensSection from '../features/SpecimensSection';
import Dashboard from '../features/Dashboard';
import { TENDER_ROLES } from '../features/dashboardData';
import MemberFolio from '../components/MemberFolio';
import ProfileBanner from '../components/ProfileBanner';
import { firstName } from '../util/displayName';

// The profile page is the member's dashboard. Apprentices and botanists keep the tendings table as a second tab; curators keep System Tendings and Plants.
export default function Profile() {
  const dispatch = useDispatch();
  const { user, loading } = useSelector((state) => state.avatar);
  const [section, setSection] = useState('overview');

  useEffect(() => {
    if (!user) dispatch(fetchUser());
  }, [user, dispatch]);

  const isAdmin = user?.role === 'curator';
  const tendingsState = useTendings(isAdmin);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#BECAA3]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#46000B] border-t-transparent" />
      </div>
    );
  }

  const hasTendings = isAdmin || TENDER_ROLES.includes(user.role);
  const activeTendingCount = tendingsState.tendings.filter((tending) => !tending.returnedAt).length;
  const wiltingCount = tendingsState.tendings.filter(tendingsState.isWilting).length;

  // sharp hairline segments; the active one carries a 2px Temptress rule
  const btn = (on) =>
    `flex items-center gap-2 rounded-[3px] border border-b-2 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
      on ? 'border-[#00281B]/25 border-b-[#46000B] bg-[#F5E7C8] text-[#46000B]' : 'border-[#00281B]/25 text-[#00281B]/70 hover:text-[#46000B]'
    }`;

  const overview = section === 'overview';
  const title = overview ? 'Dashboard' : isAdmin ? 'System Ledger' : 'Tendings & Activity';
  const subtitle = overview ? `Welcome back, ${firstName(user)}.` : isAdmin ? 'Everything tended across the grove.' : 'Your active tendings, history and dues.';

  return (
    <MemberFolio
      banner={
        <ProfileBanner
          user={user}
          tendingsCount={hasTendings && !isAdmin && !tendingsState.loading ? activeTendingCount : null}
          onTendings={hasTendings ? () => setSection('tendings') : undefined}
        />
      }
      title={title}
      subtitle={subtitle}
      stats={section === 'tendings' && !isAdmin && !tendingsState.loading ? [
        { label: 'Active Tendings', value: activeTendingCount },
        { label: 'Wilting', value: wiltingCount, danger: wiltingCount > 0 },
      ] : null}
    >
      {hasTendings && (
        <div className="mb-6 flex min-w-0 flex-wrap gap-2">
          <button onClick={() => setSection('overview')} className={btn(overview)}>
            <LayoutDashboard size={14} /> Overview
          </button>
          <button onClick={() => setSection('tendings')} className={btn(section === 'tendings')}>
            <Calendar size={14} /> {isAdmin ? 'System Tendings' : 'Tendings'}
          </button>
          {isAdmin && (
            <button onClick={() => setSection('specimens')} className={btn(section === 'specimens')}>
              <Leaf size={14} /> Plants
            </button>
          )}
        </div>
      )}

      {overview && <Dashboard role={user.role} onOpenTendings={hasTendings ? () => setSection('tendings') : undefined} />}

      {section === 'tendings' && <TendingsSection isAdmin={isAdmin} {...tendingsState} />}

      {section === 'specimens' && isAdmin && <SpecimensSection />}
    </MemberFolio>
  );
}
