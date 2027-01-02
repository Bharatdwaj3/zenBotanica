import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Leaf, Pencil, Calendar } from 'lucide-react';
import { subjectLabel } from '../util/subjectLabel';
import { prettyName, roleTitle } from '../util/displayName';

// nam banner: split-layer header. Layer 0 is the gouache wash; the avatar plate crosses the seam; below it an identity axis (left) and a status axis (right).
const getProfile = (user) => user?.botanist || user?.masters || user?.apprentice || null;

const WASH = [
  'radial-gradient(circle at 12% 18%, rgba(246,172,54,0.95) 0%, rgba(246,172,54,0) 46%)',
  'radial-gradient(circle at 42% 105%, rgba(255,216,153,0.9) 0%, rgba(255,216,153,0) 52%)',
  'radial-gradient(circle at 92% 8%, rgba(30,88,104,0.95) 0%, rgba(30,88,104,0) 55%)',
  'linear-gradient(100deg, #F6AC36 0%, #FFD899 26%, #1E5868 66%, #00281B 100%)',
].join(', ');
// faint paper grain over the wash (pointer-events-none)
const GRAIN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='120' height='120' filter='url(%23n)' opacity='0.5'/></svg>\")";

const HAIR_BTN = 'inline-flex items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E5868]';
const WELL = 'bg-[#00281B]/[0.07] ring-1 ring-inset ring-[#00281B]/20';

export default function ProfileBanner({ user, tendingsCount, onTendings }) {
  const [broken, setBroken] = useState(false);
  const name = prettyName(user);
  const p = getProfile(user);
  const isMasters = Boolean(user?.botanist || user?.masters);
  const focus = subjectLabel(isMasters ? p?.Expertise : p?.Subjects);
  const joined = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : null;
  const folio = user?.id ? String(user.id).padStart(4, '0') : null;
  const showPhoto = Boolean(user?.avatar) && !broken;

  return (
    <div className="min-w-0">
      {/* Layer 0: wash + grain, edit trigger pinned to the corner */}
      <div className="relative h-32 w-full overflow-hidden border-b border-[#00281B]/30 sm:h-40">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: WASH }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.12] mix-blend-multiply" style={{ backgroundImage: GRAIN }} />
        <Link
          to="/profile/edit"
          aria-label="Edit profile"
          className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-[3px] border border-[#00281B]/25 bg-[#F5E7C8]/90 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#00281B] hover:bg-[#F5E7C8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1E5868]"
        >
          <Pencil size={12} /> Edit
        </Link>
      </div>

      {/* Layer 1: body, the avatar plate crosses the seam */}
      <div className="min-w-0 px-5 pb-4 sm:px-8">
        <div className="relative z-10 -mt-12 h-24 w-24 flex-shrink-0 overflow-hidden rounded-full border-[3px] border-[#F5E7C8] bg-[#F5E7C8] ring-1 ring-[#00281B]/25 sm:-mt-14 sm:h-28 sm:w-28">
          <div className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full ring-1 ring-inset ring-[#00281B]/25 ${WELL}`}>
            {showPhoto ? (
              <img src={user.avatar} alt={name} onError={() => setBroken(true)} className="h-full w-full object-cover" />
            ) : (
              <Leaf className="h-3/5 w-3/5 text-[#1E5868]" strokeWidth={1.25} />
            )}
          </div>
        </div>

        <div className="mt-3 flex min-w-0 flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h2 className="min-w-0 truncate font-display text-2xl tracking-wide text-[#00281B] sm:text-3xl">{name}</h2>
            <p className="truncate font-accent italic text-[#1E5868]">{roleTitle(user?.role)}</p>
            <ul className="mt-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#1E5868]">
              {joined && <li className="flex items-center gap-1.5 tabular-nums"><Calendar size={12} />Joined {joined}</li>}
              {focus && <li className="flex min-w-0 items-center gap-1.5"><Leaf size={12} className="flex-shrink-0" /><span className="truncate">{focus}</span></li>}
              {tendingsCount !== null && tendingsCount !== undefined && (
                <li className="tabular-nums">{tendingsCount} active {tendingsCount === 1 ? 'tending' : 'tendings'}</li>
              )}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to="/profile/edit" className={`${HAIR_BTN} border-[#46000B] bg-[#46000B] text-[#F5E7C8] hover:bg-[#46000B]/90`}>Edit Profile</Link>
              {onTendings && (
                <button type="button" onClick={onTendings} className={`${HAIR_BTN} border-[#00281B]/40 text-[#00281B] hover:border-[#46000B] hover:text-[#46000B]`}>Tendings</button>
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-row flex-wrap items-center gap-2 md:flex-col md:items-end md:text-right">
            <span className="inline-block rounded-[3px] border border-[#46000B]/70 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#46000B]">
              Guild member
            </span>
            <p className={`rounded-[3px] px-2.5 py-1 text-xs text-[#1E5868] ${WELL}`}>
              {folio && <span className="tabular-nums">Folio № {folio}</span>}
              {folio && ' · '}
              {user?.isActive === false ? 'Inactive' : 'In good standing'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
