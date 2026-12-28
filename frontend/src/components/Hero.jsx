import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Leaf, Users } from 'lucide-react';
import { HeroCollage } from './HeroCollage.jsx';
import HeroBackdrop from './HeroBackdrop';
import leafPanel from '../assets/masks/leaf-panel.svg';
import Vine from './Vine';
import Flourish from './Flourish';

const STACK_CONFIG = [
  { rotate: -10, translateY: 28, z: 10, widthClass: 'w-28 sm:w-32', heightClass: 'h-80 sm:h-96', marginClass: '' },
  { rotate: 0, translateY: 0, z: 30, widthClass: 'w-36 sm:w-40', heightClass: 'h-96 sm:h-[28rem] xl:h-[32rem]', marginClass: '-ml-8' },
  { rotate: 10, translateY: 28, z: 10, widthClass: 'w-28 sm:w-32', heightClass: 'h-80 sm:h-96', marginClass: '-ml-8' },
];

const SpineCover = ({ specimen, config }) => (
  <motion.div
    initial={{ opacity: 0, y: 30 }}
    animate={{ opacity: 1, y: config.translateY }}
    transition={{ duration: 0.9, delay: 0.2 }}
    style={{ transform: `rotate(${config.rotate}deg)`, zIndex: config.z }}
    className={`relative ${config.widthClass} ${config.heightClass} ${config.marginClass} shrink-0 group`}
  >
    <Link
      to={`/content/${specimen.id}`}
      className="block w-full h-full rounded-lg overflow-hidden border border-border shadow-2xl hover:scale-105 transition-transform duration-300 relative z-10"
    >
      {specimen.coverUrl ? (
        <img src={specimen.coverUrl} alt={specimen.title} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-card flex items-center justify-center">
          <Leaf size={32} className="text-foreground/10" />
        </div>
      )}
    </Link>

    {/* Floor Ground Shadow */}
    <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-4/5 h-6 bg-black/40 blur-lg rounded-[100%] z-0 transform scale-y-50 pointer-events-none" />
  </motion.div>
);

const FloatingTitleCard = ({ specimen, position, delay }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ duration: 0.6, delay }}
    className={`hidden xl:block absolute z-40 bg-card border border-border rounded-xl shadow-xl px-4 py-2.5 max-w-[190px] ${position}`}
  >
    <p className="text-sm font-bold text-foreground truncate">{specimen.title}</p>
    <p className="text-xs text-neutral-500 font-medium truncate">{specimen.cultivator}</p>
  </motion.div>
);

export const Hero = ({ spotlightSpecimen, floatingSpecimens = [], collageSpecimens = [] }) => {
  const [left, right] = floatingSpecimens;
  const stackSpecimens = [left, spotlightSpecimen, right];
  const photo = collageSpecimens.find((s) => s?.coverUrl); // the botanical photograph that disperses into leaves

  return (
    <header className="paper relative grid min-w-0 min-h-[calc(100vh-5rem)] w-full grid-cols-1 overflow-x-hidden lg:grid-cols-[minmax(11rem,24%)_minmax(0,1fr)]">
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 1.2 }}
        className="hero-spine relative z-20 flex items-center justify-between gap-6 px-6 py-5 lg:flex-col lg:px-3 lg:py-8"
      >
        <div className="flex items-center gap-1" aria-hidden="true">
          <span className="block h-3 w-3 bg-indochine" />
          <span className="block h-3 w-3 bg-berry" />
          <span className="block h-3 w-3 bg-burnham" />
        </div>
        <h1 className="hero-wordmark select-none font-wordmark uppercase text-temptress">Frithgarth</h1>
        <div className="hidden h-3 lg:block" aria-hidden="true" />
      </motion.div>

      <div className="hero-stage relative flex min-w-0 flex-col overflow-hidden px-6 py-12 text-peach lg:flex-row lg:items-center lg:px-12 xl:px-16">
        {photo && <HeroBackdrop src={photo.coverUrl} maskUrl={leafPanel} />}
        <div className="pointer-events-none absolute inset-4 z-[15] border border-indochine/50" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-6 z-[15] border border-indochine/25" aria-hidden="true" />

        <Flourish name="vine" className="pointer-events-none absolute left-0 top-0 z-30 hidden w-64 -translate-x-1/4 text-indochine lg:block" opacity={0.9} />
        <Flourish name="corner" flipX className="pointer-events-none absolute right-6 top-6 z-[15] hidden w-36 text-indochine lg:block" opacity={0.35} />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.2 }}
          className="relative z-20 min-w-0 max-w-md [text-shadow:0_1px_14px_rgba(0,40,27,0.9)] lg:w-[40%] lg:max-w-none lg:pr-10"
        >
          <p className="mb-5 font-accent text-xl italic text-peach">One grove card, every format.</p>

          <p className="mb-10 text-base font-light leading-relaxed text-peach/80 lg:text-lg">
            Your digital and walk-in grove, in one place. Tend physical specimens,
            read digital care guides instantly, and
            <span className="ml-1 font-accent text-xl font-bold italic text-buckthorn">never lose track of a due date again</span>.
          </p>

          <div className="mb-10 flex flex-wrap items-center gap-4">
            <Link
              to="/explore"
              className="border border-buckthorn px-6 py-2.5 text-sm font-semibold tracking-wide text-buckthorn transition-colors hover:bg-buckthorn hover:text-burnham"
            >
              Explore the Laerlund
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 px-2 py-2.5 text-sm font-semibold text-peach/85 underline-offset-4 transition-colors hover:text-buckthorn hover:underline"
            >
              <Leaf size={14} strokeWidth={2.5} />
              View My Tendings
            </Link>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-medium text-peach/60">
            <Users size={15} strokeWidth={2} />
            Trusted by apprentices & masters in the garden
          </div>
        </motion.div>

        {photo && (
          <div className="relative z-10 -mx-6 -mb-12 mt-10 h-72 min-w-0 overflow-hidden sm:h-96 lg:hidden">
            <img src={photo.coverUrl} alt={photo.title} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-burnham to-transparent" />
          </div>
        )}

        <div className="relative z-20 hidden min-h-[34rem] min-w-0 flex-1 items-center justify-center lg:flex">
          {!photo && <HeroCollage specimens={collageSpecimens} dimmed={Boolean(spotlightSpecimen)} />}

          {spotlightSpecimen && (
            <div className="relative z-10 flex items-end">
              {stackSpecimens.map((specimen, i) =>
                specimen ? <SpineCover key={specimen?.id || i} specimen={specimen} config={STACK_CONFIG[i]} /> : null
              )}

              {left && <FloatingTitleCard specimen={left} position="top-6 -left-24" delay={0.9} />}
              {right && <FloatingTitleCard specimen={right} position="top-16 -right-24" delay={1.05} />}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
