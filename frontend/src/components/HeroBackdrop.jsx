import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// Desktop hero backing, explicit layers inside the stage (copy, buttons and the spine sit above, at z-20):
//   z-0   the botanical photograph, full-bleed and completely unmasked
//   z-10  a Burnham layer whose alpha mask is a canopy of leaves ONLY: just the leaf silhouettes are painted,
//         dense on the left and thinning toward the right and bottom-right, so the photograph shows between them.
//         There is no solid fill and no fallback slab: if the mask cannot load, the layer is simply not drawn.
//   z-10  a soft radial scrim behind the copy only, so text stays legible where a gap lets the photo through
// Decorative (aria-hidden), no listeners. Hidden below lg: the page stacks there and the copy sits on plain Burnham.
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

  const maskStyle = {
    WebkitMaskImage: `url(${maskUrl})`,
    maskImage: `url(${maskUrl})`,
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
  };

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 hidden min-w-0 overflow-hidden lg:block">
      {imgOk && src && (
        <motion.img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className="absolute inset-0 z-0 h-full w-full object-cover object-right"
          initial={still ? false : { scale: 1.06 }}
          animate={{ scale: 1.02 }}
          transition={{ duration: 1.8, ease: 'easeOut' }}
        />
      )}
      {maskOk && <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-[60%] bg-burnham md:w-[62%]" style={maskStyle} />}
      <div
        className="absolute inset-y-0 left-0 z-10 w-[56%]"
        style={{ background: 'radial-gradient(ellipse 72% 58% at 30% 50%, color-mix(in srgb, var(--color-burnham) 66%, transparent), color-mix(in srgb, var(--color-burnham) 30%, transparent) 58%, transparent 82%)' }}
      />
    </div>
  );
};

export default HeroBackdrop;
