/**
 * Coaching dashboard, Trends.
 *
 * Renders the design handoff's monthly view, month pills, a dark month-summary
 * band, a score trajectory, month-at-a-glance table, cluster deep dive,
 * strengths / growth, recommended focus, and expandable per-session detail.
 *
 * Two data sources, same design: the signed-in leader's own months
 * (/coach/trends → /coach/monthly-summary) and an admin drilling into a leader
 * (/coach/leader/:coachId/trends → the admin monthly-summary endpoint).
 */

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  useMyMonthlySummary,
  useLeaderMonthlySummary,
  coachState,
} from '@/hooks/useCoach';
import CoachDashboardShell, { CoachGate } from '@/components/coach/CoachDashboardShell';
import CoachLineChart from '@/components/coach/CoachLineChart';
import { dt, statusBand, clusterMeta } from '@/components/coach/dashboardTheme';
import { usePhone } from '@/components/coach/coachPhone';
import { bandLabelsOf, clusterKey, clusterOrder, shortCode, useRubric } from '@/hooks/useRubric';
import type { LeaderMonthlySummary } from '@/services/coachService';

const NO_MONTHS: string[] = [];

export default function CoachTrendsScreen() {
  const { coachId } = useParams();
  return <LeaderTrends coachId={coachId} />;
}

// ─── Monthly trends (design handoff), self or admin drill-in ───────────────

function LeaderTrends({ coachId }: { coachId?: string }) {
  const admin = !!coachId;
  const [month, setMonth] = useState(currentMonth());
  const [openApp, setOpenApp] = useState<number | null>(null);

  const selfQuery = useMyMonthlySummary(admin ? '' : month);
  const adminQuery = useLeaderMonthlySummary(coachId ?? '', admin ? month : '');
  const query = admin ? adminQuery : selfQuery;
  const state = coachState(query);
  const data = state.data;
  const summary = data?.summary ?? null;
  const leaderName = data?.profile?.name ?? '';

  const knownMonths = data?.availableMonths ?? NO_MONTHS;

  // Land on the most recent completed month when the current month is empty.
  useEffect(() => {
    if (data && !data.summary && knownMonths.length > 0 && !knownMonths.includes(month)) {
      setMonth(knownMonths[0]);
    }
  }, [data, knownMonths, month]);

  const months = knownMonths.length > 0 ? knownMonths : [month];

  return (
    <CoachDashboardShell active="trends" coachId={coachId} leaderName={leaderName}>
      <div style={{ padding: '36px 0 6px' }}>
        <div style={{ marginBottom: 22 }}>
          <h1 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 40, lineHeight: 1.05, letterSpacing: '-.02em', margin: '0 0 8px' }}>
            Trends
          </h1>
          <p style={{ fontSize: 16, color: dt.textMuted, margin: 0 }}>
            Monthly coaching summaries across your ministry. Click a month to open its full breakdown.
          </p>
        </div>

        <CoachGate loading={state.loading} authError={state.authError} error={state.error} onRetry={() => query.refetch()}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
            {months.map((m) => {
              const active = m === month;
              const isLoaded = summary && summary.month === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMonth(m);
                    setOpenApp(null);
                  }}
                  data-testid={`coach-month-${m}`}
                  style={{
                    cursor: 'pointer',
                    textAlign: 'left',
                    background: active ? dt.darkBg : dt.innerBg,
                    color: active ? dt.darkGold : dt.textPrimary,
                    border: `1px solid ${active ? dt.darkBg : dt.cardBorder}`,
                    borderRadius: 12,
                    padding: '12px 18px',
                    minWidth: 132,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{labelFor(m)}</div>
                  <div style={{ fontSize: 12.5, opacity: 0.72, marginTop: 2 }}>
                    {isLoaded ? `${summary.composite.toFixed(1)} · ${summary.sessionsCount} sessions` : 'View summary'}
                  </div>
                </button>
              );
            })}
          </div>

          {summary ? (
            <MonthDetail summary={summary} openApp={openApp} setOpenApp={setOpenApp} />
          ) : (
            <div style={{ background: dt.innerBg, border: `1px dashed ${dt.dashed}`, borderRadius: 12, padding: 24, fontSize: 14.5, color: dt.textMuted, lineHeight: 1.65 }}>
              No monthly summary for {labelFor(month)} yet. Monthly breakdowns appear once a month has scored sessions.
            </div>
          )}
        </CoachGate>
      </div>
    </CoachDashboardShell>
  );
}

