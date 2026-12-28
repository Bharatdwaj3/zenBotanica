import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// Desktop hero backing, three explicit layers inside the stage (the copy, buttons and spine sit above at z-20):
//   z-0   the botanical photograph, full-bleed and untouched
//   z-10  a Burnham panel cut by the leaf mask: solid on the left, breaking into scattered leaves toward the
//         right and bottom-right so the photograph shows where it breaks away
//   z-10  a soft Burnham scrim behind the copy, so text stays crisp even where a leaf gap drifts close
// Decorative only (aria-hidden), no listeners. If the mask file fails to load, a plain Burnham fade stands in.
// Hidden below lg: the page stacks there and the copy never meets a mask edge.
const HeroBackdrop = ({ src, maskUrl }) => {
  const still = useReducedMotion();
  const [maskOk, setMaskOk] = useState(Boolean(maskUrl));
  const [imgOk, setImgOk] = useState(true);

  useEffect(() => setImgOk(true), [src]);

  useEffect(() => {
    if (!maskUrl) {
      setMaskOk(false);
      return undefined;
    }
    let alive = true;
    setMaskOk(true);
    const probe = new Image();
    probe.onerror = () => { if (alive) setMaskOk(false); };
    probe.src = maskUrl;
    return () => { alive = false; };
  }, [maskUrl]);

  const maskStyle = maskOk
    ? {
        WebkitMaskImage: `url(${maskUrl})`,
        maskImage: `url(${maskUrl})`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskSize: 'cover',
        maskSize: 'cover',
        WebkitMaskPosition: 'right center',
        maskPosition: 'right center',
      }
    : undefined;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 hidden min-w-0 overflow-hidden lg:block">
      {imgOk && src && (
        <motion.img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className="absolute inset-0 z-0 h-full w-full object-cover"
          initial={still ? false : { scale: 1.06 }}
          animate={{ scale: 1.02 }}
          transition={{ duration: 1.8, ease: 'easeOut' }}
        />
      )}
      <div
        className={`absolute inset-0 z-10 ${maskOk ? 'bg-burnham' : 'bg-gradient-to-r from-burnham via-burnham/80 to-transparent'}`}
        style={maskStyle}
      />
      <div className="absolute inset-y-0 left-0 z-10 w-[56%] bg-gradient-to-r from-burnham via-burnham/85 to-transparent" />
    </div>
  );
};

export default HeroBackdrop;
