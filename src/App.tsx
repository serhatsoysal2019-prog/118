import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Crown,
  Flame,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameEngine } from './game/engine';
import { HERO_PHOTO_PATH } from './game/faceSprite';
import { HudSnapshot, InputState } from './game/types';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';

const INITIAL_HUD: HudSnapshot = {
  state: 'TITLE_MENU',
  score: 0,
  highScore: 0,
  coins: 0,
  lives: 3,
  timeLeft: 400,
  power: 'small',
  muted: false,
  hatEnabled: false,
  progress: 0,
  timeBonus: 0,
  stompCount: 0,
  clearReason: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [avatarUrl, setAvatarUrl] = useState<string>('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(
      canvas,
      (snapshot) => setHud(snapshot),
      (url) => setAvatarUrl(url)
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleTouch = (control: keyof InputState, pressed: boolean) => {
    engineRef.current?.setTouchInput(control, pressed);
  };

  const portraitSrc = avatarUrl || HERO_PHOTO_PATH;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b1624] text-slate-50">
      {/* Compact single-row top HUD bar */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-[#0d1b2d]/95 px-4 py-2 sm:px-6">
        <div className="flex shrink-0 items-center gap-3">
          <div className="flex h-9 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sky-500/15">
            <img
              src={portraitSrc}
              alt="Oyuncu yüzü"
              referrerPolicy="no-referrer"
              className={
                avatarUrl
                  ? 'h-full w-full object-contain'
                  : 'h-full w-full object-cover object-top'
              }
            />
          </div>
          <span className="font-display whitespace-nowrap text-base font-bold tracking-tight text-white sm:text-lg">
            Klasik 1-1
          </span>
        </div>

        <div className="hidden items-center gap-5 text-sm md:flex">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xs font-medium text-slate-400">Skor</span>
            <span className="font-mono-tabular font-semibold text-white">
              {hud.score.toString().padStart(6, '0')}
            </span>
          </div>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Coins className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span className="font-mono-tabular font-semibold text-amber-300">
              {hud.coins.toString().padStart(2, '0')}
            </span>
          </div>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Heart className="h-4 w-4 fill-rose-500 text-rose-500" aria-hidden="true" />
            <span className="font-mono-tabular font-semibold text-white">
              {hud.lives}
            </span>
          </div>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-xs font-medium text-slate-400">Süre</span>
            <span
              className={`font-mono-tabular font-semibold ${
                hud.timeLeft < 60 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {hud.timeLeft}
            </span>
          </div>
          {hud.power === 'fire' && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-orange-300">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                Ateş Gücü
              </span>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <PWAInstallButton />

          <button
            type="button"
            onClick={() => engineRef.current?.toggleHat()}
            className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              hud.hatEnabled
                ? 'bg-rose-700 text-white hover:bg-rose-600'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
            title="Şapka tak veya çıkar"
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {hud.hatEnabled ? 'Şapka Açık' : 'Şapka Kapalı'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            aria-label={hud.muted ? 'Sesi aç' : 'Sesi kapat'}
            title={hud.muted ? 'Sesi aç (M)' : 'Sesi kapat (M)'}
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {(hud.state === 'PLAYING' || hud.state === 'PAUSED') && (
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              aria-label={hud.state === 'PAUSED' ? 'Devam et' : 'Duraklat'}
              title={hud.state === 'PAUSED' ? 'Devam et (P)' : 'Duraklat (P)'}
            >
              {hud.state === 'PAUSED' ? (
                <Play className="h-4 w-4" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
            </button>
          )}

          {hud.state !== 'TITLE_MENU' && (
            <button
              type="button"
              onClick={() => engineRef.current?.restartLevel()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              aria-label="Baştan başlat"
              title="Baştan başlat (R)"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      <div className="relative h-1 w-full shrink-0 bg-slate-900">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-400 transition-[width] duration-150"
          style={{ width: `${Math.round(hud.progress * 100)}%` }}
        />
      </div>

      <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-sky-500">
        <canvas ref={canvasRef} className="h-full w-full" />

        {hud.state === 'PLAYING' && (
          <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between text-xs font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] md:hidden">
            <div className="flex items-center gap-3 font-mono-tabular">
              <span>{hud.score.toString().padStart(6, '0')}</span>
              <span className="text-amber-300">Altın {hud.coins}</span>
            </div>
            <div className="flex items-center gap-3 font-mono-tabular">
              <span className="text-rose-200">Can {hud.lives}</span>
              <span>{hud.timeLeft}s</span>
            </div>
          </div>
        )}

        {hud.state === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px]">
            <div className="flex w-full max-w-md flex-col items-center rounded-2xl border border-white/20 bg-[#0d1b2d]/90 p-6 text-center shadow-2xl sm:p-8">
              <div className="mb-4 flex h-28 w-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-300/80 bg-gradient-to-b from-sky-400 to-sky-600 shadow-lg">
                <img
                  src={portraitSrc}
                  alt="Kahraman portresi"
                  referrerPolicy="no-referrer"
                  className={
                    avatarUrl
                      ? 'h-full w-full object-contain p-1'
                      : 'h-full w-full object-cover object-top'
                  }
                />
              </div>

              <h1
                className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Klasik 1-1 Macerası
              </h1>

              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-300">
                İlk bölüm, borular, altın bloklar, düşmanlar ve bayrak direği hazır. Bu sefer kahraman sensin.
              </p>

              <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => engineRef.current?.startGame()}
                  className="flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-amber-400 px-6 text-base font-bold text-slate-950 shadow-md transition-transform hover:bg-amber-300 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
                  Oyunu Başlat
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span>Ok / WASD: Yürü</span>
                <span aria-hidden="true">·</span>
                <span>Boşluk / W: Zıpla</span>
                <span aria-hidden="true">·</span>
                <span>Shift: Koş ve Ateş</span>
              </div>

              {hud.highScore > 0 && (
                <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-amber-300">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-mono-tabular">
                    En Yüksek Skor: {hud.highScore}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {hud.state === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
            <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-white/15 bg-[#0d1b2d]/95 p-7 text-center shadow-2xl">
              <h2 className="font-display text-2xl font-bold text-white">
                Oyun Duraklatıldı
              </h2>
              <p className="mt-2 text-xs text-slate-400">
                Ok / WASD: Yürü · Boşluk: Zıpla · Shift: Koş / Ateş · P: Devam
              </p>
              <div className="mt-6 flex w-full flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePause()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
                >
                  <Play className="h-4 w-4 fill-slate-950" aria-hidden="true" />
                  Devam Et
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartLevel()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/15"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Baştan Başla
                </button>
              </div>
            </div>
          </div>
        )}

        {hud.state === 'LEVEL_CLEAR' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]">
            <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-amber-300/40 bg-[#0d1b2d]/92 p-7 text-center shadow-2xl">
              <div className="mb-3 flex h-20 w-18 items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-400 bg-sky-500/40">
                <img
                  src={portraitSrc}
                  alt="Kazanan kahraman"
                  referrerPolicy="no-referrer"
                  className={
                    avatarUrl
                      ? 'h-full w-full object-contain p-0.5'
                      : 'h-full w-full object-cover object-top'
                  }
                />
              </div>
              <h2 className="font-display text-3xl font-extrabold text-amber-300">
                Bölüm Tamamlandı!
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Kaleye ulaştın, tebrikler.
              </p>

              <div className="mt-5 w-full space-y-2 border-t border-white/10 pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Toplam Skor</span>
                  <span className="font-mono-tabular font-bold text-white">{hud.score}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Toplanan Altın</span>
                  <span className="font-mono-tabular font-semibold text-amber-300">{hud.coins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Süre Bonusu</span>
                  <span className="font-mono-tabular font-semibold text-emerald-300">+{hud.timeBonus}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Alt Edilen Düşman</span>
                  <span className="font-mono-tabular font-semibold text-white">{hud.stompCount}</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-2">
                  <span className="text-slate-400">En Yüksek Skor</span>
                  <span className="font-mono-tabular font-bold text-amber-400">{hud.highScore}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.restartLevel()}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Tekrar Oyna
              </button>
            </div>
          </div>
        )}

        {hud.state === 'GAME_OVER' && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
            <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-white/15 bg-[#0d1b2d]/95 p-7 text-center shadow-2xl">
              <h2 className="font-display text-3xl font-extrabold text-rose-400">
                Oyun Bitti
              </h2>
              <p className="mt-1.5 text-sm text-slate-300">
                Tekrar dene ve bayrak direğine ulaş.
              </p>

              <div className="mt-5 w-full space-y-2 border-t border-white/10 pt-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Skor</span>
                  <span className="font-mono-tabular font-bold text-white">{hud.score}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Altın</span>
                  <span className="font-mono-tabular font-semibold text-amber-300">{hud.coins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">En Yüksek Skor</span>
                  <span className="font-mono-tabular font-bold text-amber-400">{hud.highScore}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.restartLevel()}
                className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Tekrar Oyna
              </button>
            </div>
          </div>
        )}

        {hud.state === 'PLAYING' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex items-end justify-between px-3 lg:hidden">
            <div className="pointer-events-auto flex items-center gap-2.5">
              <button
                type="button"
                onPointerDown={() => handleTouch('left', true)}
                onPointerUp={() => handleTouch('left', false)}
                onPointerLeave={() => handleTouch('left', false)}
                onPointerCancel={() => handleTouch('left', false)}
                className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/30 bg-slate-950/55 text-white backdrop-blur-sm active:bg-white/30"
                aria-label="Sola git"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onPointerDown={() => handleTouch('right', true)}
                onPointerUp={() => handleTouch('right', false)}
                onPointerLeave={() => handleTouch('right', false)}
                onPointerCancel={() => handleTouch('right', false)}
                className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/30 bg-slate-950/55 text-white backdrop-blur-sm active:bg-white/30"
                aria-label="Sağa git"
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-2.5">
              <button
                type="button"
                onPointerDown={() => {
                  handleTouch('run', true);
                  handleTouch('fire', true);
                }}
                onPointerUp={() => {
                  handleTouch('run', false);
                  handleTouch('fire', false);
                }}
                onPointerLeave={() => {
                  handleTouch('run', false);
                  handleTouch('fire', false);
                }}
                onPointerCancel={() => {
                  handleTouch('run', false);
                  handleTouch('fire', false);
                }}
                className="flex h-14 w-14 items-center justify-center rounded-2xl border border-orange-300/40 bg-orange-600/65 text-xs font-bold text-white backdrop-blur-sm active:bg-orange-400/80"
                aria-label="Koş ve ateş et"
              >
                <Flame className="h-6 w-6" />
              </button>
              <button
                type="button"
                onPointerDown={() => handleTouch('jump', true)}
                onPointerUp={() => handleTouch('jump', false)}
                onPointerLeave={() => handleTouch('jump', false)}
                onPointerCancel={() => handleTouch('jump', false)}
                className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200/50 bg-amber-400/85 text-slate-950 shadow-lg backdrop-blur-sm active:bg-amber-300"
                aria-label="Zıpla"
              >
                <ArrowUp className="h-7 w-7 stroke-[2.75]" />
              </button>
            </div>
          </div>
        )}
      </main>

      <OfflineIndicator />
    </div>
  );
}
