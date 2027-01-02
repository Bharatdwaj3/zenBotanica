import React from 'react';
import { Link } from 'react-router-dom';

// nam auth folio: one axial ledger shared by Login, Sign Up and Complete Your Profile.
// Cello editorial plate | 1px hinge | vellum form column. Below lg the plate becomes a compact top band.
const INPUT =
  'w-full min-w-0 rounded-[3px] border bg-[#FFF9EC]/70 px-3 py-2.5 text-sm text-[#00281B] placeholder:text-[#00281B]/50 ' +
  'focus:outline-none focus:border-[#00281B] focus:ring-1 focus:ring-[#00281B]';
export const inputClass = (error) => `${INPUT} ${error ? 'border-[#46000B]' : 'border-[#00281B]/30'}`;

export function Field({ id, label, error, children }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00281B]">
        {label}
      </label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1 text-xs font-medium text-[#46000B] break-words">{error}</p>}
    </div>
  );
}

export function FormNote({ kind = 'error', children }) {
  const tone = kind === 'success' ? 'border-l-[#1E5868] text-[#1E5868]' : 'border-l-[#46000B] text-[#46000B]';
  return (
    <div className={`min-w-0 rounded-[3px] border border-[#00281B]/20 border-l-2 bg-[#FFF9EC]/70 px-3 py-2 text-sm font-medium break-words ${tone}`}>
      {children}
    </div>
  );
}

export function SubmitButton({ loading, idle, busy }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="w-full rounded-[3px] border border-[#46000B] bg-[#46000B] px-4 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-[#F5E7C8] transition-colors hover:bg-[#46000B]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E5868] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading ? busy : idle}
    </button>
  );
}

const TAB = 'rounded-[3px] border px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em]';

export default function AuthShell({ step, headline, blurb, tab, children }) {
  return (
    <div className="min-w-0 bg-[#BECAA3] px-4 pb-20 pt-28 sm:px-6">
      <div className="mx-auto grid min-h-[60vh] w-full min-w-0 max-w-5xl grid-cols-1 overflow-hidden rounded-[3px] border border-[rgba(0,40,27,0.25)] bg-[#F5E7C8] lg:grid-cols-[minmax(0,2fr)_1px_minmax(0,3fr)]">
        <aside className="flex min-w-0 flex-col justify-center border-b border-[#00281B]/25 bg-[#1E5868] px-6 py-6 text-[#F5E7C8] lg:border-b-0 lg:px-10 lg:py-12">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FFD899] tabular-nums">{step}</p>
          <h1 className="mt-3 font-display text-3xl leading-none tracking-tight sm:text-4xl lg:text-5xl">{headline}</h1>
          <div className="my-4 h-px w-12 bg-[#FFD899] lg:my-6" />
          <p className="max-w-xs font-[family-name:var(--font-accent)] text-sm italic leading-relaxed text-[#F5E7C8]/90 lg:text-base">{blurb}</p>
        </aside>

        <div aria-hidden="true" className="hidden bg-[#00281B]/25 lg:block" />

        <div className="relative flex min-w-0 flex-col px-6 py-6 sm:px-10 lg:py-12">
          {tab && (
            <nav aria-label="Account" className="mb-6 flex gap-2 self-end lg:absolute lg:right-10 lg:top-8 lg:mb-0">
              {tab === 'signup' ? (
                <span aria-current="page" className={`${TAB} border-[#00281B] bg-[#00281B] text-[#F5E7C8]`}>Sign up</span>
              ) : (
                <Link to="/signup" className={`${TAB} border-[#00281B]/25 text-[#00281B]/70 hover:border-[#00281B]/60 hover:text-[#00281B]`}>Sign up</Link>
              )}
              {tab === 'login' ? (
                <span aria-current="page" className={`${TAB} border-[#00281B] bg-[#00281B] text-[#F5E7C8]`}>Login</span>
              ) : (
                <Link to="/login" className={`${TAB} border-[#00281B]/25 text-[#00281B]/70 hover:border-[#00281B]/60 hover:text-[#00281B]`}>Login</Link>
              )}
            </nav>
          )}
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <div className="w-full min-w-0 max-w-sm">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
