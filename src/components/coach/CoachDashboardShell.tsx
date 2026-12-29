/**
 * Outer chrome for the Bible-Leader Coaching dashboard (Home / Sessions /
 * Trends): the page background, the centered white card with its soft shadow,
 * and the single top nav — VerseMate wordmark + "COACHING" label on the left,
 * Home · Sessions · Trends links + the account's avatar on the right. On a
 * phone the avatar joins the wordmark's row and the links get a row of their
 * own, each a full tap target.
 *
 * Recreated from the design handoff with its fixed warm palette (see
 * dashboardTheme). The three leader screens each wrap their body in this shell
 * so the nav and card frame stay identical across routes. Loading / signed-out
 * / not-a-coach / error states render inside the same frame via <CoachGate>.
 */

import { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { CoachAuthError, type CoachAuthReason } from '@/services/coachService';
import { dt } from './dashboardTheme';
import { NARROW, TAP, usePhone } from './coachPhone';
import ConfirmEmailGate from './ConfirmEmailGate';
import { useCoachMe, useEmailCheck } from '@/hooks/useCoach';
import { useLearningOpen } from '@/hooks/useCoachLearning';
import LearningOffer from './learning/LearningOffer';
import { LEARN } from './learning/ui';
import { isCoachInApp } from './coachInApp';

type Page = 'home' | 'sessions' | 'trends';

export default function CoachDashboardShell({
  active,
  coachId,
  leaderName,
  children,
}: {
  active: Page;
  /** Present when an admin is drilling into a specific leader — switches the
   *  nav + data to that leader and shows the admin context bar. */
  coachId?: string;
  leaderName?: string;
  children: ReactNode;
}) {
  // A phone (the app's web view among them) gets the page edge to edge: a card
  // inset in the page took a fifth of a 390 px screen in margins and borders.
  const phone = usePhone();
  return (
    <div
      style={{
        // Fill the fixed-height AppLayout column and scroll internally.
        flex: '1 1 auto',
        minHeight: 0,
        background: phone ? dt.cardBg : dt.pageBg,
        color: dt.textPrimary,
        fontFamily: dt.sans,
        WebkitFontSmoothing: 'antialiased',
        padding: phone ? '0 0 48px' : 'clamp(20px, 4vw, 44px) clamp(14px, 4vw, 44px) 80px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        overflowY: 'auto',
      }}
    >
      <div data-testid="coach-frame" data-layout={phone ? 'edge' : 'card'} style={{ width: 1240, maxWidth: '100%' }}>
        <div
          style={
            phone
              ? { background: dt.cardBg, padding: '20px 16px 32px' }
              : {
                  background: dt.cardBg,
                  border: `1px solid ${dt.cardBorder}`,
                  borderRadius: 18,
                  padding: '32px clamp(18px, 4vw, 44px) 46px',
                  boxShadow: dt.shadow,
                }
          }
        >
          <TopBar active={active} coachId={coachId} />
          {coachId && <AdminContextBar coachId={coachId} leaderName={leaderName} />}
          {children}
        </div>
      </div>
    </div>
  );
}

/** Where the nav points: the leader-scoped drill-in or the leader's own. */
function basePathFor(coachId?: string): string {
  return coachId ? `/coach/leader/${coachId}` : '/coach';
}

/** An admin drilling into a leader gets a context strip: which leader, a way
 *  back to the roster, and a link to the admin tools (notes + recording links)
 *  that live on the classic management screen. */
function AdminContextBar({ coachId, leaderName }: { coachId: string; leaderName?: string }) {
  const navigate = useNavigate();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        margin: '16px 0 -8px',
        padding: '10px 14px',
        borderRadius: 10,
        background: dt.goldChip,
        border: `1px solid ${dt.goldChipBorder}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => navigate('/coach')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: dt.gold2, fontWeight: 700, fontSize: 12.5, padding: 0 }}
        >
          ← All leaders
        </button>
        <span style={{ fontSize: 12.5, color: dt.gold2 }}>
          Admin view · {leaderName || 'leader'}
        </span>
      </div>
      <button
        type="button"
        onClick={() => navigate(`/coach/leader/${coachId}/manage`)}
        data-testid="coach-admin-tools"
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: dt.gold2, fontWeight: 700, fontSize: 12.5, padding: 0 }}
      >
        Admin tools — notes &amp; recordings →
      </button>
    </div>
  );
}

function TopBar({ active, coachId }: { active: Page; coachId?: string }) {
  const { state } = useApp();
  const phone = usePhone();
  const base = basePathFor(coachId);
  const learningOpen = useLearningOpen({ enabled: !coachId });
  const meQuery = useCoachMe();
  const noCoachRecord = meQuery.error instanceof CoachAuthError;
  // An admin who is not a leader, on their own classes: back to oversight.
  const ownAdmin = !coachId && meQuery.data?.isAdmin === true && !meQuery.data.isCoach;
  const NAV: { page: Page | 'learning'; label: string; to: string }[] = [
    ...(noCoachRecord
      ? []
      : ownAdmin
        ? [
            { page: 'home' as const, label: 'Oversight', to: '/coach' },
            { page: 'sessions' as const, label: 'My classes', to: '/coach/sessions' },
          ]
        : [
          { page: 'home' as const, label: 'Home', to: base },
          { page: 'sessions' as const, label: 'Sessions', to: `${base}/sessions` },
          { page: 'trends' as const, label: 'Trends', to: `${base}/trends` },
        ]),
    ...(learningOpen && !coachId ? [{ page: 'learning' as const, label: 'Learning', to: LEARN.path }] : []),
  ];

  const initials = (() => {
    const f = (state.userFirstName || '').trim();
    const l = (state.userLastName || '').trim();
    const a = f ? f[0] : '';
    const b = l ? l[0] : '';
    return (a + b || (state.userEmail || '?')[0] || '?').toUpperCase();
  })();

  // Who is signed in, nothing more: the account's settings are the app's.
  const avatar = state.isSignedIn ? (
    <span
      aria-hidden
      data-testid="coach-profile-avatar"
      style={{
        flex: 'none',
        width: 34,
        height: 34,
        borderRadius: '50%',
        background: dt.fill1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        color: dt.gold2,
        fontSize: 13,
        overflow: 'hidden',
      }}
    >
      {state.userAvatarUrl ? (
        <img src={state.userAvatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        initials
      )}
    </span>
  ) : null;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: phone ? '6px 16px' : 16,
        flexWrap: 'wrap',
        paddingBottom: phone ? 10 : 26,
        borderBottom: `1px solid ${dt.border2}`,
      }}
    >
      <CoachBrand />
      {phone && avatar}

      <nav
        aria-label="Coaching"
        data-testid="coach-nav"
        data-layout={phone ? 'own-row' : 'inline'}
        style={
          phone
            ? { order: 3, width: '100%', display: 'flex', flexWrap: 'wrap', columnGap: 22, fontSize: 14, fontWeight: 500 }
            : { display: 'flex', alignItems: 'center', gap: 22, fontSize: 14, fontWeight: 500 }
        }
      >
        {NAV.map((n) => (
          <NavLink
            key={n.page}
            to={n.to}
            end={n.page === 'home'}
            data-testid={`coach-nav-${n.page}`}
            className={TAP}
            style={{
              color: active === n.page ? dt.textPrimary : dt.textMuted,
              textDecoration: 'none',
              cursor: 'pointer',
            }}
          >
            {n.label}
          </NavLink>
        ))}
        {!phone && avatar}
      </nav>
    </div>
  );
}

/** The VerseMate wordmark + "COACHING" label every coaching top bar opens
 *  with. A narrow phone keeps the wordmark only, as learning/ui's TopBar does. */
export function CoachBrand() {
  const narrow = useMediaQuery(NARROW);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          background: dt.darkBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: dt.darkGold,
          fontFamily: dt.serif,
          fontWeight: 600,
          fontSize: 17,
        }}
        aria-hidden
      >
        V
      </div>
      <span style={{ fontFamily: dt.serif, fontSize: 20, fontWeight: 600, letterSpacing: '-.01em' }}>
        VerseMate
      </span>
      {!narrow && (
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '.14em',
            color: dt.gold,
            borderLeft: `1px solid ${dt.border2}`,
            paddingLeft: 11,
          }}
        >
          COACHING
        </span>
      )}
    </div>
  );
}

// ─── Gate (loading / signed-out / not-a-coach / error) ───────────────────────

export function CoachGate({
  loading,
  authError,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  authError: CoachAuthReason | null;
  error: boolean;
  onRetry?: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const emailCheck = useEmailCheck(authError === 'not_a_coach');

  if (loading) {
    return (
      <div style={centered} data-testid="coach-loading">
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: '50%',
            border: `3px solid ${dt.barTrack}`,
            borderTopColor: dt.gold,
            animation: 'coach-spin 0.8s linear infinite',
          }}
        />
        <style>{'@keyframes coach-spin{to{transform:rotate(360deg)}}'}</style>
      </div>
    );
  }

  if (authError === 'signed_out') {
    return (
      <div style={centered} data-testid="coach-signed-out">
        <GraduationCap size={44} style={{ color: dt.gold }} strokeWidth={1.5} />
        <h2 style={gateTitle}>Coach sign-in</h2>
        <p style={gateBody}>Sign in to VerseMate to see your coaching feedback, trends, and settings.</p>
        <button style={primaryBtn} onClick={() => navigate('/login')} data-testid="coach-signin-cta">
          Sign in
        </button>
      </div>
    );
  }

  if (authError === 'not_a_coach' && emailCheck.pending) return null;

  if (authError === 'confirm_email' || (authError === 'not_a_coach' && emailCheck.unverified)) {
    return (
      <LearningOffer
        confirm
        fallback={<ConfirmEmailGate container={centered} title={gateTitle} body={gateBody} button={primaryBtn} iconColor={dt.gold} />}
      />
    );
  }

  if (authError === 'not_a_coach') {
    return (
      <LearningOffer fallback={
      <div style={centered} data-testid="coach-not-a-coach">
        <GraduationCap size={44} style={{ color: dt.textLight }} strokeWidth={1.5} />
        <h2 style={gateTitle}>Not a coaching account</h2>
        <p style={gateBody}>
          This account isn’t set up for Bible-study coaching yet. If you lead a group and expect feedback here,
          reach out to your coach.
        </p>
        {!isCoachInApp() && (
          <button style={secondaryBtn} onClick={() => navigate('/read')}>
            Back to reading
          </button>
        )}
      </div>
      } />
    );
  }

  if (error) {
    return (
      <div style={centered} data-testid="coach-error">
        <p style={gateBody}>Something went wrong loading your coaching data.</p>
        {onRetry ? (
          <button style={secondaryBtn} onClick={onRetry}>
            Try again
          </button>
        ) : null}
      </div>
    );
  }

  return <>{children}</>;
}

const centered: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  padding: '64px 32px',
  textAlign: 'center',
};

const gateTitle: React.CSSProperties = { fontFamily: dt.serif, fontSize: 24, fontWeight: 500, color: dt.textPrimary, margin: 0 };
const gateBody: React.CSSProperties = { fontSize: 15, color: dt.textMuted, maxWidth: 340, lineHeight: 1.55, margin: 0 };
const primaryBtn: React.CSSProperties = {
  marginTop: 6,
  padding: '10px 22px',
  borderRadius: 10,
  border: 'none',
  background: dt.darkBg,
  color: dt.darkGold,
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
};
const secondaryBtn: React.CSSProperties = {
  marginTop: 6,
  padding: '10px 22px',
  borderRadius: 10,
  border: `1px solid ${dt.inputBorder}`,
  background: dt.cardBg,
  color: dt.textPrimary,
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};
