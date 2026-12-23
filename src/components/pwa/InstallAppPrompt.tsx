import React from 'react';
import { Download, Share, Smartphone, Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const INSTALL_DISMISSED_KEY = 'arc616_install_prompt_dismissed';

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

export function isIOSSafariBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isWebKit = /WebKit/.test(ua);
  const isCriOS = /CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return isIOS && isWebKit && !isCriOS;
}

export const InstallAppPrompt: React.FC = () => {
  const {
    showInstallPrompt,
    setShowInstallPrompt,
    isStandalonePWA,
    canNativeInstall,
    triggerNativeInstall,
  } = useApp();

  if (!showInstallPrompt || isStandalonePWA) return null;

  const isIOS = isIOSSafariBrowser();

  const handleDismiss = () => {
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setShowInstallPrompt(false);
  };

  const handleInstallClick = async () => {
    const accepted = await triggerNativeInstall();
    if (accepted) {
      setShowInstallPrompt(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/72 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Install ARC 616 App"
      onClick={handleDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[30px] sm:rounded-[30px] bg-obsidian-light/96 backdrop-blur-2xl border-t sm:border border-mint-glow/20 p-5 pb-safe space-y-4 view-transition shadow-emerald-glow"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-mint-glow to-mint-deep text-ink-dark font-display font-bold text-base flex items-center justify-center shadow-mint-glow shrink-0">
              616
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-asgard-gold flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Standalone Experience
              </div>
              <h3 className="font-display font-semibold text-2xl text-white leading-tight">
                Install ARC 616
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-10 h-10 rounded-full bg-obsidian/80 border border-mint-glow/15 flex items-center justify-center text-titanium"
            aria-label="Dismiss install prompt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-titanium leading-relaxed">
          Add ARC 616 to your home screen for instant offline gym launches, full-screen ergonomics, and zero browser bars.
        </p>

        {isIOS ? (
          <div className="rounded-2xl bg-obsidian/70 border border-mint-glow/15 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center gap-3 text-titanium-bright">
              <span className="w-7 h-7 rounded-full bg-mint-glow/15 border border-mint-glow/35 text-mint-glow font-mono font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <span className="flex items-center gap-1.5">
                Tap <strong className="text-white inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 text-mint-glow" /> Share</strong> in Safari&apos;s toolbar
              </span>
            </div>
            <div className="flex items-center gap-3 text-titanium-bright">
              <span className="w-7 h-7 rounded-full bg-asgard-gold/15 border border-asgard-gold/35 text-asgard-gold font-mono font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                Select <strong className="text-white">Add to Home Screen</strong>
              </span>
            </div>
          </div>
        ) : canNativeInstall ? (
          <button
            type="button"
            onClick={handleInstallClick}
            className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-mint-glow to-mint-deep text-ink-dark font-semibold text-sm flex items-center justify-center gap-2 shadow-mint-glow active:scale-[0.98] transition"
          >
            <Download className="w-4 h-4" /> Add to Home Screen
          </button>
        ) : (
          <div className="rounded-2xl bg-obsidian/70 border border-mint-glow/15 p-3.5 flex items-center gap-3 text-xs text-titanium-bright">
            <Smartphone className="w-5 h-5 text-mint-glow shrink-0" />
            <span>
              Open your browser menu (<strong className="text-white">⋮</strong> or <strong className="text-white">Share</strong>) and tap <strong className="text-white">Install App</strong> or <strong className="text-white">Add to Home Screen</strong>.
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          className="w-full min-h-[44px] rounded-2xl text-xs font-medium text-titanium hover:text-white transition"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
};
