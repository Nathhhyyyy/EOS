import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  KeyRound,
  LogIn,
  MailCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  loginAccountAsync,
  registerAccountAsync,
  resendConfirmationAsync,
  resetPasswordAsync,
  signInWithOAuthAsync,
  updatePasswordAsync,
  UserAccount,
} from '../engine/auth';
import { isOnlineConfigured } from '../lib/supabase';
import { USER_AVATAR_COUNT, UserAvatarBadge } from './BotAvatar';
import { EosEmblem } from './EosEmblem';

interface AuthModalProps {
  initialTab?: 'login' | 'signup' | 'recovery';
  onClose: () => void;
  onAuthenticated: (account: UserAccount) => void;
  onContinueAsGuest: () => void;
}

export const COUNTRIES = [
  'Philippines',
  'United States',
  'Singapore',
  'Japan',
  'Canada',
  'Australia',
  'United Kingdom',
  'Other',
];

export const AuthModal: React.FC<AuthModalProps> = ({
  initialTab = 'login',
  onClose,
  onAuthenticated,
  onContinueAsGuest,
}) => {
  const [tab, setTab] = useState<'login' | 'signup' | 'forgot' | 'recovery'>(
    initialTab === 'recovery' ? 'recovery' : initialTab
  );
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState<string | null>(null);

  const [loginId, setLoginId] = useState('');
  const [loginPw, setLoginPw] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('Philippines');
  const [avatarId, setAvatarId] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  const [forgotEmail, setForgotEmail] = useState('');
  const [recoveryPw, setRecoveryPw] = useState('');
  const [recoveryConfirm, setRecoveryConfirm] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const res = await loginAccountAsync(loginId, loginPw, rememberMe);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      if (res.error.toLowerCase().includes('confirm') && loginId.includes('@')) {
        setNeedsVerificationEmail(loginId.trim().toLowerCase());
      }
      return;
    }
    onAuthenticated(res.account);
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (password !== confirmPw) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    const res = await registerAccountAsync({
      username,
      firstName,
      lastName,
      email,
      country,
      avatarId,
      password,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (res.notice) {
      setNotice(res.notice);
      setNeedsVerificationEmail(email.trim().toLowerCase());
    } else {
      onAuthenticated(res.account);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const res = await resetPasswordAsync(forgotEmail);
    setBusy(false);
    if (!res.ok) setError(res.error);
    else setNotice(res.message);
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (recoveryPw !== recoveryConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    const res = await updatePasswordAsync(recoveryPw);
    setBusy(false);
    if (!res.ok) setError(res.error);
    else {
      setNotice('Password updated! You can continue playing.');
      window.setTimeout(onClose, 900);
    }
  };

  const handleResendVerification = async () => {
    const target = needsVerificationEmail || email || (loginId.includes('@') ? loginId : '');
    if (!target) return;
    setBusy(true);
    setError(null);
    const res = await resendConfirmationAsync(target);
    setBusy(false);
    if (!res.ok) setError(res.error);
    else setNotice(res.message);
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    setError(null);
    setNotice(null);
    setBusy(true);
    const res = await signInWithOAuthAsync(provider);
    setBusy(false);
    if (!res.ok) {
      setError(
        `${res.error} (Make sure ${provider === 'google' ? 'Google' : 'GitHub'} provider is enabled in Supabase → Authentication → Providers.)`
      );
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '10px',
    border: '1px solid var(--border-strong)',
    background: 'var(--bg-elev)',
    color: 'var(--text)',
    fontSize: '0.88rem',
    outline: 'none',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account authentication"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(0,0,0,0.68)',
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
          padding: '24px',
          maxWidth: '420px',
          width: '100%',
          boxShadow: 'var(--shadow)',
          margin: 'auto',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <EosEmblem size={34} />
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>EOS Account</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                {isOnlineConfigured ? (
                  <>
                    <Globe size={12} color="var(--emerald-bright)" /> Global Cloud Sync
                  </>
                ) : (
                  <>
                    <HardDrive size={12} color="var(--gold)" /> Local Device &amp; Multi-Tab Sync
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close login modal"
            style={{
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              borderRadius: '10px',
              width: '32px',
              height: '32px',
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {tab !== 'recovery' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '4px',
              padding: '4px',
              borderRadius: '12px',
              background: 'var(--bg-elev)',
              marginBottom: '14px',
            }}
          >
            {(['login', 'signup'] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setError(null);
                  setNotice(null);
                }}
                style={{
                  padding: '8px',
                  borderRadius: '9px',
                  border: 'none',
                  background: tab === t ? 'var(--bg-card-hover)' : 'transparent',
                  color: tab === t ? 'var(--text)' : 'var(--text-muted)',
                  fontWeight: tab === t ? 700 : 500,
                  fontSize: '0.86rem',
                }}
              >
                {t === 'login' ? 'Log In' : 'Sign Up'}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'rgba(214, 56, 66, 0.16)',
              border: '1px solid rgba(214, 56, 66, 0.4)',
              color: '#fecaca',
              fontSize: '0.82rem',
              marginBottom: '12px',
            }}
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'var(--emerald-soft)',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              color: 'var(--emerald-bright)',
              fontSize: '0.82rem',
              marginBottom: '12px',
            }}
          >
            {notice}
          </div>
        )}

        {needsVerificationEmail && isOnlineConfigured && (
          <button
            type="button"
            disabled={busy}
            onClick={handleResendVerification}
            className="eos-pill-btn"
            style={{ width: '100%', padding: '8px 12px', fontSize: '0.78rem', marginBottom: '12px', color: 'var(--gold)' }}
          >
            <MailCheck size={14} /> Resend Confirmation Email to {needsVerificationEmail}
          </button>
        )}

        {tab === 'recovery' ? (
          <form onSubmit={handleRecoverySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Set a new password for your EOS account:
            </div>
            <input
              type="password"
              value={recoveryPw}
              onChange={(e) => setRecoveryPw(e.target.value)}
              placeholder="New password (6+ chars)"
              required
              style={inputStyle}
            />
            <input
              type="password"
              value={recoveryConfirm}
              onChange={(e) => setRecoveryConfirm(e.target.value)}
              placeholder="Confirm new password"
              required
              style={inputStyle}
            />
            <button
              type="submit"
              disabled={busy}
              className="eos-cta-primary"
              style={{ borderRadius: '11px', padding: '11px', fontWeight: 700, fontSize: '0.9rem' }}
            >
              <KeyRound size={15} /> {busy ? 'Updating…' : 'Update Password'}
            </button>
          </form>
        ) : tab === 'forgot' ? (
          <form onSubmit={handleForgotSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
            <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
              Enter your account email to receive a password reset link.
            </div>
            <input
              type="email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              placeholder="you@example.com"
              required
              style={inputStyle}
            />
            <button
              type="submit"
              disabled={busy}
              className="eos-cta-primary"
              style={{ borderRadius: '11px', padding: '11px', fontWeight: 700, fontSize: '0.9rem' }}
            >
              {busy ? 'Sending…' : 'Send Reset Link'}
            </button>
            <button
              type="button"
              onClick={() => setTab('login')}
              className="eos-pill-btn"
              style={{ padding: '8px', fontSize: '0.8rem' }}
            >
              Back to Log In
            </button>
          </form>
        ) : tab === 'login' ? (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Email or Username
              <input
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="player@eos.ph"
                required
                style={{ ...inputStyle, marginTop: '5px' }}
              />
            </label>

            <label style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Password
              <div style={{ position: 'relative', marginTop: '5px' }}>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={loginPw}
                  onChange={(e) => setLoginPw(e.target.value)}
                  placeholder="••••••••"
                  required
                  style={{ ...inputStyle, paddingRight: '38px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    padding: '4px',
                  }}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Keep me signed in
              </label>

              {isOnlineConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(loginId.includes('@') ? loginId : '');
                    setTab('forgot');
                    setError(null);
                    setNotice(null);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--emerald-bright)',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    padding: 0,
                  }}
                >
                  Forgot password?
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="eos-cta-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                borderRadius: '11px',
                padding: '12px',
                fontWeight: 700,
                fontSize: '0.94rem',
                marginTop: '2px',
                opacity: busy ? 0.65 : 1,
              }}
            >
              <LogIn size={16} /> {busy ? 'Signing in…' : 'Log In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignupSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                First name
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Juan"
                  style={{ ...inputStyle, marginTop: '4px' }}
                />
              </label>
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Last name
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Dela Cruz"
                  style={{ ...inputStyle, marginTop: '4px' }}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Username
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="tactician"
                  required
                  style={{ ...inputStyle, marginTop: '4px' }}
                />
              </label>
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Country
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  style={{ ...inputStyle, marginTop: '4px' }}
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                style={{ ...inputStyle, marginTop: '4px' }}
              />
            </label>

            <div>
              <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
                Avatar
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {Array.from({ length: USER_AVATAR_COUNT }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setAvatarId(i)}
                    style={{
                      padding: '2px',
                      borderRadius: '11px',
                      border: avatarId === i ? '2px solid var(--gold)' : '2px solid transparent',
                      background: 'transparent',
                    }}
                  >
                    <UserAvatarBadge
                      name={username || firstName || 'P'}
                      avatarId={i}
                      isGuest={false}
                      size={30}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Password (6+)
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{ ...inputStyle, marginTop: '4px' }}
                />
              </label>
              <label style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Confirm
                <input
                  type={showPw ? 'text' : 'password'}
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  required
                  style={{ ...inputStyle, marginTop: '4px' }}
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="eos-cta-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                borderRadius: '11px',
                padding: '12px',
                fontWeight: 700,
                fontSize: '0.94rem',
                marginTop: '4px',
                opacity: busy ? 0.65 : 1,
              }}
            >
              <UserPlus size={16} /> {busy ? 'Creating…' : 'Create Account'}
            </button>
          </form>
        )}

        {isOnlineConfigured && (tab === 'login' || tab === 'signup') && (
          <div style={{ marginTop: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', color: 'var(--text-muted)', fontSize: '0.72rem' }}>
              <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              <span>OR ONE-CLICK SIGN IN</span>
              <span style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleOAuth('google')}
                className="eos-pill-btn"
                style={{ padding: '9px 10px', fontSize: '0.8rem' }}
              >
                Google
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleOAuth('github')}
                className="eos-pill-btn"
                style={{ padding: '9px 10px', fontSize: '0.8rem' }}
              >
                GitHub
              </button>
            </div>
          </div>
        )}

        <button
          onClick={onContinueAsGuest}
          className="eos-pill-btn"
          style={{ width: '100%', padding: '10px', fontSize: '0.84rem', marginTop: '12px' }}
        >
          Continue as Guest
        </button>
      </div>
    </div>
  );
};
