import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useApp } from '@/contexts/AppContext';
import { useRightPanel } from '@/contexts/RightPanelContext';
import { consumeRedirectTo } from '@/hooks/useTrackPreAuthLocation';
import { Circle, CircleCheck, Eye, EyeOff } from 'lucide-react';
import ScreenHeader from '@/components/ScreenHeader';
import { vmTokens } from '@/styles/themeStyles';
import { startSSOSignIn } from '@/lib/ssoCallback';
import { isCoachInApp } from '@/components/coach/coachInApp';
import {
  login as apiLogin,
  signup as apiSignup,
  API_BASE_URL,
} from '@/services/bibleService';

type Mode = 'signin' | 'signup';

interface SignInScreenProps {
  /**
   * Initial form mode. /login → 'signin', /create-account → 'signup'.
   * Users can still switch between the two on the screen.
   */
  initialMode?: Mode;
}

/**
 * Official multi-color Google "G" mark (Google branding guidelines).
 * Rendered at a fixed 18px so it reads the same in light and dark — the
 * four brand colors are constant across themes, which is exactly how
 * Google's own "Sign in with Google" button behaves. Kept as a standalone
 * component so both the button and any future callout can reuse it.
 */
function GoogleGLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** Apple "" mark. Monochrome, so it follows the current text color and
 *  reads correctly on both the light and dark card surface. */
function AppleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
}

const PASSWORD_RULES = [
  { label: '8 to 20 characters', ok: (p: string) => p.length >= 8 && p.length <= 20 },
  { label: 'At least 1 number', ok: (p: string) => /\d/.test(p) },
  { label: 'At least 1 letter', ok: (p: string) => /[a-zA-Z]/.test(p) },
];

function meetsSignupPasswordRules(password: string): boolean {
  return PASSWORD_RULES.every(rule => rule.ok(password));
}

function authErrorMessage(mode: Mode, err: unknown): string {
  if (!err || typeof err !== 'object' || !('status' in err)) return 'Network error — please try again';
  const status = (err as { status: number }).status;
  if (mode === 'signup' && status === 409) return 'An account with this email already exists. Sign in instead.';
  if (mode === 'signup' && status === 422) return 'Check your name, email and password, then try again.';
  return `Sign ${mode === 'signin' ? 'in' : 'up'} failed (${status})`;
}

