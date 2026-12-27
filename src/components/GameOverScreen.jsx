import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { RotateCcw, ShoppingBag, Home, Trophy, Coins, Sparkles } from 'lucide-react';
import { getChaserById } from '../chasers.js';
import { useGameStore } from '../store/useGameStore.js';

export function GameOverScreen({ onRestart, onOpenShop, onHome }) {
  const modalRef = useRef(null);
  const score = useGameStore((s) => s.score);
  const highScore = useGameStore((s) => s.highScore);
  const runCoins = useGameStore((s) => s.runCoins);
  const newBest = useGameStore((s) => s.newBest);
  const crashReason = useGameStore((s) => s.crashReason);
  const caughtTitle = useGameStore((s) => s.caughtTitle);
  const caughtByChaserId = useGameStore((s) => s.caughtByChaserId);
  const caughtBy = caughtByChaserId ? getChaserById(caughtByChaserId) : null;

  useEffect(() => {
    if (!modalRef.current) return;
    gsap.fromTo(
      modalRef.current,
      { scale: 0.72, y: 36, opacity: 0, rotation: -3 },
      { scale: 1, y: 0, opacity: 1, rotation: 0, duration: 0.42, ease: 'back.out(2.2)' }
    );
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div
        ref={modalRef}
        className="comic-card relative w-full max-w-sm rounded-3xl bg-white p-6 text-center text-slate-900"
      >
        {newBest && (
          <div className="comic-card absolute -top-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-yellow-400 px-3.5 py-1 text-xs font-black tracking-wider text-slate-900 uppercase">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2.8} />
            New Best!
          </div>
        )}

        <h2 className="font-meme text-stroke-md mt-1 text-5xl leading-none text-rose-500 sm:text-6xl">
          {caughtTitle}
        </h2>
        <p className="mt-1.5 text-sm font-bold text-slate-600">{crashReason}</p>

        {caughtBy && (
          <div className="comic-card mt-3 flex items-center justify-center gap-2.5 rounded-2xl bg-rose-50 px-3 py-2">
            <img
              src={caughtBy.image}
              alt={caughtBy.name}
              className="h-11 w-11 rounded-full border-2 border-slate-900 object-cover"
              style={{ backgroundColor: caughtBy.bodyColor }}
            />
            <div className="text-left leading-tight">
              <div className="text-[10px] font-black tracking-wider text-rose-600 uppercase">
                Caught By
              </div>
              <div className="font-meme text-xl text-slate-900">{caughtBy.name}</div>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="comic-card rounded-2xl bg-sky-100 px-3 py-2.5">
            <div className="text-[11px] font-extrabold tracking-wider text-sky-700 uppercase">
              Final Score
            </div>
            <div className="font-meme text-stroke-sm mt-0.5 text-3xl text-white">
              {score.toLocaleString()}
            </div>
          </div>

          <div className="comic-card rounded-2xl bg-amber-100 px-3 py-2.5">
            <div className="flex items-center justify-center gap-1 text-[11px] font-extrabold tracking-wider text-amber-700 uppercase">
              <Trophy className="h-3.5 w-3.5" strokeWidth={2.8} />
              Best
            </div>
            <div className="font-meme text-stroke-sm mt-0.5 text-3xl text-yellow-300">
              {highScore.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="comic-card mt-3 flex items-center justify-center gap-2 rounded-2xl bg-yellow-300 py-2 text-slate-900">
          <Coins className="h-5 w-5 text-amber-800" strokeWidth={2.8} />
          <span className="text-sm font-extrabold">Coins collected:</span>
          <span className="font-meme text-2xl leading-none">+{runCoins}</span>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="comic-btn font-meme flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-lime-400 py-3.5 text-3xl text-slate-900"
          >
            <RotateCcw className="h-6 w-6" strokeWidth={3} />
            RESTART
          </button>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onOpenShop}
              className="comic-btn font-meme flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-sky-400 py-2.5 text-2xl text-slate-900"
            >
              <ShoppingBag className="h-5 w-5" strokeWidth={2.8} />
              SHOP
            </button>

            <button
              type="button"
              onClick={onHome}
              className="comic-btn font-meme flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-slate-200 py-2.5 text-2xl text-slate-900"
            >
              <Home className="h-5 w-5" strokeWidth={2.8} />
              MENU
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
