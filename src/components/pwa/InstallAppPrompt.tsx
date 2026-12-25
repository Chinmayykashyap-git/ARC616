import React from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ArcLogo } from '../common/ArcLogo';
import { isNativeAndroidPlatform } from '../../utils/nativePlatform';

export const INSTALL_DISMISSED_KEY = 'arc616_install_prompt_dismissed';

export function isRunningStandalone(): boolean {
  if (isNativeAndroidPlatform()) return true;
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

  if (isNativeAndroidPlatform() || !showInstallPrompt || isStandalonePWA) return null;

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
      className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Install ARC 616"
      onClick={handleDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-obsidian-light border-t sm:border border-white/[0.08] p-5 pb-safe space-y-4 view-transition"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <ArcLogo height={14} className="text-[#838D96]" />
            <h3 className="text-lg font-semibold text-white mt-1">Add to Home Screen</h3>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="w-9 h-9 rounded-full bg-obsidian-elevated flex items-center justify-center text-titanium"
            aria-label="Dismiss install prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-titanium leading-relaxed">
          Install ARC 616 for instant offline launches, full-screen workout logging, and zero browser chrome.
        </p>

        {isIOS ? (
          <div className="rounded-xl bg-obsidian-elevated p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center gap-3 text-titanium-bright">
              <span className="w-6 h-6 rounded-full bg-obsidian text-arc-cyan font-semibold flex items-center justify-center shrink-0">
                1
              </span>
              <span className="flex items-center gap-1.5">
                Tap <strong className="text-white inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 text-arc-cyan" /> Share</strong> in Safari
              </span>
            </div>
            <div className="flex items-center gap-3 text-titanium-bright">
              <span className="w-6 h-6 rounded-full bg-obsidian text-arc-cyan font-semibold flex items-center justify-center shrink-0">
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
            className="w-full min-h-[48px] rounded-xl bg-arc-cyan text-ink-dark font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Download className="w-4 h-4" /> Add to Home Screen
          </button>
        ) : (
          <div className="rounded-xl bg-obsidian-elevated p-3.5 flex items-center gap-3 text-xs text-titanium-bright">
            <Smartphone className="w-5 h-5 text-arc-cyan shrink-0" />
            <span>
              Open your browser menu and choose <strong className="text-white">Install App</strong> or <strong className="text-white">Add to Home Screen</strong>.
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          className="w-full min-h-[42px] rounded-xl text-xs font-medium text-titanium hover:text-white transition"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
};
