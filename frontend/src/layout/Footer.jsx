import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Instagram, Twitter } from 'lucide-react';
import Vine from '../components/Vine';
import Flourish from '../components/Flourish';

// Exhibition placard footer: a vellum placard floats inside the Temptress frame.
const LINKS = [
  { to: '/explore', label: 'Explore Plants' },
  { to: '/shop', label: 'Garden Shop' },
  { to: '/profile', label: 'My Profile' },
  { to: '/wishlist', label: 'Wishlist' },
  { to: '/my-plants', label: 'My Plants' },
];

const SOCIAL = [
  { label: 'Twitter', Icon: Twitter },
  { label: 'Instagram', Icon: Instagram },
  { label: 'GitHub', Icon: Github },
];

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="paper relative mt-auto overflow-hidden bg-footer px-4 py-10 sm:px-6 md:py-16">
      <Flourish name="vine" className="pointer-events-none absolute left-3 top-0 hidden w-44 text-burnham xl:block" opacity={0.5} />
      <Flourish name="vine" flipX className="pointer-events-none absolute right-3 top-0 hidden w-44 text-burnham xl:block" opacity={0.5} />

      <div className="footer-placard relative z-10 mx-auto max-w-5xl p-8 text-burnham md:p-14">
        <Flourish name="corner" className="pointer-events-none absolute left-2 top-2 hidden w-20 text-indochine md:block" opacity={0.4} />
        <Flourish name="corner" flipX className="pointer-events-none absolute right-2 top-2 hidden w-20 text-indochine md:block" opacity={0.4} />
        <div className="text-center">
          <Link to="/" className="inline-block">
            <h2 className="font-wordmark text-[clamp(2.4rem,6vw,4.25rem)] font-normal leading-[1.05] tracking-[0.04em] text-indochine transition-colors hover:text-berry">
              Frithgarth
            </h2>
          </Link>
          <p className="mx-auto mt-3 max-w-md font-accent text-lg italic text-burnham/80">
            Your digital and walk-in grove. Tend, read, and extend — all in one place.
          </p>
        </div>

        <Vine name="break" className="mx-auto my-8 w-[min(100%,34rem)] text-cello" />

        <div className="grid grid-cols-1 items-end gap-8 sm:grid-cols-[auto_1fr]">
          <div className="flex items-center gap-4">
            <div
              className="folio-seal flex h-24 w-20 shrink-0 items-center justify-center rounded-b-2xl rounded-t-full bg-temptress font-wordmark text-3xl text-peach"
              aria-hidden="true"
            >
              F
            </div>
            <p className="max-w-[9rem] font-accent text-sm italic text-indochine">
              Trusted by apprentices &amp; masters in the garden
            </p>
          </div>

          <div className="text-left tabular-nums sm:text-right">
            <ul className="mb-5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold uppercase tracking-[0.14em] sm:justify-end">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-burnham transition-colors hover:text-berry">{l.label}</Link>
                </li>
              ))}
            </ul>
            <div className="font-accent text-sm leading-relaxed text-burnham/80">
              <p>support@bonsai.app</p>
              <p>+1 555 010 0123 · 0800-BOTANY</p>
              <p>Frithgarth HQ, 42 Willow Garden Drive, Springfield</p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 mx-auto mt-6 flex max-w-5xl flex-col items-center justify-between gap-4 text-xs text-peach/80 md:flex-row">
        <p>© {currentYear} Frithgarth. All rights reserved.</p>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          <Link to="/coming-soon" className="transition-colors hover:text-buckthorn">Terms of Service</Link>
          <Link to="/coming-soon" className="transition-colors hover:text-buckthorn">Privacy Policy</Link>
          <div className="flex items-center gap-2">
            {SOCIAL.map(({ label, Icon }) => (
              <Link
                key={label}
                to="/coming-soon"
                aria-label={label}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-peach/40 text-peach/80 transition-colors hover:border-buckthorn hover:text-buckthorn"
              >
                <Icon size={15} strokeWidth={2} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
