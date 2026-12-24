import { useEffect, useRef } from 'react';
import { RunnerEngine } from '../game/RunnerEngine.js';
import { soundManager } from '../game/soundManager.js';
import { useGameStore } from '../store/useGameStore.js';

export function GameCanvas({ engineRef }) {
  const containerRef = useRef(null);
  const selectedSkin = useGameStore((s) => s.selectedSkin);
  const muted = useGameStore((s) => s.muted);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    soundManager.init();
    soundManager.setMuted(useGameStore.getState().muted);

    const engine = new RunnerEngine(el);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [engineRef]);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setSkin(selectedSkin);
    }
  }, [selectedSkin, engineRef]);

  useEffect(() => {
    soundManager.setMuted(muted);
  }, [muted]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 h-full w-full touch-none overflow-hidden"
      aria-label="Sheesh Runner 3D game canvas"
    />
  );
}
