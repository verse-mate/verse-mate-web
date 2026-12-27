/**
 * Shared visual primitives + state boundary for the Bible-Coach portal
 * screens (/coach, /coach/trends, /coach/feedback).
 *
 * Everything here is styled with the app's `vmTokens` so the portal matches
 * the rest of VerseMate in both light and dark themes. Screens compose these
 * instead of re-deriving card / label / pill styling.
 */

import { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, GraduationCap, LogIn } from 'lucide-react';
import { vmTokens } from '@/styles/themeStyles';
import { useRubric } from '@/hooks/useRubric';
import { dateLabelOf, pdfDownloadUrl, statusColor } from '@/services/coachService';
import { dt } from './dashboardTheme';
import ConfirmEmailGate from './ConfirmEmailGate';
import { isCoachInApp } from './coachInApp';
import { TAP } from './coachPhone';
import { useEmailCheck } from '@/hooks/useCoach';
import type { CoachAuthReason, CoachReportSummary } from '@/services/coachService';

// ─── Card ──────────────────────────────────────────────────────────────────

export function CoachCard({
  children,
  style,
  testId,
}: {
  children: ReactNode;
  style?: CSSProperties;
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      style={{
        background: vmTokens.surfaceRaisedBg,
        border: `1px solid ${vmTokens.divider}`,
        borderRadius: 14,
        padding: 16,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function PdfDownload({
  reportId,
  pdfUrl,
  style,
  onPrint,
}: {
  reportId: string;
  pdfUrl?: string;
  style?: CSSProperties;
  onPrint?: () => void;
}) {
  const href = pdfDownloadUrl(pdfUrl);
  const look: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    borderRadius: 9,
    border: `1px solid ${vmTokens.gold}`,
    color: vmTokens.gold,
    fontSize: 13,
    fontWeight: 600,
    textDecoration: 'none',
    ...style,
  };
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        download
        data-testid={`coach-report-pdf-${reportId}`}
        className={TAP}
        style={look}
      >
        <Download size={15} strokeWidth={2} /> Download PDF
      </a>
    );
  }
  if (!onPrint || isCoachInApp()) return null;
  return (
    <button
      type="button"
      onClick={onPrint}
      data-testid={`coach-report-pdf-${reportId}`}
      className={TAP}
      style={{ ...look, background: 'none', cursor: 'pointer' }}
    >
      <Download size={15} strokeWidth={2} /> Download PDF
    </button>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p
      style={{
        fontSize: 12,
        fontWeight: 600,
        letterSpacing: 0.4,
        textTransform: 'uppercase',
        color: vmTokens.textTertiary,
        margin: '0 0 10px 2px',
        overflowWrap: 'anywhere',
      }}
    >
      {children}
    </p>
  );
}

export function PipelineCopyTag({
  reportId,
  held,
  omitTestId,
}: {
  reportId: string;
  held?: boolean;
  omitTestId?: boolean;
}) {
  if (!held) return null;
  return (
    <span
      data-testid={omitTestId ? undefined : `coach-pipeline-copy-${reportId}`}
      style={{
        display: 'inline-block',
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '.03em',
        color: dt.rust,
        background: dt.rustBg,
        padding: '3px 8px',
        borderRadius: 5,
      }}
    >
      Pipeline copy, not visible to the leader
    </span>
  );
}

// ─── Status pill ─────────────────────────────────────────────────────────────

export function StatusPill({
  status,
  emoji,
  size = 'md',
}: {
  status?: string;
  emoji?: string;
  size?: 'sm' | 'md';
}) {
  // Band labels come from the served rubric, so a renamed band keeps its
  // colour instead of falling through to the bottom one.
  const { rubric } = useRubric();
  const bandLabels = (rubric?.statusBands ?? []).map((b) => b.label);
  const color = statusColor(status ?? '', bandLabels);
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: size === 'sm' ? '2px 8px' : '4px 10px',
        borderRadius: 999,
        fontSize: size === 'sm' ? 11 : 12,
        fontWeight: 600,
        color,
        background: 'color-mix(in srgb, currentColor 12%, transparent)',
        border: `1px solid color-mix(in srgb, ${color} 35%, transparent)`,
        whiteSpace: 'nowrap',
      }}
    >
      {emoji ? <span aria-hidden>{emoji}</span> : null}
      {status}
    </span>
  );
}

// ─── Score ring ──────────────────────────────────────────────────────────────

