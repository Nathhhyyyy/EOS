import React from 'react';
import { CheckCircle2, Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  canDirectPrompt: boolean;
  isStandalone: boolean;
  onDirectInstall: () => Promise<void>;
  onClose: () => void;
}

function detectPlatform(): 'ios' | 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({
  open,
  canDirectPrompt,
  isStandalone,
  onDirectInstall,
  onClose,
}) => {
  if (!open) return null;
  const platform = detectPlatform();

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
          maxWidth: '420px',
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
            {canDirectPrompt && (
              <button
                onClick={async () => {
                  await onDirectInstall();
                  onClose();
                }}
                className="eos-cta-primary"
                style={{
                  width: '100%',
                  borderRadius: '12px',
                  padding: '12px 16px',
                  fontWeight: 800,
                  fontSize: '0.94rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <Download size={17} /> Install EOS App on Device
              </button>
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
                    ? 'Tap the blue "Install EOS App on Device" button above.'
                    : <>Open Chrome&apos;s menu <MoreVertical size={12} style={{ verticalAlign: 'middle' }} /> at the top-right corner.</>}
                </li>
                <li>
                  Select <strong>Install app</strong> (or <strong>Add to Home screen → Install</strong>).
                </li>
                <li>The EOS icon appears on your home screen &amp; opens without a browser bar.</li>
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
                <li>Open this site in <strong>Safari</strong> (iOS requires Safari to pin web apps).</li>
                <li>
                  Tap the <strong>Share</strong> button <Share size={12} style={{ verticalAlign: 'middle' }} /> in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong> <PlusSquare size={12} style={{ verticalAlign: 'middle' }} /> → <strong>Add</strong>.
                </li>
              </ol>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
