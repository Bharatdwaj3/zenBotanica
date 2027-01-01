import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Mail, Calendar, Leaf, Heart, Package, LayoutDashboard, ClipboardList, MessageCircle, Users } from 'lucide-react';
import { roleLabel } from '../util/roleLabel';
import { subjectLabel } from '../util/subjectLabel';

// Member folio: one dark spine (identity + index) beside one framed vellum plate.
// Pages keep their own data and logic and render inside the plate as children.

const getProfile = (user) => user?.botanist || user?.masters || user?.apprentice || null;
const displayName = (user) => {
  const p = getProfile(user);
  if (p) return `${p.Fname} ${p.Lname}`;
  if (user?.role === 'curator') return 'System Administrator';
  return user?.email || 'User';
};

const L = {
  dash: { to: '/profile', label: 'Dashboard', Icon: LayoutDashboard },
  plants: { to: '/my-plants', label: 'My Plants', Icon: Leaf },
  wish: { to: '/wishlist', label: 'My Wishlist', Icon: Heart },
  orders: { to: '/orders', label: 'My Orders', Icon: Package },
  visits: { to: '/visits', label: 'Plant Visits', Icon: ClipboardList },
  questions: { to: '/questions', label: 'Instructor Questions', Icon: MessageCircle },
  supplies: { to: '/supplies', label: 'Supplies', Icon: Package },
  allOrders: { to: '/staff/orders', label: 'All Orders', Icon: Package },
  botanists: { to: '/botanists', label: 'Botanists', Icon: Users },
};
// The index in the dark spine follows the role: each member sees only the pages that are theirs.
const baseLinks = (role) => {
  switch (role) {
    case 'tourist': return [L.dash, L.plants, L.wish, L.orders];
    case 'caretaker': return [L.dash, L.visits, L.questions, L.supplies, L.orders];
    case 'merchant': return [L.dash, L.supplies];
    case 'farmer': return [L.dash];
    case 'curator': return [L.dash, L.visits, L.questions, L.supplies, L.allOrders];
    default: return [L.dash, L.wish, L.orders];
  }
};
const linksFor = (role) => [...baseLinks(role), L.botanists];

// cells: [{ label, value, danger }]  a hairline ledger row, tabular numbers
export const FolioStats = ({ cells }) => (
  <dl
    className="my-6 grid divide-x divide-indochine/40 border-y border-indochine/40"
    style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
  >
    {cells.map((c) => (
      <div key={c.label} className="px-3 py-3 text-center">
        <dt className="text-[0.65rem] uppercase tracking-[0.18em] text-foreground/60">{c.label}</dt>
        <dd className={`font-display text-3xl tabular-nums ${c.danger ? 'text-berry' : 'text-temptress'}`}>{c.value}</dd>
      </div>
    ))}
  </dl>
);

export default function MemberFolio({ title, subtitle, stats, banner, children }) {
  const { user } = useSelector((state) => state.avatar);
  const name = displayName(user);
  const p = getProfile(user);
  const isMasters = Boolean(user?.botanist || user?.masters);
  const focus = subjectLabel(isMasters ? p?.Expertise : p?.Subjects);
  const joined = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : null;
  const links = linksFor(user?.role);

  return (
    <div className="paper min-h-screen bg-coriander px-4 pb-20 pt-28 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className="self-start rounded-[2rem] border border-indochine/40 bg-burnham p-6 text-peach lg:sticky lg:top-28">
          <div className="flex items-center gap-4 lg:flex-col lg:items-start">
            <div className="folio-seal flex h-24 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-b-2xl rounded-t-full bg-peach font-display text-3xl text-temptress">
              {user?.avatar ? <img src={user.avatar} alt={name} className="h-full w-full object-cover" /> : name[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-2xl leading-tight tracking-wide">{name}</h2>
              <p className="font-accent italic text-buckthorn">{roleLabel(user?.role)}</p>
            </div>
          </div>

          <ul className="mt-4 space-y-1.5 border-t border-peach/20 pt-4 text-xs text-peach/80">
            {user?.email && <li className="flex items-center gap-2 break-all"><Mail size={13} className="flex-shrink-0" />{user.email}</li>}
            {joined && <li className="flex items-center gap-2"><Calendar size={13} className="flex-shrink-0" />Joined {joined}</li>}
            {focus && <li className="flex items-center gap-2"><Leaf size={13} className="flex-shrink-0" />{focus}</li>}
          </ul>

          <nav className="mt-5 flex gap-1 overflow-x-auto border-t border-peach/20 pt-4 lg:flex-col" aria-label="Folio index">
            {links.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex flex-shrink-0 items-center gap-2 whitespace-nowrap border-l-2 px-3 py-2 text-sm transition-colors ${
                    isActive ? 'border-buckthorn bg-peach/10 text-buckthorn' : 'border-transparent text-peach/80 hover:text-buckthorn'
                  }`
                }
              >
                <Icon size={15} /> {label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <section
          className={banner ? 'folio-plate min-h-[28rem] min-w-0 overflow-hidden rounded-[4px] text-foreground' : 'folio-plate min-h-[28rem] rounded-[2.5rem_2.5rem_1rem_1rem] p-6 text-foreground sm:p-10'}
          style={banner ? { background: '#F5E7C8', border: '1px solid rgba(0,40,27,0.2)', outline: 'none', boxShadow: 'none' } : undefined}
        >
          {banner}
          <div className={banner ? 'min-w-0 p-6 sm:p-10' : undefined}>
          <header className="border-b border-indochine/40 pb-4">
            <h1 className="font-display text-3xl tracking-wide text-temptress">{title}</h1>
            {subtitle && <p className="font-accent italic text-foreground/70">{subtitle}</p>}
          </header>
          {stats && <FolioStats cells={stats} />}
          <div className="mt-6">{children}</div>
          </div>
        </section>
      </div>
    </div>
  );
}
