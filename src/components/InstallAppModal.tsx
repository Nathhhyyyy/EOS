import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  canDirectPrompt: boolean;
  isStandalone: boolean;
  onDirectInstall: () => Promise<void>;
  onClose: () => void;
}

function detectEnvironment(): {
  platform: 'ios' | 'android' | 'desktop';
  isInAppBrowser: boolean;
} {
  if (typeof navigator === 'undefined') {
    return { platform: 'desktop', isInAppBrowser: false };
  }
  const ua = navigator.userAgent;
  const low = ua.toLowerCase();
  const platform: 'ios' | 'android' | 'desktop' = /iphone|ipad|ipod/.test(low)
    ? 'ios'
    : /android/.test(low)
      ? 'android'
      : 'desktop';
  const isInAppBrowser =
    /(fban|fbav|instagram|line\/|micromessenger|tiktok|bytedance|snapchat|twitter|; wv\))/i.test(
      ua
    );
  return { platform, isInAppBrowser };
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  canDirectPrompt,
  isStandalone,
  onDirectInstall,
  onClose,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!open) return null;
  const { platform, isInAppBrowser } = detectEnvironment();

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleRefreshPwa = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install EOS Philippine Chess App"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 66,
        background: 'rgba(2, 6, 18, 0.74)',
        backdropFilter: 'blur(8px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="eos-glass"
        style={{
          borderRadius: '20px',
          padding: '22px',
          maxWidth: '430px',
          width: '100%',
          boxShadow: 'var(--shadow)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img
              src="/eos-logo-maskable.png"
              alt="EOS App Icon"
              width={44}
              height={44}
              style={{
                borderRadius: '12px',
                border: '1px solid var(--border-strong)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
              }}
            />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.04rem', fontWeight: 900 }}>
                Install EOS Chess App
              </h3>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Home screen icon · Fullscreen · Offline AI
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close install guide"
            style={{
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              width: '30px',
              height: '30px',
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {isStandalone ? (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              color: 'var(--emerald-bright)',
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              fontSize: '0.86rem',
              fontWeight: 700,
            }}
          >
            <CheckCircle2 size={18} />
            You are already running EOS Chess in standalone app mode!
          </div>
        ) : (
          <>
            <a
              href="https://github.com/Nathhhyyyy/EOS/releases/latest/download/EOS-Philippine-Chess.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="eos-cta-primary"
              style={{
                width: '100%',
                borderRadius: '12px',
                padding: '12px 16px',
                fontWeight: 800,
                fontSize: '0.92rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                textDecoration: 'none',
              }}
            >
              <Download size={17} /> Download Auto-Updating APK (.apk)
            </a>

            {canDirectPrompt && (
              <button
                onClick={async () => {
                  await onDirectInstall();
                  onClose();
                }}
                className="eos-pill-btn"
                style={{
                  width: '100%',
                  borderRadius: '12px',
                  padding: '10px 16px',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  color: 'var(--emerald-bright)',
                  borderColor: 'rgba(16, 185, 129, 0.45)',
                  justifyContent: 'center',
                }}
              >
                <Download size={15} /> Or Install Browser Web App
              </button>
            )}

            {isInAppBrowser && (
              <div
                style={{
                  borderRadius: '12px',
                  padding: '12px',
                  background: 'rgba(245, 158, 11, 0.14)',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, color: 'var(--gold)' }}>
                  <AlertTriangle size={15} />
                  Opened inside an in-app browser
                </div>
                <div style={{ color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  Apps like Messenger, Facebook, or Instagram hide Chrome&apos;s Install menu. Tap{' '}
                  <strong>⋮ → Open in Chrome</strong> (or copy the link below and open it directly in Chrome / Safari).
                </div>
                <button
                  onClick={handleCopyLink}
                  className="eos-pill-btn"
                  style={{ alignSelf: 'flex-start', padding: '6px 11px', fontSize: '0.76rem' }}
                >
                  {copiedUrl ? <Check size={13} color="var(--emerald-bright)" /> : <Copy size={13} />}
                  {copiedUrl ? 'Link Copied!' : 'Copy Site Link'}
                </button>
              </div>
            )}

            {!canDirectPrompt && !isInAppBrowser && (
              <div
                style={{
                  borderRadius: '12px',
                  padding: '11px 13px',
                  background: 'rgba(59, 130, 246, 0.1)',
                  border: '1px solid rgba(59, 130, 246, 0.35)',
                  fontSize: '0.79rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.45,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div>
                  If your browser cached the previous page, tap below to refresh so Chrome enables <strong>Install app</strong>:
                </div>
                <button
                  onClick={handleRefreshPwa}
                  className="eos-pill-btn"
                  style={{ alignSelf: 'flex-start', padding: '6px 12px', fontSize: '0.76rem', color: 'var(--accent-bright)' }}
                >
                  <Download size={13} /> Refresh &amp; Check Install
                </button>
              </div>
            )}

            <div
              style={{
                borderRadius: '14px',
                padding: '13px',
                background: 'var(--bg-elev)',
                border:
                  platform === 'android'
                    ? '1.5px solid rgba(59,130,246,0.55)'
                    : '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.86rem' }}>
                <Smartphone size={15} color="var(--accent-bright)" />
                Android (Chrome / Edge / Samsung Internet)
              </div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: '18px',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.5,
                }}
              >
                <li>
                  {canDirectPrompt
                    ? 'Tap "Install EOS App Now" above.'
                    : <>Tap Chrome&apos;s 3-dot menu <MoreVertical size={12} style={{ verticalAlign: 'middle' }} /> at the top-right.</>}
                </li>
                <li>
                  <strong>Scroll down</strong> inside that menu past <em>Translate</em> &amp; <em>Show Reading mode</em>, then tap <strong>Add to home screen</strong> (or <strong>Install app</strong>).
                </li>
                <li>Tap <strong>Install</strong> to place the EOS icon on your phone.</li>
              </ol>
            </div>

            <div
              style={{
                borderRadius: '14px',
                padding: '13px',
                background: 'var(--bg-elev)',
                border:
                  platform === 'ios'
                    ? '1.5px solid rgba(59,130,246,0.55)'
                    : '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.86rem' }}>
                <Share size={15} color="var(--gold)" />
                iPhone &amp; iPad (Safari)
              </div>
              <ol
                style={{
                  margin: 0,
                  paddingLeft: '18px',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)',
                  lineHeight: 1.5,
                }}
              >
                <li>Open this site in <strong>Safari</strong>.</li>
                <li>
                  Tap <strong>Share</strong> <Share size={12} style={{ verticalAlign: 'middle' }} /> in Safari&apos;s bottom bar.
                </li>
                <li>
                  Tap <strong>Add to Home Screen</strong> <PlusSquare size={12} style={{ verticalAlign: 'middle' }} /> → <strong>Add</strong>.
                </li>
              </ol>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
