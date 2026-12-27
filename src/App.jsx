import { useCallback, useRef } from 'react';
import { GameCanvas } from './components/GameCanvas.jsx';
import { StartScreen } from './components/StartScreen.jsx';
import { HUD } from './components/HUD.jsx';
import { MemePopup } from './components/MemePopup.jsx';
import { ChaserBubble } from './components/ChaserBubble.jsx';
import { FlashOverlay } from './components/FlashOverlay.jsx';
import { PauseMenu } from './components/PauseMenu.jsx';
import { GameOverScreen } from './components/GameOverScreen.jsx';
import { ShopModal } from './components/ShopModal.jsx';
import { useGameStore } from './store/useGameStore.js';
import { soundManager } from './game/soundManager.js';

export default function App() {
  const engineRef = useRef(null);
  const phase = useGameStore((s) => s.phase);
  const shopOpen = useGameStore((s) => s.shopOpen);
  const startGame = useGameStore((s) => s.startGame);
  const pauseGame = useGameStore((s) => s.pauseGame);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  const setShopOpen = useGameStore((s) => s.setShopOpen);

  const handlePlay = useCallback(() => {
    soundManager.unlock();
    startGame();
    engineRef.current?.start();
  }, [startGame]);

  const handlePause = useCallback(() => {
    engineRef.current?.pause();
    pauseGame();
  }, [pauseGame]);

  const handleResume = useCallback(() => {
    engineRef.current?.resume();
    resumeGame();
  }, [resumeGame]);

  const handleHome = useCallback(() => {
    engineRef.current?.stopToMenu();
    returnToMenu();
  }, [returnToMenu]);

  const handleOpenShop = useCallback(() => {
    soundManager.unlock();
    setShopOpen(true);
  }, [setShopOpen]);

  const handleCloseShop = useCallback(() => {
    setShopOpen(false);
  }, [setShopOpen]);

  const handleMoveLeft = useCallback(() => {
    engineRef.current?.switchLane(-1);
  }, []);

  const handleMoveRight = useCallback(() => {
    engineRef.current?.switchLane(1);
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.jump();
  }, []);

  const handleSlide = useCallback(() => {
    engineRef.current?.slide();
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <GameCanvas engineRef={engineRef} />

      {phase === 'menu' && (
        <StartScreen onPlay={handlePlay} onOpenShop={handleOpenShop} />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <HUD
          onPause={handlePause}
          onMoveLeft={handleMoveLeft}
          onMoveRight={handleMoveRight}
          onJump={handleJump}
          onSlide={handleSlide}
        />
      )}

      <ChaserBubble />
      <FlashOverlay />
      <MemePopup />

      {phase === 'paused' && (
        <PauseMenu
          onResume={handleResume}
          onRestart={handlePlay}
          onHome={handleHome}
        />
      )}

      {phase === 'gameover' && (
        <GameOverScreen
          onRestart={handlePlay}
          onOpenShop={handleOpenShop}
          onHome={handleHome}
        />
      )}

      {shopOpen && <ShopModal onClose={handleCloseShop} />}
    </div>
  );
}
