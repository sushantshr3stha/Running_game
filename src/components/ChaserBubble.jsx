import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { CHASER_CONFIG } from '../chasers.js';
import { useGameStore } from '../store/useGameStore.js';

/**
 * Comic speech bubble anchored near the bottom above the chaser.
 * Powered by GSAP for bouncy pop-ins, wobble, and crisp exits.
 */
export function ChaserBubble() {
  const speech = useGameStore((s) => s.chaserSpeech);
  const chaserState = useGameStore((s) => s.chaserState);
  const phase = useGameStore((s) => s.phase);
  const bubbleRef = useRef(null);

  useEffect(() => {
    if (!speech || !bubbleRef.current) return;
    const el = bubbleRef.current;
    gsap.killTweensOf(el);

    const rot = (Math.random() - 0.5) * 6;
    gsap.fromTo(
      el,
      { scale: 0.3, opacity: 0, y: 24, rotation: rot - 6 },
      {
        scale: 1,
        opacity: 1,
        y: 0,
        rotation: rot,
        duration: 0.28,
        ease: 'back.out(2.4)',
        onComplete: () => {
          gsap.to(el, {
            scale: 0.85,
            opacity: 0,
            y: 12,
            duration: 0.32,
            delay: Math.max(0.8, CHASER_CONFIG.speechDuration - 0.6),
            ease: 'power2.in',
          });
        },
      }
    );
  }, [speech]);

  if (!speech || phase !== 'playing' || chaserState === 'HIDDEN') return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-44 z-25 flex justify-center px-4 sm:bottom-10">
      <div
        ref={bubbleRef}
        key={speech.id}
        className={`comic-card relative flex max-w-xs items-center gap-2.5 rounded-2xl px-3.5 py-2 sm:max-w-sm sm:px-4 sm:py-2.5 ${
          speech.isBruh ? 'bg-slate-900 text-yellow-300' : 'bg-white text-slate-900'
        }`}
      >
        <img
          src={speech.chaserImage}
          alt={speech.chaserName}
          className="h-9 w-9 shrink-0 rounded-full border-2 border-slate-900 bg-amber-100 object-cover sm:h-10 sm:w-10"
          style={{ backgroundColor: speech.accentColor }}
        />
        <div className="min-w-0 leading-tight">
          <div
            className={`text-[10px] font-black tracking-wider uppercase ${
              speech.isBruh ? 'text-rose-400' : 'text-slate-500'
            }`}
          >
            {speech.isBruh ? `${speech.chaserName} • BRUH MOMENT` : speech.chaserName}
          </div>
          <div className="font-meme text-lg tracking-wide sm:text-xl">
            “{speech.text}”
          </div>
        </div>

        {/* Comic speech tail pointing down toward the chaser */}
        <span
          className={`absolute -bottom-2.5 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-r-3 border-b-3 border-slate-900 ${
            speech.isBruh ? 'bg-slate-900' : 'bg-white'
          }`}
        />
      </div>
    </div>
  );
}
