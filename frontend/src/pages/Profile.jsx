import { roleLabel } from '../util/roleLabel';
import React, { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Mail, Calendar, Leaf, GraduationCap } from 'lucide-react';
import { fetchUser } from '../store/avatarSlice';
import { useTendings } from '../hooks/useTendings';
import StatCard from '../components/StatCard';
import TendingsSection from '../features/TendingsSection';
import SpecimensSection from '../features/SpecimensSection';
import MemberFolio from '../components/MemberFolio';

const getProfile = (user) => user?.botanist || user?.masters || user?.apprentice || null;
const getDisplayName = (user) => {
  const profile = getProfile(user);
  if (profile) return `${profile.Fname} ${profile.Lname}`;
  if (user?.role === 'curator') return 'System Administrator';
  return user?.email || 'User';
};

export default function Profile() {
  const dispatch = useDispatch();
  const { user, loading } = useSelector((state) => state.avatar);
  const [section, setSection] = useState('tendings');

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

  const profile = getProfile(user);
  const isMasters = Boolean(user.botanist || user.masters);
  const activeTendingCount = tendingsState.tendings.filter((tending) => !tending.returnedAt).length;
  const wiltingCount = tendingsState.tendings.filter(tendingsState.isWilting).length;

  const btn = (on) =>
    `flex items-center gap-2 px-5 py-2.5 rounded-full font-semibold text-sm transition-colors ${
      on ? 'bg-temptress text-peach border border-temptress' : 'border border-indochine/50 text-foreground/70 hover:border-temptress'
    }`;

  return (
    <MemberFolio
      title={isAdmin ? 'System Ledger' : 'Tendings & Activity'}
      subtitle={isAdmin ? 'Everything tended across the grove.' : 'Your active tendings, history and dues.'}
      stats={!isAdmin && !tendingsState.loading ? [
        { label: 'Active Tendings', value: activeTendingCount },
        { label: 'Wilting', value: wiltingCount, danger: wiltingCount > 0 },
      ] : null}
    >
      {isAdmin && (
        <div className="flex gap-2 mb-6">
          <button onClick={() => setSection('tendings')} className={btn(section === 'tendings')}>
            <Leaf size={16} /> System Tendings
          </button>
          <button onClick={() => setSection('specimens')} className={btn(section === 'specimens')}>
            <Leaf size={16} /> Plants
          </button>
        </div>
      )}

      {section === 'tendings' && <TendingsSection isAdmin={isAdmin} {...tendingsState} />}

      {section === 'specimens' && isAdmin && <SpecimensSection />}
    </MemberFolio>
  );
}
