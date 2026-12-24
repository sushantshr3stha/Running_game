import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  Play,
  ShoppingBag,
  Trophy,
  Coins,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { SKINS } from '../config.js';
import { useGameStore } from '../store/useGameStore.js';

export function StartScreen({ onPlay, onOpenShop }) {
  const cardRef = useRef(null);
  const titleRef = useRef(null);
  const highScore = useGameStore((s) => s.highScore);
  const totalCoins = useGameStore((s) => s.totalCoins);
  const selectedSkinId = useGameStore((s) => s.selectedSkin);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const activeSkin = SKINS.find((s) => s.id === selectedSkinId) || SKINS[0];

  useEffect(() => {
    if (titleRef.current) {
      gsap.fromTo(
        titleRef.current,
        { scale: 0.65, y: -30, opacity: 0, rotation: -3 },
        { scale: 1, y: 0, opacity: 1, rotation: -1.5, duration: 0.55, ease: 'back.out(2)' }
      );
      gsap.to(titleRef.current, {
        y: -7,
        duration: 1.5,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        delay: 0.55,
      });
    }
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { y: 36, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, delay: 0.12, ease: 'back.out(1.6)' }
      );
    }
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 safe-top safe-bottom">
      {/* Top Bar: Best Score, Total Coins, Mute */}
      <div className="pointer-events-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="comic-card flex items-center gap-1.5 rounded-2xl bg-slate-900/85 px-3 py-1.5 backdrop-blur-sm">
            <Trophy className="h-4 w-4 text-yellow-400 sm:h-5 sm:w-5" strokeWidth={2.6} />
            <span className="font-meme text-lg leading-none text-white sm:text-2xl">
              {highScore.toLocaleString()}
            </span>
          </div>
          <div className="comic-card flex items-center gap-1.5 rounded-2xl bg-yellow-400 px-3 py-1.5 text-slate-900">
            <Coins className="h-4 w-4 text-amber-800 sm:h-5 sm:w-5" strokeWidth={2.6} />
            <span className="font-meme text-lg leading-none sm:text-2xl">
              {totalCoins.toLocaleString()}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="comic-btn flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl bg-white text-slate-900"
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        >
          {muted ? (
            <VolumeX className="h-5 w-5 text-rose-500" strokeWidth={2.6} />
          ) : (
            <Volume2 className="h-5 w-5 text-slate-900" strokeWidth={2.6} />
          )}
        </button>
      </div>

      {/* Title */}
      <div className="mt-2 flex flex-col items-center text-center sm:mt-0">
        <div ref={titleRef} className="select-none">
          <div className="inline-block rounded-full border-3 border-slate-900 bg-rose-500 px-3.5 py-0.5 text-xs font-extrabold tracking-widest text-white uppercase shadow-[0_3px_0_#111827] sm:text-sm">
            No Cap Endless Edition
          </div>
          <h1 className="font-meme text-stroke-lg mt-1 text-6xl leading-[0.9] text-yellow-300 sm:text-8xl">
            SHEESH
            <br />
            <span className="text-white">RUNNER</span>
          </h1>
        </div>
      </div>

      {/* Bottom Action Panel */}
      <div ref={cardRef} className="pointer-events-auto mx-auto flex w-full max-w-sm flex-col items-center gap-3">
        {/* Active Skin Chip */}
        <button
          type="button"
          onClick={onOpenShop}
          className="comic-btn flex cursor-pointer items-center gap-2.5 rounded-full bg-white/95 py-1.5 pr-4 pl-2 text-slate-900 backdrop-blur-sm"
        >
          <img
            src={activeSkin.image}
            alt={activeSkin.name}
            className="h-9 w-9 rounded-full border-2 border-slate-900 bg-amber-100 object-cover"
          />
          <div className="text-left leading-tight">
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              Active Skin
            </div>
            <div className="text-sm font-extrabold text-slate-900">
              {activeSkin.name}
            </div>
          </div>
        </button>

        {/* Play & Shop Buttons */}
        <div className="flex w-full gap-3">
          <button
            type="button"
            onClick={onPlay}
            className="comic-btn font-meme flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-lime-400 px-6 py-3.5 text-3xl text-slate-900 sm:text-4xl"
          >
            <Play className="h-7 w-7 fill-slate-900" strokeWidth={2.5} />
            PLAY
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="comic-btn font-meme flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-sky-400 px-5 py-3.5 text-2xl text-slate-900 sm:text-3xl"
          >
            <ShoppingBag className="h-6 w-6" strokeWidth={2.8} />
            SHOP
          </button>
        </div>

        {/* Compact Controls Hint */}
        <div className="comic-card flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-slate-900/75 px-3.5 py-2 text-[11px] font-bold text-slate-100 backdrop-blur-sm sm:text-xs">
          <span className="inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5 text-yellow-300" />
            <ArrowRight className="h-3.5 w-3.5 text-yellow-300" />
            Lanes (A/D)
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowUp className="h-3.5 w-3.5 text-lime-300" />
            Jump (W)
          </span>
          <span className="inline-flex items-center gap-1">
            <ArrowDown className="h-3.5 w-3.5 text-rose-300" />
            Slide (S)
          </span>
          <span className="text-sky-300">• Swipe on mobile</span>
        </div>
      </div>
    </div>
  );
}
