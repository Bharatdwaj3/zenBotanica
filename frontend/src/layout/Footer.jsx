import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Instagram, Twitter } from 'lucide-react';
import Vine from '../components/Vine';
import Flourish from '../components/Flourish';

// Old footer layout (brand + four link columns + bottom bar) in the placard look:
// a vellum placard floats inside the Temptress frame. Colours are explicit because the placard is light.
const COLUMNS = [
  {
    title: 'Laerlund',
    links: [
      { to: '/explore', label: 'Explore Plants' },
      { to: '/shop', label: 'Garden Shop' },
      { to: '/profile', label: 'My Tendings' },
      { to: '/my-plants', label: 'My Plants' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Log In' },
      { to: '/signup', label: 'Sign Up' },
      { to: '/profile', label: 'My Profile' },
      { to: '/wishlist', label: 'Wishlist' },
    ],
  },
  {
    title: 'Support',
    links: [
      { to: '/coming-soon', label: 'Help Center' },
      { to: '/coming-soon', label: 'Contact Us' },
      { to: '/coming-soon', label: 'Community' },
      { to: '/coming-soon', label: 'Terms of Service' },
      { to: '/coming-soon', label: 'Privacy Policy' },
    ],
  },
];

const SOCIAL = [
  { label: 'Twitter', Icon: Twitter },
  { label: 'Instagram', Icon: Instagram },
  { label: 'GitHub', Icon: Github },
];

const heading = 'mb-4 font-display text-xs font-bold uppercase tracking-[0.2em] text-indochine';
const linkCls = 'text-burnham/85 transition-colors hover:text-berry';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="paper relative mt-auto overflow-hidden bg-footer px-4 py-10 sm:px-6 md:py-16">
      <Flourish name="vine" className="pointer-events-none absolute left-3 top-0 hidden w-44 text-burnham xl:block" opacity={0.5} />
      <Flourish name="vine" flipX className="pointer-events-none absolute right-3 top-0 hidden w-44 text-burnham xl:block" opacity={0.5} />

      <div className="footer-placard relative z-10 mx-auto max-w-6xl p-8 text-burnham md:p-12">
        <Flourish name="corner" className="pointer-events-none absolute left-2 top-2 hidden w-20 text-indochine md:block" opacity={0.4} />
        <Flourish name="corner" flipX className="pointer-events-none absolute right-2 top-2 hidden w-20 text-indochine md:block" opacity={0.4} />

        <div className="footer-columns grid grid-cols-1 gap-10 md:grid-cols-6">
          <div className="md:col-span-2">
            <div className="flex items-center gap-4">
              <div
                className="folio-seal flex h-20 w-16 shrink-0 items-center justify-center rounded-b-2xl rounded-t-full bg-temptress font-wordmark text-2xl text-peach"
                aria-hidden="true"
              >
                F
              </div>
              <Link to="/" className="inline-block">
                <h2 className="font-wordmark text-[clamp(2rem,4vw,3rem)] font-normal leading-[1.05] tracking-[0.04em] text-indochine transition-colors hover:text-berry">
                  Frithgarth
                </h2>
              </Link>
            </div>
            <p className="mt-4 max-w-xs font-accent text-lg italic text-burnham/80">
              Your digital and walk-in grove.<br />
              Tend, read, and extend — all in one place.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className={heading}>{col.title}</h3>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}><Link to={l.to} className={linkCls}>{l.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h3 className={heading}>Contact</h3>
            <ul className="space-y-2.5 text-sm tabular-nums text-burnham/85">
              <li className="break-all">support@bonsai.app</li>
              <li>+1 555 010 0123</li>
              <li>0800-BOTANY</li>
            </ul>
          </div>
        </div>

        <Vine name="break" className="mx-auto my-8 w-[min(100%,34rem)] text-cello" />

        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="font-accent text-sm leading-relaxed text-burnham/80">
            <p>Frithgarth HQ, 42 Willow Garden Drive, Springfield</p>
            <p className="mt-1">© {currentYear} Frithgarth. All rights reserved.</p>
          </div>

          <div className="flex items-center gap-3">
            {SOCIAL.map(({ label, Icon }) => (
              <Link
                key={label}
                to="/coming-soon"
                aria-label={label}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-indochine/60 text-burnham transition-colors hover:border-temptress hover:bg-temptress hover:text-peach"
              >
                <Icon size={16} strokeWidth={2} />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