/** A compact circular score gauge (0–100) tinted by status color. */
export function ScoreRing({
  value,
  status,
  diameter = 96,
}: {
  value?: number;
  status?: string;
  diameter?: number;
}) {
  // Band labels come from the served rubric, so a renamed band keeps its
  // colour instead of falling through to the bottom one.
  const { rubric } = useRubric();
  const bandLabels = (rubric?.statusBands ?? []).map((b) => b.label);
  const color = statusColor(status ?? '', bandLabels);
  const pct = value === undefined ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      style={{
        width: diameter,
        height: diameter,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        background: `conic-gradient(${color} ${pct * 3.6}deg, ${vmTokens.divider} 0deg)`,
        flexShrink: 0,
      }}
      aria-label={value === undefined ? 'No score' : `Score ${value} out of 100`}
    >
      <div
        style={{
          width: diameter - 14,
          height: diameter - 14,
          borderRadius: '50%',
          background: vmTokens.surfaceRaisedBg,
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <span style={{ fontSize: diameter * 0.28, fontWeight: 700, color: vmTokens.textPrimary, lineHeight: 1 }}>
          {value === undefined ? '–' : Math.round(value)}
        </span>
        <span style={{ fontSize: 10, color: vmTokens.textTertiary, marginTop: 2 }}>/ 100</span>
      </div>
    </div>
  );
}

// ─── Latest-session hero ─────────────────────────────────────────────────────

/** The "latest session at a glance" card: score ring + session/date + status
 *  and the delta vs. the prior session. Shared by the leader (admin drill-in)
 *  and the coach's own dashboard so the two stay identical. */
export function LatestSessionHero({
  latest,
  delta,
  testId = 'coach-latest-card',
}: {
  latest: CoachReportSummary;
  delta: number | null;
  testId?: string;
}) {
  return (
    <CoachCard testId={testId} style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
      <ScoreRing value={latest.score} status={latest.status} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <SectionLabel>Latest session</SectionLabel>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: vmTokens.textPrimary }}>{latest.session}</p>
        <p style={{ margin: '2px 0 8px', fontSize: 12.5, color: vmTokens.textTertiary }}>{dateLabelOf(latest)}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <StatusPill status={latest.status} emoji={latest.statusEmoji} />
          {delta !== null && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: delta >= 0 ? vmTokens.statusSuccess : vmTokens.statusError,
              }}
            >
              {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)} vs. prior
            </span>
          )}
        </div>
      </div>
    </CoachCard>
  );
}

// ─── State boundary (loading / signed-out / not-a-coach / error) ─────────────

interface CoachStateProps {
  loading: boolean;
  authError: CoachAuthReason | null;
  error: boolean;
  onRetry?: () => void;
  children: ReactNode;
}

export function CoachStateBoundary({ loading, authError, error, onRetry, children }: CoachStateProps) {
  const navigate = useNavigate();
  const emailCheck = useEmailCheck(authError === 'not_a_coach');

  if (loading) {
    return (
      <div style={centeredStyle}>
        <div
          data-testid="coach-loading"
          style={{
            width: 34,
            height: 34,
            borderRadius: '50%',
            border: `3px solid ${vmTokens.divider}`,
            borderTopColor: vmTokens.gold,
            animation: 'coach-spin 0.8s linear infinite',
          }}
        />
        <style>{'@keyframes coach-spin{to{transform:rotate(360deg)}}'}</style>
      </div>
    );
  }

  if (authError === 'signed_out') {
    return (
      <div style={centeredStyle} data-testid="coach-signed-out">
        <GraduationCap size={44} style={{ color: vmTokens.gold }} strokeWidth={1.5} />
        <h2 style={gateTitle}>Coach sign-in</h2>
        <p style={gateBody}>Sign in to VerseMate to see your coaching feedback, trends, and settings.</p>
        <button style={primaryBtn} onClick={() => navigate('/login')} data-testid="coach-signin-cta">
          <LogIn size={16} strokeWidth={2} /> Sign in
        </button>
      </div>
    );
  }

  if (authError === 'not_a_coach' && emailCheck.pending) return null;

  if (authError === 'confirm_email' || (authError === 'not_a_coach' && emailCheck.unverified)) {
    return (
      <ConfirmEmailGate container={centeredStyle} title={gateTitle} body={gateBody} button={primaryBtn} iconColor={vmTokens.gold} />
    );
  }

  if (authError === 'not_a_coach') {
    return (
      <div style={centeredStyle} data-testid="coach-not-a-coach">
        <GraduationCap size={44} style={{ color: vmTokens.textTertiary }} strokeWidth={1.5} />
        <h2 style={gateTitle}>Not a coaching account</h2>
        <p style={gateBody}>
          This account isn’t set up for Bible-study coaching yet. If you lead a group and expect feedback here,
          reach out to your coach.
        </p>
        {!isCoachInApp() && <button style={secondaryBtn} onClick={() => navigate('/read')}>Back to reading</button>}
      </div>
    );
  }

  if (error) {
    return (
      <div style={centeredStyle} data-testid="coach-error">
        <p style={gateBody}>Something went wrong loading your coaching data.</p>
        {onRetry ? (
          <button style={secondaryBtn} onClick={onRetry}>Try again</button>
        ) : null}
      </div>
    );
  }

  return <>{children}</>;
}

const centeredStyle: CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  padding: 32,
  textAlign: 'center',
};

const gateTitle: CSSProperties = {
  fontSize: 18,
  fontWeight: 700,
  color: vmTokens.textPrimary,
  margin: 0,
};

const gateBody: CSSProperties = {
  fontSize: 14,
  color: vmTokens.textSecondary,
  maxWidth: 320,
  lineHeight: 1.5,
  margin: 0,
};

const primaryBtn: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  marginTop: 6,
  padding: '10px 20px',
  borderRadius: 10,
  border: 'none',
  background: vmTokens.gold,
  color: vmTokens.goldOnLight,
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};

const secondaryBtn: CSSProperties = {
  marginTop: 6,
  padding: '10px 20px',
  borderRadius: 10,
  border: `1px solid ${vmTokens.divider}`,
  background: vmTokens.surfaceRaisedBg,
  color: vmTokens.textPrimary,
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};
