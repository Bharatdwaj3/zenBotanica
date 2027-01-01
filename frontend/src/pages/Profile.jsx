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

const getProfile = (user) => user?.botanist || user?.masters || user?.apprentice || null;
const firstName = (user) => {
  const profile = getProfile(user);
  if (profile?.Fname) return profile.Fname;
  if (user?.role === 'curator') return 'Curator';
  return (user?.email || 'there').split('@')[0];
};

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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const hasTendings = isAdmin || TENDER_ROLES.includes(user.role);
  const activeTendingCount = tendingsState.tendings.filter((tending) => !tending.returnedAt).length;
  const wiltingCount = tendingsState.tendings.filter(tendingsState.isWilting).length;

  const btn = (on) =>
    `flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition-colors ${
      on ? 'bg-temptress text-peach border border-temptress' : 'border border-indochine/50 text-foreground/70 hover:border-temptress'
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
        <div className="flex flex-wrap gap-2 mb-6">
          <button onClick={() => setSection('overview')} className={btn(overview)}>
            <LayoutDashboard size={16} /> Overview
          </button>
          <button onClick={() => setSection('tendings')} className={btn(section === 'tendings')}>
            <Calendar size={16} /> {isAdmin ? 'System Tendings' : 'Tendings'}
          </button>
          {isAdmin && (
            <button onClick={() => setSection('specimens')} className={btn(section === 'specimens')}>
              <Leaf size={16} /> Plants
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
