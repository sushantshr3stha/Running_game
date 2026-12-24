import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGameStore } from '../store/useGameStore.js';

const TONE_CLASSES = {
  yellow: 'text-yellow-300',
  red: 'text-rose-400',
  sky: 'text-sky-300',
  pink: 'text-pink-300',
  green: 'text-lime-300',
};

export function MemePopup() {
  const popup = useGameStore((s) => s.memePopup);
  const phase = useGameStore((s) => s.phase);
  const elRef = useRef(null);

  useEffect(() => {
    if (!popup || !elRef.current) return;
    const el = elRef.current;
    gsap.killTweensOf(el);

    const rot = (Math.random() - 0.5) * 16;
    gsap.fromTo(
      el,
      { scale: 0.2, opacity: 0, y: 24, rotation: rot - 10 },
      {
        scale: 1.15,
        opacity: 1,
        y: -18,
        rotation: rot,
        duration: 0.24,
        ease: 'back.out(2.8)',
        onComplete: () => {
          gsap.to(el, {
            scale: 0.85,
            opacity: 0,
            y: -64,
            duration: 0.45,
            delay: 0.45,
            ease: 'power2.in',
          });
        },
      }
    );
  }, [popup]);

  if (!popup) return null;

  const colorClass = TONE_CLASSES[popup.tone] || TONE_CLASSES.yellow;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center ${
        phase === 'gameover' ? 'top-[8%]' : 'top-[22%]'
      }`}
    >
      <div
        ref={elRef}
        key={popup.id}
        className={`font-meme text-stroke-lg select-none text-5xl tracking-wider sm:text-7xl ${colorClass}`}
      >
        {popup.text}
      </div>
    </div>
  );
}
