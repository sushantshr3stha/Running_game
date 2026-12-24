import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { Play, RotateCcw, Home, Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../store/useGameStore.js';

export function PauseMenu({ onResume, onRestart, onHome }) {
  const modalRef = useRef(null);
  const muted = useGameStore((s) => s.muted);
  const toggleMute = useGameStore((s) => s.toggleMute);

  useEffect(() => {
    if (!modalRef.current) return;
    gsap.fromTo(
      modalRef.current,
      { scale: 0.8, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.22, ease: 'back.out(2)' }
    );
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div
        ref={modalRef}
        className="comic-card w-full max-w-xs rounded-3xl bg-white p-6 text-center text-slate-900"
      >
        <h2 className="font-meme text-stroke-sm text-5xl text-sky-400">
          PAUSED
        </h2>
        <p className="mt-1 text-sm font-bold text-slate-500">
          Taking a quick vibe check...
        </p>

        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="comic-btn font-meme flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-lime-400 py-3 text-3xl text-slate-900"
          >
            <Play className="h-6 w-6 fill-slate-900" strokeWidth={2.5} />
            RESUME
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="comic-btn font-meme flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-yellow-400 py-2.5 text-2xl text-slate-900"
          >
            <RotateCcw className="h-5 w-5" strokeWidth={2.8} />
            RESTART
          </button>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={toggleMute}
              className="comic-btn flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-slate-100 py-2.5 text-sm font-extrabold text-slate-900"
            >
              {muted ? (
                <>
                  <VolumeX className="h-4 w-4 text-rose-500" strokeWidth={2.8} />
                  Muted
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-emerald-600" strokeWidth={2.8} />
                  Sound On
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onHome}
              className="comic-btn flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-rose-400 py-2.5 text-sm font-extrabold text-white"
            >
              <Home className="h-4 w-4" strokeWidth={2.8} />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
