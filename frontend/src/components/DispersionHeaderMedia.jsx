// obsolete for nam-bonsai lane: the hero now uses HeroBackdrop (photo behind, Burnham panel masked); kept, not deleted
import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// A botanical photograph that dissolves into scattered leaves toward its right edge: an alpha mask over the photo,
// with the hero's own ground (Burnham, plus a faint Cello under-wash) showing through the gaps.
// The caller sets the position and size in className (e.g. "absolute inset-0"); the wrapper clips, so the masked
// image can never cause sideways overflow. If the mask is missing or fails to load, a Burnham scrim fades the
// right edge instead. No listeners: the only motion is one slow settle on the photo.
const DispersionHeaderMedia = ({ src, alt = '', maskUrl, className = '' }) => {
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
    <div className={`min-w-0 overflow-hidden ${className}`}>
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 72% 55%, color-mix(in srgb, var(--color-cello) 38%, transparent), transparent 62%)' }}
      />
      {imgOk && src && (
        <div className="absolute inset-0 min-w-0 overflow-hidden" style={maskStyle}>
          <motion.img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setImgOk(false)}
            className="h-full w-full object-cover"
            initial={still ? false : { scale: 1.08 }}
            animate={{ scale: 1.03 }}
            transition={{ duration: 1.8, ease: 'easeOut' }}
          />
          {!maskOk && <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-l from-burnham via-burnham/45 to-transparent" />}
        </div>
      )}
    </div>
  );
};

export default DispersionHeaderMedia;