function MonthDetail({
  summary: s,
  openApp,
  setOpenApp,
}: {
  summary: LeaderMonthlySummary;
  openApp: number | null;
  setOpenApp: (v: number | null) => void;
}) {
  // Cluster accents and band colours both follow the SERVED order, so a
  // renamed or added one keeps a sensible colour rather than falling through
  // to the worst on the page.
  const { rubric } = useRubric();
  const clusterNames = clusterOrder(rubric);
  const glanceClusters = clusterNames.map((name) => ({ code: shortCode(name), key: clusterKey(name) as keyof LeaderMonthlySummary['clusterAvg'] }));
  const dimensionCount = rubric?.dimensions.length ?? 0;
  // On a phone: the glance table scrolls sideways under a sticky date and
  // session column, and each per-session row and dimension line stacks.
  const phone = usePhone();
  const glanceColumns = phone
    ? `minmax(120px, 1.2fr) ${glanceClusters.map(() => '44px').join(' ')} 56px 92px`
    : `58px 1fr ${glanceClusters.map(() => '44px').join(' ')} 66px 96px`;
  const sticky = (background: string): React.CSSProperties =>
    phone ? { position: 'sticky', left: 0, zIndex: 1, background, boxShadow: '8px 0 8px -8px rgba(50,40,20,.3)' } : {};
  const bandLabels = bandLabelsOf(rubric);
  const band = statusBand(s.status.label, bandLabels);
  const deltaText =
    s.delta == null ? 'Baseline month' : `${s.delta > 0 ? '▲ ' : '▼ '}${Math.abs(s.delta).toFixed(1)} vs. ${s.priorMonthLabel}`;
  const best = [...s.trajectory].sort((a, b) => b.composite - a.composite)[0];

  return (
    <>
      {/* Month header band */}
      <div style={{ background: dt.darkBg, color: dt.darkText, borderRadius: 14, padding: phone ? '20px 18px' : '26px 30px', marginBottom: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.12em', color: dt.brightGold, marginBottom: 8 }}>MONTHLY COACHING SUMMARY</div>
            <h2 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 30, margin: '0 0 6px' }}>{s.monthLabel}</h2>
            <div style={{ fontSize: 13.5, color: dt.darkMuted }}>
              {s.sessionsCount} session{s.sessionsCount === 1 ? '' : 's'} analyzed · weighted composite{rubric ? ` (${rubric.model}, ${dimensionCount} dimensions × ${clusterNames.length} clusters)` : ''}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: dt.serif, fontSize: 40, lineHeight: 1, color: dt.darkText }}>
              {s.composite.toFixed(1)}
              <span style={{ fontSize: 18, color: dt.darkMuted2 }}> / 100</span>
            </div>
            <div style={{ display: 'inline-block', marginTop: 8, fontSize: 11, fontWeight: 700, letterSpacing: '.05em', color: band.c, background: band.bg, padding: '4px 10px', borderRadius: 6 }}>
              {s.status.label}
            </div>
            <div style={{ fontSize: 12.5, color: '#9FCBA8', marginTop: 6 }}>{deltaText}</div>
          </div>
        </div>
      </div>

      {/* Summary prose */}
      {s.trends[0] && (
        <p style={{ fontFamily: dt.serif, fontSize: 20, lineHeight: 1.55, color: dt.darkBorder, margin: '0 0 28px' }}>{s.trends[0]}</p>
      )}

      {/* Score trajectory */}
      {s.trajectory.length > 1 && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 11px', margin: '0 0 14px' }}>
            <h3 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: 0 }}>Score trajectory</h3>
            {best && <span style={{ fontSize: 12, color: dt.textLight }}>Best · {best.date.slice(5)} {best.session} ({best.composite.toFixed(1)})</span>}
          </div>
          <div style={{ background: dt.innerBg, border: `1px solid ${dt.border2}`, borderRadius: 12, padding: phone ? '16px 14px 10px' : '20px 22px 12px', marginBottom: 14 }}>
            <CoachLineChart values={s.trajectory.map((t) => Math.round(t.composite * 10) / 10)} max={100} color={dt.gold} labels={s.trajectory.map((t) => t.date.slice(5))} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 34 }}>
            {s.trajectory.map((t, i) => {
              const dband = t.delta == null ? statusBand('', bandLabels) : t.delta >= 0 ? { c: dt.green, bg: dt.greenBg } : { c: dt.rust, bg: dt.rustBg };
              return (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, background: dt.innerBg, border: `1px solid ${dt.border2}`, borderRadius: 9, padding: '8px 12px', fontSize: 12.5 }}>
                  <span style={{ color: dt.textLight, fontWeight: 600 }}>{t.date.slice(5)}</span>
                  <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{t.composite.toFixed(1)}</span>
                  <span style={{ fontSize: 9.5, fontWeight: 700, padding: '3px 6px', borderRadius: 5, color: dband.c, background: dband.bg }}>
                    {t.delta == null ? '—' : `${t.delta >= 0 ? '+' : ''}${t.delta.toFixed(1)}`}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Month at a glance */}
      <h3 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: '0 0 14px' }}>Month at a glance</h3>
      <div style={{ border: `1px solid ${dt.border2}`, borderRadius: 12, overflow: 'hidden', marginBottom: 34 }}>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 620 }}>
            <div style={{ display: 'grid', gridTemplateColumns: glanceColumns, gap: 10, padding: '11px 16px', background: dt.fill1, fontSize: 10.5, fontWeight: 700, letterSpacing: '.04em', color: dt.gold }}>
              {phone ? (
                <div style={sticky(dt.fill1)}>SESSION</div>
              ) : (
                <>
                  <div>DATE</div>
                  <div>SESSION</div>
                </>
              )}
              {glanceClusters.map((c) => (
                <div key={c.key} style={{ textAlign: 'right' }}>{c.code}</div>
              ))}
              <div style={{ textAlign: 'right' }}>COMP</div>
              <div style={{ textAlign: 'right' }}>STATUS</div>
            </div>
            {s.glance.rows.map((g, i) => {
              const gb = statusBand(g.status, bandLabels);
              return (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: glanceColumns, gap: 10, padding: '12px 16px', borderTop: `1px solid ${dt.rowDivider}`, fontSize: 13, alignItems: 'center' }}>
                  {phone ? (
                    <div data-testid="coach-glance-label" style={{ fontWeight: 600, ...sticky(dt.cardBg) }}>
                      <span style={{ color: dt.textLight, marginRight: 8 }}>{g.date.slice(5)}</span>
                      {g.session}
                    </div>
                  ) : (
                    <>
                      <div style={{ color: dt.textLight, fontWeight: 600 }}>{g.date.slice(5)}</div>
                      <div style={{ fontWeight: 600 }}>{g.session}</div>
                    </>
                  )}
                  {glanceClusters.map((c) => (
                    <PctCell key={c.key} v={g[c.key] ?? null} />
                  ))}
                  <div style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{g.composite.toFixed(1)}</div>
                  <div style={{ justifySelf: 'end', fontSize: 9.5, fontWeight: 700, padding: '4px 7px', borderRadius: 5, color: gb.c, background: gb.bg }}>{g.status}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cluster deep dive */}
      {s.clusters.length > 0 && (
        <>
          <h3 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: '0 0 14px' }}>Cluster deep dive</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 14, marginBottom: 34 }}>
            {s.clusters.map((c) => {
              const cb = statusBand(c.statusLabel, bandLabels);
              return (
                <div key={c.key} style={{ background: dt.innerBg, border: `1px solid ${dt.border2}`, borderRadius: 13, padding: '20px 22px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '2px 10px' }}>
                    <h4 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 19, margin: 0 }}>{c.name}</h4>
                    <span style={{ fontSize: 12, color: dt.textLight }}>Weight {c.weight}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '12px 0 14px' }}>
                    <div style={{ flex: 1, height: 9, background: dt.barTrack, borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ height: '100%', borderRadius: 99, width: `${c.avgPct ?? 0}%`, background: cb.c }} />
                    </div>
                    <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: 15 }}>{c.avgPct == null ? 'N/A' : `${c.avgPct}%`}</span>
                    {c.statusLabel && <span style={{ fontSize: 10, fontWeight: 700, padding: '4px 8px', borderRadius: 5, color: cb.c, background: cb.bg }}>{c.statusLabel}</span>}
                  </div>
                  {c.strongestDim && c.weakestDim && (
                    <div style={{ fontSize: 13, color: dt.body, lineHeight: 1.7 }}>
                      <div><span style={{ color: dt.green, fontWeight: 700 }}>↑ Strongest</span> · {c.strongestDim.name} ({c.strongestDim.val.toFixed(1)}/5)</div>
                      <div><span style={{ color: dt.rust, fontWeight: 700 }}>↓ Weakest</span> · {c.weakestDim.name} ({c.weakestDim.val.toFixed(1)}/5)</div>
                    </div>
                  )}
                  {c.insight && <p style={{ fontSize: 13, color: dt.textMuted, lineHeight: 1.55, margin: '10px 0 0', borderTop: `1px dashed ${dt.dashed}`, paddingTop: 10 }}>{c.insight}</p>}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Strengths / growth */}
      {(s.strengths.length > 0 || s.growth.length > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 24, marginBottom: 32 }}>
          {s.strengths.length > 0 && (
            <div>
              <h3 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 20, margin: '0 0 12px' }}>Key strengths</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {s.strengths.map((x, i) => (
                  <BulletLine key={i} color={dt.green} text={x.text} session={x.session} />
                ))}
              </div>
            </div>
          )}
          {s.growth.length > 0 && (
            <div>
              <h3 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 20, margin: '0 0 12px' }}>Key growth areas</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {s.growth.map((x, i) => (
                  <BulletLine key={i} color={dt.rust} text={x.text} session={x.session} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recommended focus */}
      {s.focus.goals.length > 0 && (
        <div style={{ background: dt.goldChip, borderRadius: 13, padding: '22px 24px', marginBottom: 36 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.1em', color: dt.gold, marginBottom: 12 }}>
            RECOMMENDED FOCUS FOR NEXT MONTH{s.focus.clusterName ? ` · ${s.focus.clusterName}${s.focus.clusterPct != null ? ` (${s.focus.clusterPct}%)` : ''}` : ''}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {s.focus.goals.map((g, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, fontSize: 14, lineHeight: 1.55, color: dt.body }}>
                <span style={{ color: dt.gold, fontWeight: 700, flex: 'none' }}>→</span>
                <span>{g}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-session detail */}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 11px', margin: '0 0 4px' }}>
        <h3 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: 0 }}>Per-session detail</h3>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: dt.gold2, background: dt.goldChip, padding: '4px 10px', borderRadius: 99 }}>{`All ${dimensionCount} dimensions`}</span>
      </div>
      <p style={{ margin: '0 0 16px', fontSize: 14, color: dt.textLight }}>Every session this month, scored across all {dimensionCount} dimensions. Click a session to expand.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {s.sessions.map((sess, i) => {
          const sb = statusBand(sess.status, bandLabels);
          const isOpen = openApp === i;
          return (
            <div key={i} style={{ border: `1px solid ${dt.border2}`, borderRadius: 12, overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => setOpenApp(isOpen ? null : i)}
                data-testid={`coach-appendix-${i}`}
                data-layout={phone ? 'stacked' : 'row'}
                style={{
                  display: 'grid',
                  ...(phone
                    ? { gridTemplateColumns: '44px minmax(0, 1fr) auto 12px', gridTemplateAreas: '"date name score chev" ". status status ."', gap: '6px 10px', padding: '14px 14px' }
                    : { gridTemplateColumns: '60px 1fr 66px 100px 16px', gap: 14, padding: '15px 18px' }),
                  alignItems: 'center',
                  cursor: 'pointer',
                  background: dt.innerBg,
                  width: '100%',
                  border: 'none',
                  textAlign: 'left',
                }}
              >
                <div style={{ fontSize: 13, color: dt.textLight, fontWeight: 600, ...(phone ? { gridArea: 'date' } : null) }}>{sess.date.slice(5)}</div>
                <div style={{ fontWeight: 600, fontSize: 15, minWidth: 0, ...(phone ? { gridArea: 'name' } : null) }}>{sess.session}</div>
                <div style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', ...(phone ? { gridArea: 'score' } : null) }}>{sess.composite.toFixed(1)}</div>
                <div style={{ justifySelf: phone ? 'start' : 'end', fontSize: 9.5, fontWeight: 700, padding: '4px 8px', borderRadius: 5, color: sb.c, background: sb.bg, ...(phone ? { gridArea: 'status' } : null) }}>{sess.status}</div>
                <div style={{ textAlign: 'right', color: dt.chevron, fontSize: 11, ...(phone ? { gridArea: 'chev' } : null) }}>{isOpen ? '▾' : '▸'}</div>
              </button>
              {isOpen && (
                <div style={{ padding: phone ? '4px 14px 14px' : '4px 18px 16px', background: dt.innerBg, borderTop: `1px solid ${dt.rowDivider}` }}>
                  {sess.dimensions.map((d) => {
                    const cm = clusterMeta(d.cluster, clusterNames);
                    const area = (name: string): React.CSSProperties => (phone ? { gridArea: name } : {});
                    return (
                      <div
                        key={d.n}
                        data-testid="coach-appendix-dimension"
                        data-layout={phone ? 'stacked' : 'row'}
                        style={{
                          display: 'grid',
                          ...(phone
                            ? { gridTemplateColumns: '20px minmax(0, 1fr) auto', gridTemplateAreas: '"n name score" ". cluster cluster" ". note note"', gap: '4px 10px' }
                            : { gridTemplateColumns: '20px 1.3fr 138px 48px 2fr', gap: 12 }),
                          alignItems: 'center',
                          padding: '9px 0',
                          borderTop: `1px solid ${dt.rowDivider}`,
                        }}
                      >
                        <div style={{ fontSize: 12, color: dt.textFaint, fontWeight: 600, ...area('n') }}>{d.n}</div>
                        <div style={{ fontWeight: 600, fontSize: 13.5, minWidth: 0, ...area('name') }}>{d.name}</div>
                        <div style={area('cluster')}>
                          <span style={{ fontSize: 9, fontWeight: 700, padding: '3px 7px', borderRadius: 5, color: cm.c, background: cm.bg }}>{cm.name}</span>
                        </div>
                        <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: 13, ...area('score') }}>{d.score == null ? 'N/A' : `${d.score}/5`}</div>
                        <div style={{ fontSize: 12.5, color: dt.textMuted, lineHeight: 1.45, ...area('note') }}>{d.note}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function PctCell({ v }: { v: number | null }) {
  return (
    <div style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: dt.textMuted }}>{v == null ? '—' : `${v}`}</div>
  );
}

function BulletLine({ color, text, session }: { color: string; text: string; session: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, fontSize: 13.5, lineHeight: 1.55, color: dt.body }}>
      <span style={{ color, flex: 'none' }}>●</span>
      <span>
        {text} {session && <span style={{ color: dt.textLight, fontSize: 12 }}>({session})</span>}
      </span>
    </div>
  );
}

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function labelFor(m: string): string {
  const [y, mo] = m.split('-').map(Number);
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return mo >= 1 && mo <= 12 ? `${names[mo - 1]} ${y}` : m;
}