export default function SignInScreen({ initialMode = 'signin' }: SignInScreenProps = {}) {
  const navigate = useNavigate();
  const { dispatch } = useApp();
  // When SignInScreen is rendered inside the desktop right panel, the
  // panel manages its own view state — calling navigate('/menu') just
  // affects the URL without closing the panel. Use rightPanel.goBack()
  // in that case so the right panel returns to its default (commentary).
  const rightPanel = useRightPanel();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isSignup = mode === 'signup';

  const handleGoogleSSO = () => {
    void startSSOSignIn(`${API_BASE_URL}/auth/sso/google/redirect`);
  };

  const handleAppleSSO = () => {
    void startSSOSignIn(`${API_BASE_URL}/auth/sso/apple/redirect`);
  };

  const handleEmailSubmit = async () => {
    setError(null);
    if (!email || !password) {
      setError('Enter your email and password');
      return;
    }
    const first = firstName.trim();
    const last = lastName.trim();
    if (mode === 'signup' && (!first || !last)) {
      setError('Enter your first and last name');
      return;
    }
    if (mode === 'signup' && !meetsSignupPasswordRules(password)) {
      setError('Use a password of 8 to 20 characters with at least one letter and one number');
      return;
    }
    setSubmitting(true);
    try {
      const user =
        mode === 'signin'
          ? await apiLogin(email, password)
          : await apiSignup({ email, password, firstName: first, lastName: last });
      dispatch({
        type: 'SET_SIGNED_IN',
        value: true,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userAvatarUrl: user.avatarUrl,
      });
      // Toast confirms the action; on desktop the right panel goes back
      // to its default (commentary), revealing the now-signed-in menu in
      // the center. On mobile, navigate to /menu where the profile pic
      // + name are visible.
      toast.success(mode === 'signin' ? 'Signed in' : 'Account created');
      const returnTo = consumeRedirectTo();
      if (rightPanel?.isRightPanel) {
        rightPanel.goBack();
      } else {
        navigate(returnTo || '/menu');
      }
    } catch (err: unknown) {
      setError(authErrorMessage(mode, err));
    } finally {
      setSubmitting(false);
    }
  };

  const inCoachApp = isCoachInApp();
  const inPanel = !!rightPanel?.isRightPanel;

  const switchMode = () => {
    setMode(isSignup ? 'signin' : 'signup');
    setError(null);
    if (!inPanel) navigate(isSignup ? '/login' : '/create-account', { replace: true });
  };

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader
        title={isSignup ? 'Create Account' : 'Log In'}
        onBack={() => navigate(inCoachApp ? '/coach' : '/menu')}
        backTestId="login-back-button"
      />

      <div className="page-body flex flex-col">
        <div className="mx-auto w-full flex-1 flex flex-col" style={{ maxWidth: 400 }}>
          <img src="/versemate-logo-white.png" alt="VerseMate" className="logo-img mx-auto mt-4" style={{ height: 36, width: 'auto' }} />
          <h2 className="mt-8 text-center text-[24px] leading-[32px] font-semibold">
            {isSignup ? 'Create your account' : 'Welcome back'}
          </h2>
          <p className="mt-2 mb-8 text-center text-[16px] leading-[24px]" style={{ color: vmTokens.textSecondary }}>
            {isSignup
              ? 'Save your bookmarks, notes and highlights on every device.'
              : 'Log in to your account'}
          </p>

          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={e => {
              e.preventDefault();
              void handleEmailSubmit();
            }}
          >
            {isSignup && (
              <div className="flex gap-4">
                <div className="flex-1 min-w-0">
                  <label htmlFor="signup-first-name" className="field-label">First name</label>
                  <input
                    id="signup-first-name"
                    autoComplete="given-name"
                    maxLength={100}
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    data-testid="signup-first-name"
                    className="field"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <label htmlFor="signup-last-name" className="field-label">Last name</label>
                  <input
                    id="signup-last-name"
                    autoComplete="family-name"
                    maxLength={100}
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    data-testid="signup-last-name"
                    className="field"
                  />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="login-email" className="field-label">Email</label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                data-testid="login-email"
                className="field"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="field-label">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  data-testid="login-password"
                  className="field"
                  style={{ paddingRight: 52 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center"
                  style={{ color: vmTokens.textSecondary }}
                >
                  {showPassword ? <EyeOff size={20} strokeWidth={1.75} /> : <Eye size={20} strokeWidth={1.75} />}
                </button>
              </div>
            </div>

            {isSignup && (
              <ul className="flex flex-col gap-2">
                {PASSWORD_RULES.map(rule => {
                  const ok = rule.ok(password);
                  const RuleIcon = ok ? CircleCheck : Circle;
                  return (
                    <li key={rule.label} className="flex items-center gap-2 text-[14px] leading-[20px]" style={{ color: vmTokens.textSecondary }}>
                      <RuleIcon size={20} strokeWidth={1.75} color={ok ? vmTokens.statusSuccess : 'currentColor'} aria-hidden="true" />
                      {rule.label}
                    </li>
                  );
                })}
              </ul>
            )}

            {error && (
              <p data-testid="login-error" role="alert" className="text-[14px] leading-[20px]" style={{ color: vmTokens.statusError }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-testid={isSignup ? 'signup-submit' : 'login-submit'}
              className="btn-gold btn-wide mt-2"
            >
              {isSignup
                ? submitting ? 'Creating account…' : 'Create Account'
                : submitting ? 'Logging in…' : 'Log In'}
            </button>
          </form>

          <div className="flex items-center gap-3 my-6 text-[14px]" style={{ color: vmTokens.textMuted }}>
            <div className="flex-1 h-px" style={{ backgroundColor: vmTokens.divider }} />
            or
            <div className="flex-1 h-px" style={{ backgroundColor: vmTokens.divider }} />
          </div>

          <div className="flex flex-col gap-3">
            <button type="button" onClick={handleGoogleSSO} disabled={submitting} data-testid="login-google-button" className="btn-line btn-wide">
              <GoogleGLogo size={20} />
              Continue with Google
            </button>
            <button type="button" onClick={handleAppleSSO} disabled={submitting} data-testid="login-apple-button" className="btn-line btn-wide">
              <AppleLogo size={20} />
              Continue with Apple
            </button>
          </div>

          <p className="mt-6 text-center text-[16px] leading-[24px]" style={{ color: vmTokens.textSecondary }}>
            {isSignup ? 'Already have an account? ' : "Don't have an account? "}
            <button type="button" onClick={switchMode} data-testid="login-mode-toggle" className="text-link">
              {isSignup ? 'Log In' : 'Create New Account'}
            </button>
          </p>

          {!inCoachApp && (
            <div className="mt-auto pt-8">
              <button
                type="button"
                data-testid="login-continue-guest"
                className="btn-quiet btn-wide"
                onClick={() => (inPanel ? rightPanel.goBack() : navigate('/read'))}
              >
                Continue without an account
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
