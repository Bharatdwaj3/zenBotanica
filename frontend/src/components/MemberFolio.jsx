import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Leaf, Heart, Package, LayoutDashboard, ClipboardList, MessageCircle, Users } from 'lucide-react';

// Member folio: ONE axial sheet seated on a hard-edged registration plate (no blur). Order, top to bottom:
// optional banner, hairline tab bar (the role's index), then the page header and its content.
// Pages keep their own data and logic and render inside the sheet as children.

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
// The index follows the role: each member sees only the pages that are theirs.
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

// cells: [{ label, value, danger }]  a ruled ledger strip, tabular numbers, hairline cells that wrap cleanly
export const FolioStats = ({ cells }) => (
  <dl
    className="mb-6 grid min-w-0 gap-px rounded-[3px] border border-[#00281B]/25 border-t-2 border-t-[#46000B] bg-[#00281B]/20"
    style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(7rem, 1fr))' }}
  >
    {cells.map((c) => (
      <div key={c.label} className="min-w-0 bg-[#F5E7C8] px-3 py-3 text-center">
        <dt className="truncate text-[0.65rem] uppercase tracking-[0.18em] text-[#1E5868]">{c.label}</dt>
        <dd className={`font-display text-3xl tabular-nums ${c.danger ? 'text-berry' : 'text-[#46000B]'}`}>{c.value}</dd>
      </div>
    ))}
  </dl>
);

export default function MemberFolio({ title, subtitle, stats, banner, children }) {
  const { user } = useSelector((state) => state.avatar);
  const links = linksFor(user?.role);

  return (
    <div className="paper min-h-screen min-w-0 bg-[#BECAA3] px-4 pb-20 pt-28 sm:px-6">
      {/* registration backing: a second sheet of cardstock offset behind the folio */}
      <div className="relative mx-auto min-w-0 max-w-5xl pb-1.5 pr-1.5">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bottom-1.5 right-1.5 translate-x-1.5 translate-y-1.5 rounded-[3px] border border-[#00281B]/40 bg-[#1E5868]" />

        <section className="relative min-h-[28rem] min-w-0 overflow-hidden rounded-[3px] border border-[#00281B]/25 bg-[#F5E7C8] text-[#00281B]">
          {banner}

          <nav aria-label="Folio index" className="flex min-w-0 divide-x divide-[#00281B]/20 overflow-x-auto border-b border-[#00281B]/25 bg-[#BECAA3]/25">
            {links.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  `flex flex-shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                    isActive ? 'border-b-[#46000B] bg-[#F5E7C8] text-[#46000B]' : 'border-b-transparent text-[#00281B]/70 hover:text-[#46000B]'
                  }`
                }
              >
                <Icon size={14} /> {label}
              </NavLink>
            ))}
          </nav>

          <div className="min-w-0 p-5 sm:p-8">
            <header className="min-w-0 border-b-2 border-b-[#46000B] pb-3">
              <h1 className="truncate font-display text-2xl tracking-wide text-[#00281B] sm:text-3xl">{title}</h1>
              {subtitle && <p className="truncate font-accent italic text-[#1E5868]">{subtitle}</p>}
            </header>
            {stats && <div className="mt-5"><FolioStats cells={stats} /></div>}
            <div className="mt-6 min-w-0">{children}</div>
          </div>
        </section>
      </div>
    </div>
  );
}
