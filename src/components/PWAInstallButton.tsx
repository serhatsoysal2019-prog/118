import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        title="Ana ekrana uygulama olarak yükle"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Yükle</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/30"
        >
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Ana Ekrana Ekle</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0d1b2d] p-6 text-center text-white shadow-2xl">
              <h3 className="font-display text-lg font-bold">
                iPhone / iPad’e Yükle
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                1. Safari’de alttaki <strong>Paylaş</strong> simgesine dokun.
                <br />
                2. Listeden <strong>Ana Ekrana Ekle</strong> seçeneğini seç.
                <br />
                3. <strong>Ekle</strong>’ye basarak tam ekran oyun simgesini oluştur.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 h-10 w-full rounded-xl bg-amber-400 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Tamam
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
