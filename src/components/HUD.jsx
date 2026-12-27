import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Coins,
  Pause,
  Shield,
  Magnet,
  Zap,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { GAME_CONFIG } from '../config.js';
import { CHASER_CONFIG, getChaserById } from '../chasers.js';
import { useGameStore } from '../store/useGameStore.js';

const POWERUP_META = [
  {
    key: 'magnet',
    label: 'MAGNET',
    Icon: Magnet,
    barColor: 'bg-rose-500',
    badgeBg: 'bg-rose-500',
  },
  {
    key: 'shield',
    label: 'SHIELD',
    Icon: Shield,
    barColor: 'bg-sky-400',
    badgeBg: 'bg-sky-500',
  },
  {
    key: 'double',
    label: '2X SCORE',
    Icon: Zap,
    barColor: 'bg-yellow-400',
    badgeBg: 'bg-amber-500',
  },
];

export function HUD({ onPause, onMoveLeft, onMoveRight, onJump, onSlide }) {
  const hudRef = useRef(null);
  const swipeHintRef = useRef(null);
  const phase = useGameStore((s) => s.phase);
  const score = useGameStore((s) => s.score);
  const runCoins = useGameStore((s) => s.runCoins);
  const distance = useGameStore((s) => s.distance);
  const speed = useGameStore((s) => s.speed);
  const powerUps = useGameStore((s) => s.powerUps);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const activeChaserId = useGameStore((s) => s.activeChaserId);
  const stumbles = useGameStore((s) => s.stumbles);
  const stumbleTimer = useGameStore((s) => s.stumbleTimer);
  const chaserDistance = useGameStore((s) => s.chaserDistance);

  const activeChaser = getChaserById(activeChaserId);
  const dangerPct = Math.round((1 - Math.max(0, Math.min(1, chaserDistance))) * 100);
  const stumblePct = Math.max(
    0,
    Math.min(100, (stumbleTimer / CHASER_CONFIG.stumbleWindowSec) * 100)
  );

  useEffect(() => {
    if (!hudRef.current) return;
    gsap.fromTo(
      hudRef.current,
      { y: -24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' }
    );
    if (swipeHintRef.current) {
      gsap.fromTo(
        swipeHintRef.current,
        { opacity: 0.9, y: 10 },
        { opacity: 0, y: 0, duration: 0.6, delay: 2.4, ease: 'power2.in' }
      );
    }
  }, []);

  const speedMultiplier = (speed / GAME_CONFIG.baseSpeed).toFixed(1);

  return (
    <div
      ref={hudRef}
      className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between p-3 sm:p-5 safe-top"
    >
      {/* Left: Score, distance, power-up timers */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="comic-card rounded-2xl bg-slate-900/80 px-3.5 py-1.5 backdrop-blur-sm sm:px-4 sm:py-2">
            <div className="text-[10px] font-bold tracking-widest text-yellow-300 uppercase">
              Score
            </div>
            <div className="font-meme text-stroke-sm text-2xl leading-none text-white sm:text-4xl">
              {score.toLocaleString()}
              {powerUps.double > 0 && (
                <span className="ml-1.5 align-middle text-base text-yellow-300 sm:text-xl">
                  2X!
                </span>
              )}
            </div>
          </div>

          <div className="comic-card hidden rounded-2xl bg-slate-900/75 px-3 py-1.5 backdrop-blur-sm sm:block">
            <div className="text-[10px] font-bold tracking-widest text-sky-300 uppercase">
              Dist
            </div>
            <div className="font-meme text-xl leading-none text-white">
              {distance}m
            </div>
          </div>

          <div className="comic-card hidden rounded-2xl bg-emerald-500/90 px-2.5 py-1.5 text-slate-950 md:block">
            <div className="text-[10px] font-extrabold tracking-widest uppercase">
              Speed
            </div>
            <div className="font-meme text-lg leading-none">{speedMultiplier}x</div>
          </div>
        </div>

        {/* Chaser Proximity / Stumble Danger Bar */}
        <div
          className={`comic-card flex w-44 items-center gap-2 rounded-xl px-2.5 py-1.5 backdrop-blur-sm sm:w-52 ${
            stumbles >= 1 ? 'bg-rose-950/90' : 'bg-slate-900/80'
          }`}
        >
          <img
            src={activeChaser.image}
            alt={activeChaser.name}
            className={`h-7 w-7 shrink-0 rounded-full border-2 border-slate-900 object-cover ${
              stumbles >= 1 ? 'animate-bounce' : ''
            }`}
            style={{ backgroundColor: activeChaser.bodyColor }}
          />
          <div className="min-w-0 flex-1">
            <div className="mb-0.5 flex items-center justify-between text-[10px] font-black tracking-wide uppercase">
              <span className={stumbles >= 1 ? 'text-rose-300' : 'text-slate-200'}>
                {stumbles >= 1 ? `1 HIT LEFT!` : activeChaser.name}
              </span>
              <span className="text-yellow-300">
                {stumbles >= 1 ? `${stumbleTimer.toFixed(1)}s` : `${dangerPct}%`}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className={`h-full rounded-full transition-[width] duration-100 ${
                  stumbles >= 1
                    ? 'bg-rose-500'
                    : dangerPct > 65
                    ? 'bg-amber-400'
                    : 'bg-lime-400'
                }`}
                style={{ width: `${stumbles >= 1 ? stumblePct : dangerPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Active power-up timer bars */}
        <div className="flex flex-col gap-1.5">
          {POWERUP_META.map(({ key, label, Icon, barColor, badgeBg }) => {
            const remaining = powerUps[key] || 0;
            if (remaining <= 0) return null;
            const maxDur = GAME_CONFIG.powerUpDuration[key];
            const pct = Math.max(0, Math.min(100, (remaining / maxDur) * 100));
            return (
              <div
                key={key}
                className="comic-card flex w-40 items-center gap-2 rounded-xl bg-slate-900/85 px-2.5 py-1.5 backdrop-blur-sm sm:w-48"
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 text-white ${badgeBg}`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={2.8} />
                </span>
                <div className="flex-1">
                  <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold tracking-wide text-white">
                    <span>{label}</span>
                    <span>{remaining.toFixed(1)}s</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700">
                    <div
                      className={`h-full rounded-full transition-[width] duration-75 ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Coins + Mute + Pause */}
      <div className="pointer-events-auto flex items-center gap-2">
        <div className="comic-card flex items-center gap-1.5 rounded-2xl bg-yellow-400 px-3 py-1.5 text-slate-900 sm:px-3.5 sm:py-2">
          <Coins className="h-5 w-5 text-amber-800 sm:h-6 sm:w-6" strokeWidth={2.6} />
          <span className="font-meme text-xl leading-none sm:text-3xl">
            {runCoins}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="comic-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl bg-white text-slate-900 sm:h-12 sm:w-12"
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? (
            <VolumeX className="h-5 w-5 text-rose-500" strokeWidth={2.6} />
          ) : (
            <Volume2 className="h-5 w-5 text-slate-900" strokeWidth={2.6} />
          )}
        </button>

        <button
          type="button"
          onClick={onPause}
          className="comic-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl bg-sky-400 text-slate-900 sm:h-12 sm:w-12"
          aria-label="Pause game"
          title="Pause (P / Esc)"
        >
          <Pause className="h-5 w-5 fill-slate-900" strokeWidth={2.6} />
        </button>
      </div>

      {/* Brief mobile swipe hint */}
      <div
        ref={swipeHintRef}
        className="pointer-events-none fixed inset-x-0 bottom-24 flex justify-center sm:hidden"
      >
        <div className="comic-card rounded-full bg-slate-900/75 px-4 py-1.5 text-xs font-extrabold tracking-wider text-yellow-300 uppercase backdrop-blur-sm">
          Swipe ◀ ▲ ▼ ▶ or tap buttons
        </div>
      </div>

      {/* On-screen mobile controls */}
      {phase === 'playing' && (
        <div className="mobile-controls safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-20 items-end justify-between px-4 pb-4">
          <div className="pointer-events-auto flex items-center gap-3">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onMoveLeft?.();
              }}
              className="comic-btn flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl bg-yellow-400/90 text-slate-900 backdrop-blur-sm"
              aria-label="Move left"
            >
              <ArrowLeft className="h-7 w-7" strokeWidth={3} />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onMoveRight?.();
              }}
              className="comic-btn flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl bg-yellow-400/90 text-slate-900 backdrop-blur-sm"
              aria-label="Move right"
            >
              <ArrowRight className="h-7 w-7" strokeWidth={3} />
            </button>
          </div>

          <div className="pointer-events-auto flex flex-col items-center gap-2.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onJump?.();
              }}
              className="comic-btn flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl bg-lime-400/90 text-slate-900 backdrop-blur-sm"
              aria-label="Jump"
            >
              <ArrowUp className="h-7 w-7" strokeWidth={3} />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSlide?.();
              }}
              className="comic-btn flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl bg-rose-400/90 text-white backdrop-blur-sm"
              aria-label="Slide"
            >
              <ArrowDown className="h-7 w-7" strokeWidth={3} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
