import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { CHASER_CONFIG } from '../chasers.js';
import { useGameStore } from '../store/useGameStore.js';

/**
 * Brief bright ring-light camera flash triggered by the Influencer chaser.
 * Fades out quickly via GSAP so it's funny and chaotic without being unfair.
 */
export function FlashOverlay() {
  const flashSeq = useGameStore((s) => s.flashSeq);
  const elRef = useRef(null);

  useEffect(() => {
    if (!flashSeq || !elRef.current) return;
    const el = elRef.current;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.92 },
      {
        opacity: 0,
        duration: CHASER_CONFIG.flashDuration,
        ease: 'power2.out',
      }
    );
  }, [flashSeq]);

  return (
    <div
      ref={elRef}
      style={{ opacity: 0 }}
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-[radial-gradient(circle,rgba(255,255,255,1)_0%,rgba(224,242,254,0.92)_55%,rgba(244,114,182,0.55)_100%)]"
    >
      <div className="h-64 w-64 rounded-full border-[18px] border-white shadow-[0_0_90px_40px_rgba(34,211,238,0.85)]" />
    </div>
  );
}
