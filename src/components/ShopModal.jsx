import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { X, Coins, Check, Lock } from 'lucide-react';
import { SKINS } from '../config.js';
import { useGameStore } from '../store/useGameStore.js';
import { soundManager } from '../game/soundManager.js';

export function ShopModal({ onClose }) {
  const modalRef = useRef(null);
  const totalCoins = useGameStore((s) => s.totalCoins);
  const unlockedSkins = useGameStore((s) => s.unlockedSkins);
  const selectedSkin = useGameStore((s) => s.selectedSkin);
  const selectSkin = useGameStore((s) => s.selectSkin);
  const buySkin = useGameStore((s) => s.buySkin);
  const triggerMemePopup = useGameStore((s) => s.triggerMemePopup);

  useEffect(() => {
    if (!modalRef.current) return;
    gsap.fromTo(
      modalRef.current,
      { scale: 0.86, y: 24, opacity: 0 },
      { scale: 1, y: 0, opacity: 1, duration: 0.28, ease: 'back.out(1.8)' }
    );
  }, []);

  const handleAction = (skin) => {
    const owned = unlockedSkins.includes(skin.id);
    if (owned) {
      selectSkin(skin.id);
      soundManager.play('lane');
      return;
    }
    const bought = buySkin(skin.id);
    if (bought) {
      soundManager.play('powerup');
      triggerMemePopup('DRIP UNLOCKED!', 'yellow');
    } else {
      soundManager.play('crash');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-5">
      <div
        ref={modalRef}
        className="comic-card flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white text-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-3 border-slate-900 bg-sky-400 px-5 py-3.5">
          <div>
            <h2 className="font-meme text-stroke-sm text-4xl leading-none text-white">
              DRIP SHOP
            </h2>
            <p className="text-xs font-bold text-slate-900">
              Spend coins to unlock meme skins
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="comic-card flex items-center gap-1 rounded-xl bg-yellow-400 px-2.5 py-1">
              <Coins className="h-4 w-4 text-amber-800" strokeWidth={2.8} />
              <span className="font-meme text-xl leading-none">
                {totalCoins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="comic-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-rose-500 text-white"
              aria-label="Close shop"
            >
              <X className="h-5 w-5" strokeWidth={3} />
            </button>
          </div>
        </div>

        {/* Skins Grid */}
        <div className="grid grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2">
          {SKINS.map((skin) => {
            const owned = unlockedSkins.includes(skin.id);
            const equipped = selectedSkin === skin.id;
            const canAfford = totalCoins >= skin.price;

            return (
              <div
                key={skin.id}
                className={`comic-card flex flex-col items-center rounded-2xl p-3.5 transition ${
                  equipped ? 'bg-lime-100' : owned ? 'bg-slate-50' : 'bg-amber-50'
                }`}
              >
                <div
                  className="relative flex h-24 w-24 items-center justify-center rounded-2xl border-3 border-slate-900 shadow-inner"
                  style={{ backgroundColor: skin.bodyColor }}
                >
                  <img
                    src={skin.image}
                    alt={skin.name}
                    className="h-20 w-20 object-contain drop-shadow"
                  />
                  {equipped && (
                    <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-900 bg-lime-400">
                      <Check className="h-4 w-4 text-slate-900" strokeWidth={3} />
                    </span>
                  )}
                </div>

                <h3 className="font-meme mt-2.5 text-2xl leading-none text-slate-900">
                  {skin.name}
                </h3>
                <p className="mt-0.5 text-center text-xs font-semibold text-slate-500">
                  {skin.tagline}
                </p>

                <button
                  type="button"
                  disabled={!owned && !canAfford}
                  onClick={() => handleAction(skin)}
                  className={`comic-btn mt-3 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-black uppercase ${
                    equipped
                      ? 'bg-lime-400 text-slate-900'
                      : owned
                      ? 'bg-sky-400 text-slate-900'
                      : canAfford
                      ? 'bg-yellow-400 text-slate-900'
                      : 'cursor-not-allowed bg-slate-200 text-slate-500 opacity-80'
                  }`}
                >
                  {equipped ? (
                    <>
                      <Check className="h-4 w-4" strokeWidth={3} />
                      Equipped
                    </>
                  ) : owned ? (
                    'Equip'
                  ) : (
                    <>
                      {!canAfford && <Lock className="h-3.5 w-3.5" strokeWidth={2.8} />}
                      <Coins className="h-4 w-4 text-amber-800" strokeWidth={2.6} />
                      {skin.price}
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer tip */}
        <div className="border-t-2 border-slate-200 bg-slate-50 px-4 py-2 text-center text-[11px] font-bold text-slate-500">
          Swap any face image inside <code className="rounded bg-slate-200 px-1 text-slate-800">src/config.js</code>
        </div>
      </div>
    </div>
  );
}
