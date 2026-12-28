/**
 * Coaching dashboard — Sessions (/coach/sessions).
 *
 * Two jobs from the design handoff: manage the leader's recurring classes
 * and revisit past coaching reports. The classes are the VerseMate notetaker's
 * schedule: each one's link, first or next date, start time and zone are what
 * it joins by, and each card says when it records next and how its last run
 * went. The card under the heading connects the leader's Zoom account (the bot
 * then joins as their guest) or disconnects it; once connected, their Zoom
 * meetings are listed so one can become a class in a click. Zoom sends the
 * leader back here with `?zoom=connected`. Multiple recurring classes per week
 * are supported; adding, editing and removing are live. Choosing a past session
 * opens it on Home's Full report tab.
 *
 * Under the classes, Class settings (the leader's church and Bible coach;
 * /coach/settings lands there). On a phone each past session stacks into a
 * small card instead of a five-column row.
 *
 * An admin drilling into a leader (/coach/leader/:coachId/sessions) schedules,
 * edits and removes that leader's classes through the admin class routes, and
 * sees the same activity; the Zoom account and the settings stay the leader's
 * own business.
 *
 * Wired to the real /coach API: classes via /coach/classes (or
 * /coach/admin/classes for an admin) and past sessions via
 * /coach/reports/summary, one page at a time. The mock's /55 grade is shown as the live /100 + status.
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, CheckCircle2, CircleOff } from 'lucide-react';
import {
  useAdminLeader,
  useCoachMe,
  useCoachReportSummaries,
  useCoachClasses,
  useAdminClasses,
  useNotetakerActivity,
  useNotetakerMeetings,
  useNotetakerStatus,
  coachKeys,
  coachState,
} from '@/hooks/useCoach';
import {
  createAdminCoachClass,
  createCoachClass,
  deleteAdminCoachClass,
  deleteCoachClass,
  setAdminClassShareLink,
  setClassShareLink,
  type ShareLinkAction,
  updateAdminCoachClass,
  updateCoachClass,
  type ClassActivity,
  type CoachClass,
  type CoachClassInput,
  type CoachClassRecurrence,
  type CoachReportSummary,
  type NotetakerMeeting,
} from '@/services/coachService';
import CoachDashboardShell, { CoachGate } from '@/components/coach/CoachDashboardShell';
import { Btn, Dialog, muted } from '@/components/coach/learning/ui';
import { TimeZoneOptions } from '@/components/coach/ClassSchedule';
import ClassActivityLines from '@/components/coach/ClassActivity';
import { NotetakerConnectPanel } from '@/components/coach/NotetakerConnectCard';
import ClassSettings from '@/components/coach/ClassSettings';
import { FIELD, TAP, usePhone } from '@/components/coach/coachPhone';
import { dt, letterGrade, statusBand } from '@/components/coach/dashboardTheme';
import { PipelineCopyTag } from '@/components/coach/CoachUi';
import { useRubric } from '@/hooks/useRubric';
import {
  RECURRENCE_OPTIONS,
  classDraft,
  classInput,
  classSaveProblem,
  classWhen,
  draftProblems,
  notetakerState,
  notetakerText,
  zoomLinkHintText,
  type ClassDraft,
} from '@/lib/coachClassSchedule';

export default function CoachSessionsScreen() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Admin drill-in when a :coachId is present: the admin manages this leader's
  // classes through the admin routes, which take the same roster id.
  const { coachId } = useParams();
  const admin = !!coachId;
  const base = admin ? `/coach/leader/${coachId}` : '/coach';

  // An admin who is not a leader has classes of their own (to try the
  // notetaker as a leader would) but no coaching reports.
  const me = useCoachMe();
  const ownAdmin = !admin && me.data?.isAdmin === true && !me.data.isCoach;
  const summaries = useCoachReportSummaries({ coachId, enabled: admin || me.data?.isCoach === true });
  const adminLeader = useAdminLeader(coachId);
  const selfClasses = useCoachClasses({ enabled: !admin });
  const adminClasses = useAdminClasses({ enabled: admin });

  const reports = coachState(summaries);
  const reportList: CoachReportSummary[] | undefined = summaries.data?.pages.flatMap((p) => p.items);
  const classesState = admin ? coachState(adminClasses) : coachState(selfClasses);
  const classList: CoachClass[] = admin
    ? (adminClasses.data || []).filter((c) => c.leader.id === coachId)
    : selfClasses.data || [];
  const leaderName = adminLeader?.name || '';

  // The leader's Zoom account and its meetings (the leader's own view only),
  // and what the bot did for each class.
  const status = useNotetakerStatus({ enabled: !admin && classesState.data !== undefined });
  const connected = !admin && status.data?.known === true && status.data.connected;
  const meetings = useNotetakerMeetings({ enabled: connected });
  // Class Setup may create, reschedule and delete the leader's own Zoom
  // meetings once their connection allows it (notetaker D31); a class's
  // meeting is theirs when it is in that list.
  const canManage = connected && status.data?.canManageMeetings === true;
  const meetingOf = (classId: string): NotetakerMeeting | undefined =>
    meetings.data?.available ? meetings.data.meetings.find((m) => m.classId === classId) : undefined;
  const [removing, setRemoving] = useState<CoachClass | null>(null);
  const [removeMeetingToo, setRemoveMeetingToo] = useState(false);
  const activity = useNotetakerActivity({ admin, enabled: classesState.data !== undefined });
  const activityOf = (id: string): ClassActivity | undefined =>
    activity.data?.available ? activity.data.classes[id] : undefined;

  // The add form, empty or filled from a Zoom meeting; its key restarts it.
  const [adding, setAdding] = useState<{ key: string; draft?: ClassDraft } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const addForm = useRef<HTMLDivElement>(null);
  const showAdd = adding !== null;

  // Zoom sends a leader who connected from this page back with ?zoom=connected:
  // say so once, read the connection again, and drop the marker from the URL.
  const [searchParams, setSearchParams] = useSearchParams();
  const zoomReturn = !admin && searchParams.get('zoom') === 'connected';
  const zoomReturnSeen = useRef(false);
  useEffect(() => {
    if (!zoomReturn || zoomReturnSeen.current) return;
    zoomReturnSeen.current = true;
    toast.success('Zoom connected. The notetaker now joins your classes as your guest.');
    queryClient.invalidateQueries({ queryKey: coachKeys.notetakerStatus });
    queryClient.invalidateQueries({ queryKey: coachKeys.notetakerMeetings });
    setSearchParams(
      (params) => {
        params.delete('zoom');
        return params;
      },
      { replace: true },
    );
  }, [zoomReturn, queryClient, setSearchParams]);

  const recordMeeting = (m: NotetakerMeeting) => {
    setEditing(null);
    setAdding({
      key: `meeting:${m.meetingId}`,
      draft: classDraft({
        name: m.topic,
        zoomLink: m.joinUrl,
        classDate: m.classDate,
        startTime: m.startTime,
        timeZone: m.timeZone,
        recurrence: m.recurrence,
        notetaker: true,
      }),
    });
  };
  useEffect(() => {
    if (adding?.draft) addForm.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [adding]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: coachKeys.classes });
    queryClient.invalidateQueries({ queryKey: coachKeys.adminClasses });
    queryClient.invalidateQueries({ queryKey: admin ? coachKeys.adminNotetakerActivity : coachKeys.notetakerActivity });
    if (admin) queryClient.invalidateQueries({ queryKey: coachKeys.notetakerZoom });
    else queryClient.invalidateQueries({ queryKey: coachKeys.notetakerMeetings });
  };
  const createMutation = useMutation({
    mutationFn: ({ input, createZoomMeeting }: { input: CoachClassInput; createZoomMeeting?: boolean }) =>
      admin
        ? createAdminCoachClass(coachId, input)
        : createCoachClass(createZoomMeeting ? { ...input, createZoomMeeting: true } : input),
    onSuccess: (_cls, { createZoomMeeting }) => {
      invalidate();
      setAdding(null);
      toast.success(admin ? 'Class scheduled' : createZoomMeeting ? 'Class added, and its Zoom meeting created' : 'Class added');
    },
    onError: (err) => toast.error(classSaveProblem(err, 'Could not add the class')),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, input, syncZoom }: { id: string; input: CoachClassInput; syncZoom?: boolean }) =>
      admin ? updateAdminCoachClass(id, input) : updateCoachClass(id, syncZoom ? { ...input, syncZoom: true } : input),
    onSuccess: (_cls, { syncZoom }) => {
      invalidate();
      setEditing(null);
      toast.success(syncZoom ? 'Class saved, and its Zoom meeting changed' : 'Class saved');
    },
    onError: (err) => toast.error(classSaveProblem(err, 'Could not save the class')),
  });
  const deleteMutation = useMutation({
    mutationFn: ({ id, deleteZoomMeeting }: { id: string; deleteZoomMeeting?: boolean }) =>
      admin ? deleteAdminCoachClass(id) : deleteCoachClass(id, { deleteZoomMeeting }),
    onSuccess: (_r, { deleteZoomMeeting }) => {
      invalidate();
      setRemoving(null);
      toast.success(deleteZoomMeeting ? 'Class and its Zoom meeting removed' : 'Class removed');
    },
    onError: (err) => toast.error(classSaveProblem(err, 'Could not remove the class')),
  });

  const shareMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: ShareLinkAction }) =>
      admin ? setAdminClassShareLink(id, action) : setClassShareLink(id, action),
    onSuccess: (_cls, { action }) => {
      invalidate();
      toast.success(action === 'off' ? 'Recordings page turned off' : 'New recordings link made');
    },
    onError: (err) => toast.error(classSaveProblem(err, 'Could not change the recordings link')),
  });

  const sessionList = [...(reportList || [])].sort(byDateDesc);

  return (
    <CoachDashboardShell active="sessions" coachId={coachId} leaderName={leaderName}>
      <CoachGate
        loading={(!admin && me.isLoading) || reports.loading || classesState.loading}
        authError={reports.authError || classesState.authError}
        error={reports.error || classesState.error}
        onRetry={() => {
          summaries.refetch();
          (admin ? adminClasses : selfClasses).refetch();
        }}
      >
        <div style={{ padding: '36px 0 6px' }}>
          <div style={{ marginBottom: 28 }}>
            <h1 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 40, lineHeight: 1.05, letterSpacing: '-.02em', margin: '0 0 8px' }}>
              Sessions
            </h1>
            <p style={{ fontSize: 16, color: dt.textMuted, margin: 0 }}>
              {admin
                ? 'This leader’s classes and past coaching reports. Schedule, edit or remove a class for them here.'
                : ownAdmin
                  ? 'Your own classes, as an admin: connect your Zoom and schedule classes to see the notetaker as a leader does.'
                  : 'Manage your recurring classes and revisit past coaching reports.'}
            </p>
          </div>

          {!admin && <NotetakerConnectPanel />}

          {connected && meetings.data?.available && meetings.data.meetings.length > 0 && (
            <ZoomMeetings meetings={meetings.data.meetings} onRecord={recordMeeting} />
          )}

          {/* Recurring classes */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <h2 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: 0 }}>Recurring classes</h2>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setAdding((a) => (a ? null : { key: 'new' }));
              }}
              data-testid="coach-sessions-add"
              className={TAP}
              style={{ background: dt.darkBg, color: dt.darkGold, fontWeight: 700, fontSize: 13.5, padding: '10px 16px', borderRadius: 9, border: 'none', cursor: 'pointer' }}
            >
              {admin ? '+ Schedule a class' : '+ Add a class'}
            </button>
          </div>

          {adding && (
            <div ref={addForm}>
              <ClassForm
                key={adding.key}
                initial={adding.draft}
                title={admin ? 'NEW CLASS FOR THIS LEADER' : adding.draft ? 'NEW CLASS FROM ZOOM' : 'NEW RECURRING CLASS'}
                submitLabel={admin ? 'Schedule class' : 'Add class'}
                footnote="Add as many as you need — multiple recurring classes per week are supported."
                busy={createMutation.isPending}
                onCancel={() => setAdding(null)}
                onSubmit={(input, extra) => createMutation.mutate({ input, createZoomMeeting: extra.createZoomMeeting })}
                zoom={admin || adding.draft ? undefined : canManage ? 'can-create' : connected ? 'reconnect' : undefined}
                reconnectUrl={status.data?.portalConnectUrl || status.data?.connectUrl}
              />
            </div>
          )}

          {classList.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 14, marginBottom: 44 }}>
              {classList.map((c) =>
                editing === c.id ? (
                  <div key={c.id} style={{ gridColumn: '1 / -1' }}>
                    <ClassForm
                      initial={classDraft(c)}
                      title="EDIT CLASS"
                      submitLabel="Save"
                      busy={updateMutation.isPending}
                      onCancel={() => setEditing(null)}
                      onSubmit={(input, extra) => updateMutation.mutate({ id: c.id, input, syncZoom: extra.syncZoom })}
                      syncOption={!admin && canManage && meetingOf(c.id) !== undefined}
                    />
                  </div>
                ) : (
                  <ClassCard
                    key={c.id}
                    cls={c}
                    activity={activityOf(c.id)}
                    sharing={shareMutation.isPending}
                    onShare={(action) => shareMutation.mutate({ id: c.id, action })}
                    onEdit={() => {
                      setAdding(null);
                      setEditing(c.id);
                    }}
                    onRemove={() => {
                      if (!admin && canManage && meetingOf(c.id)) {
                        // Its meeting is in the leader's Zoom: ask whether it goes too.
                        setRemoveMeetingToo(false);
                        setRemoving(c);
                      } else if (window.confirm(`Remove “${c.name}”? The notetaker stops joining it. This can’t be undone.`)) {
                        deleteMutation.mutate({ id: c.id });
                      }
                    }}
                  />
                ),
              )}
            </div>
          ) : (
            !showAdd && (
              <div style={{ background: dt.innerBg, border: `1px dashed ${dt.dashed}`, borderRadius: 13, padding: '20px 22px', marginBottom: 44, fontSize: 14, color: dt.textMuted }}>
                {admin
                  ? 'This leader has no classes yet. Schedule one so their sessions get recorded and coached.'
                  : 'No classes yet. Add your first class so your sessions get recorded and coached.'}
              </div>
            )
          )}

          {removing && (
            <Dialog title={`Remove “${removing.name}”?`} onClose={() => !deleteMutation.isPending && setRemoving(null)}>
              <p style={{ ...muted, color: dt.body, margin: '0 0 14px' }}>The notetaker stops joining it. This can’t be undone.</p>
              <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 14, margin: '0 0 18px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={removeMeetingToo}
                  onChange={(e) => setRemoveMeetingToo(e.target.checked)}
                  data-testid="coach-class-remove-zoom"
                />
                Also delete its meeting in your Zoom account
              </label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Btn
                  kind="danger"
                  onClick={() => deleteMutation.mutate({ id: removing.id, deleteZoomMeeting: removeMeetingToo })}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending ? 'Removing…' : removeMeetingToo ? 'Remove class and meeting' : 'Remove class'}
                </Btn>
                <Btn kind="outline" onClick={() => setRemoving(null)} disabled={deleteMutation.isPending}>
                  Keep it
                </Btn>
              </div>
            </Dialog>
          )}

          {!admin && me.data && <ClassSettings me={me.data} />}

          {/* Past sessions (leaders only: an admin's own classes have no reports) */}
          {!ownAdmin && (
          <>
          <h2 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: '0 0 14px' }}>Past sessions</h2>
          {sessionList.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sessionList.map((s) => (
                <PastSessionRow key={s.id} report={s} onView={() => navigate(`${base}?s=${encodeURIComponent(s.id)}`)} />
              ))}
              {summaries.hasNextPage && (
                <button
                  type="button"
                  onClick={() => summaries.fetchNextPage()}
                  disabled={summaries.isFetchingNextPage}
                  data-testid="coach-sessions-more"
                  className={TAP}
                  style={{ alignSelf: 'center', marginTop: 8, cursor: 'pointer', fontSize: 13.5, fontWeight: 700, color: dt.gold2, background: dt.goldChip, border: `1px solid ${dt.goldChipBorder}`, padding: '9px 16px', borderRadius: 8 }}
                >
                  {summaries.isFetchingNextPage ? 'Loading…' : 'Show more sessions'}
                </button>
              )}
              {summaries.isFetchNextPageError && (
                <div style={{ fontSize: 13, color: dt.rust, textAlign: 'center' }}>Could not load more sessions. Try again.</div>
              )}
            </div>
          ) : (
            <div style={{ background: dt.innerBg, border: `1px dashed ${dt.dashed}`, borderRadius: 13, padding: '20px 22px', fontSize: 14, color: dt.textMuted }}>
              No coached sessions yet.
            </div>
          )}
          </>
          )}
        </div>
      </CoachGate>
    </CoachDashboardShell>
  );
}

// ─── Class card ──────────────────────────────────────────────────────────────

function ClassCard({
  cls,
  activity,
  onEdit,
  onRemove,
  onShare,
  sharing,
}: {
  cls: CoachClass;
  activity: ClassActivity | undefined;
  onEdit: () => void;
  /** The class's recordings page (ThorSPB/notetaker D33): a new link or off. */
  onShare: (action: ShareLinkAction) => void;
  sharing: boolean;
  onRemove: () => void;
}) {
  const state = notetakerState(cls);
  const stateColor = state.kind === 'ready' ? dt.green : state.kind === 'off' ? dt.textLight : dt.rust;
  const StateIcon = state.kind === 'ready' ? CheckCircle2 : state.kind === 'off' ? CircleOff : AlertTriangle;
  return (
    <div style={{ background: dt.innerBg, border: `1px solid ${dt.border2}`, borderRadius: 13, padding: '20px 22px' }} data-testid="coach-class-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 11.5, fontWeight: 700, letterSpacing: '.03em', color: dt.gold2, background: dt.goldChip, padding: '5px 11px', borderRadius: 99 }}>
          ● {recurrenceWord(cls.recurrence)}
        </div>
        <div style={{ display: 'flex', gap: 14 }}>
          <button type="button" onClick={onEdit} data-testid="coach-class-edit" className={TAP} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: dt.gold, padding: 0 }}>
            Edit
          </button>
          <button type="button" onClick={onRemove} data-testid="coach-class-remove" className={TAP} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: dt.rust, padding: 0 }}>
            Remove
          </button>
        </div>
      </div>
      <h3 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 20, margin: '14px 0 10px', lineHeight: 1.2 }}>{cls.name}</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={cardLabel}>When</span>
          <span data-testid="coach-class-when" style={{ color: dt.body }}>{classWhen(cls)}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={cardLabel}>Link</span>
          {cls.zoomLink ? (
            <a href={cls.zoomLink} target="_blank" rel="noreferrer" style={{ wordBreak: 'break-all', color: dt.gold }}>
              {cls.zoomLink}
            </a>
          ) : (
            <span style={{ color: dt.rust }}>No meeting link yet</span>
          )}
        </div>
        <div data-testid="coach-class-recordings" style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span style={cardLabel}>Recordings</span>
          {cls.shareUrl ? (
            <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '4px 12px', alignItems: 'baseline' }}>
              <button
                type="button"
                data-testid="coach-class-recordings-copy"
                className={TAP}
                onClick={() => {
                  const url = cls.shareUrl ?? '';
                  navigator.clipboard
                    .writeText(url)
                    .then(() => toast.success('Recordings link copied. Students who missed a class can watch it there, no sign-in.'))
                    .catch(() => toast.error('Could not copy the link'));
                }}
                style={linkButton(dt.gold)}
              >
                Copy link
              </button>
              <a href={cls.shareUrl} target="_blank" rel="noreferrer" className={TAP} style={{ ...linkButton(dt.gold), textDecoration: 'none' }}>
                Open
              </a>
              <button
                type="button"
                data-testid="coach-class-recordings-new"
                className={TAP}
                disabled={sharing}
                onClick={() => {
                  if (window.confirm('Make a new recordings link? The current one stops working.')) onShare('new');
                }}
                style={linkButton(dt.textMuted)}
              >
                New link
              </button>
              <button
                type="button"
                data-testid="coach-class-recordings-off"
                className={TAP}
                disabled={sharing}
                onClick={() => {
                  if (window.confirm('Turn off the recordings page? Its link stops working.')) onShare('off');
                }}
                style={linkButton(dt.rust)}
              >
                Turn off
              </button>
            </span>
          ) : (
            <span style={{ display: 'inline-flex', gap: 12, alignItems: 'baseline', color: dt.textLight }}>
              Page off
              <button type="button" data-testid="coach-class-recordings-on" className={TAP} disabled={sharing} onClick={() => onShare('new')} style={linkButton(dt.gold)}>
                Turn on
              </button>
            </span>
          )}
        </div>
        <div
          data-testid="coach-class-notetaker-state"
          data-state={state.kind}
          style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 4, color: stateColor, fontWeight: state.kind === 'off' ? 500 : 600 }}
        >
          <StateIcon size={15} style={{ flexShrink: 0 }} /> {notetakerText(state)}
        </div>
        <ClassActivityLines activity={activity} timeZone={cls.timeZone} look="dashboard" />
      </div>
    </div>
  );
}

// ─── From your Zoom account ──────────────────────────────────────────────────

/** The leader's scheduled Zoom meetings: one a class already records says so,
 *  any other becomes a class in one step, the form filled from the meeting. */
function ZoomMeetings({ meetings, onRecord }: { meetings: NotetakerMeeting[]; onRecord: (m: NotetakerMeeting) => void }) {
  return (
    <div data-testid="coach-zoom-meetings" style={{ marginBottom: 32 }}>
      <h2 style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: '0 0 6px' }}>From your Zoom account</h2>
      <p style={{ fontSize: 14, color: dt.textMuted, margin: '0 0 14px' }}>
        Your scheduled Zoom meetings. Pick the ones the notetaker should record.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {meetings.map((m) => (
          <div
            key={m.meetingId}
            data-testid="coach-zoom-meeting"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '14px 18px', border: `1px solid ${dt.border2}`, borderRadius: 12, background: dt.innerBg }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{m.topic || 'Untitled meeting'}</div>
              <div style={{ fontSize: 13, color: dt.textMuted, marginTop: 2 }}>{classWhen(m)}</div>
            </div>
            {m.classId ? (
              <span data-testid="coach-zoom-meeting-recorded" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: dt.green }}>
                <CheckCircle2 size={15} /> Recorded by the notetaker
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onRecord(m)}
                data-testid="coach-zoom-meeting-record"
                className={TAP}
                style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, color: dt.gold2, background: dt.goldChip, border: `1px solid ${dt.goldChipBorder}`, padding: '8px 14px', borderRadius: 8 }}
              >
                Record this
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Add / edit form ─────────────────────────────────────────────────────────

/** What the form offers for the class's Zoom meeting (notetaker D31):
 *  'can-create' → a link, or "create the Zoom meeting for me"; 'reconnect' →
 *  a link, and how to allow the other. `syncOption`: editing a class whose
 *  meeting is in the leader's Zoom, "also change the meeting" (on). */
type ZoomChoice = 'can-create' | 'reconnect';

function ClassForm({
  initial,
  title,
  submitLabel,
  footnote,
  busy,
  onCancel,
  onSubmit,
  zoom,
  reconnectUrl,
  syncOption,
}: {
  initial?: ClassDraft;
  title: string;
  submitLabel: string;
  footnote?: string;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (input: CoachClassInput, extra: { createZoomMeeting?: boolean; syncZoom?: boolean }) => void;
  zoom?: ZoomChoice;
  reconnectUrl?: string;
  syncOption?: boolean;
}) {
  const [draft, setDraft] = useState<ClassDraft>(() => initial ?? classDraft());
  const set = <K extends keyof ClassDraft>(key: K, value: ClassDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const [makeMeeting, setMakeMeeting] = useState(false);
  const [syncZoom, setSyncZoom] = useState(true);

  // Creating the meeting: no link to type, but Zoom schedules it from the date, time and zone.
  const creating = zoom === 'can-create' && makeMeeting;
  const effective = creating ? { ...draft, zoomLink: '' } : draft;
  const { nameEmpty, linkInvalid, zoneMissing } = draftProblems(effective);
  const scheduleMissing = creating && (!draft.classDate || !draft.startTime || !draft.timeZone);
  const canSave = !nameEmpty && !linkInvalid && !zoneMissing && !scheduleMissing && !busy;
  const hint = draft.notetaker && !linkInvalid && !creating ? zoomLinkHintText(draft.zoomLink) : null;

  const submit = () => {
    if (!canSave) return;
    onSubmit(classInput(effective), {
      ...(creating ? { createZoomMeeting: true } : {}),
      ...(syncOption && syncZoom ? { syncZoom: true } : {}),
    });
  };

  return (
    <div style={{ background: dt.innerBg, border: `1px solid ${dt.border2}`, borderRadius: 13, padding: '22px 24px', marginBottom: 16 }} data-testid="coach-class-form">
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.1em', color: dt.gold, marginBottom: 16 }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="Class title">
          <input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. James — Saturday Morning Group" data-testid="coach-class-name" className={FIELD} style={inputStyle(false)} />
        </Field>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 14 }}>
          <Field label="First or next class date">
            <input type="date" value={draft.classDate} onChange={(e) => set('classDate', e.target.value)} data-testid="coach-class-date" className={FIELD} style={inputStyle(false)} />
          </Field>
          <Field label="Repeats">
            <select value={draft.recurrence} onChange={(e) => set('recurrence', e.target.value as CoachClassRecurrence)} data-testid="coach-class-recurrence" className={FIELD} style={inputStyle(false)}>
              {RECURRENCE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))', gap: 14 }}>
          <Field label="Start time">
            <input type="time" value={draft.startTime} onChange={(e) => set('startTime', e.target.value)} data-testid="coach-class-time" className={FIELD} style={inputStyle(false)} />
          </Field>
          <Field label="Time zone">
            <select value={draft.timeZone} onChange={(e) => set('timeZone', e.target.value)} data-testid="coach-class-zone" className={FIELD} style={inputStyle(zoneMissing)}>
              <TimeZoneOptions keep={initial?.timeZone} empty={draft.timeZone === ''} />
            </select>
          </Field>
        </div>
        {draft.classDate && (
          <div data-testid="coach-class-when-preview" style={{ fontSize: 13, color: dt.body }}>
            <span style={{ fontWeight: 700, color: dt.gold }}>When</span> {classWhen(draft)}
          </div>
        )}
        {zoom === 'can-create' && (
          <div role="radiogroup" aria-label="Zoom meeting" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" role="radio" aria-checked={!makeMeeting} onClick={() => setMakeMeeting(false)} data-testid="coach-class-zoom-use-link" className={TAP} style={choiceStyle(!makeMeeting)}>
              Use a meeting link I have
            </button>
            <button type="button" role="radio" aria-checked={makeMeeting} onClick={() => setMakeMeeting(true)} data-testid="coach-class-zoom-create" className={TAP} style={choiceStyle(makeMeeting)}>
              Create the Zoom meeting for me
            </button>
          </div>
        )}
        {creating ? (
          <p data-testid="coach-class-zoom-create-note" style={{ margin: 0, fontSize: 12.5, color: scheduleMissing ? dt.rust : dt.textMuted, lineHeight: 1.5 }}>
            {scheduleMissing
              ? 'Set the date, start time and time zone: the Zoom meeting is scheduled from them.'
              : 'VerseMate schedules this class in your Zoom account and saves its link here. Editing or removing the class can change or delete the meeting too.'}
          </p>
        ) : (
          <Field label="Meeting link">
            <input value={draft.zoomLink} onChange={(e) => set('zoomLink', e.target.value)} placeholder="https://zoom.us/j/…" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} data-testid="coach-class-zoom" className={FIELD} style={inputStyle(linkInvalid)} />
            {linkInvalid && <p style={{ margin: '6px 0 0', fontSize: 12, color: dt.rust }}>Enter a valid http(s) link.</p>}
            {hint && (
              <p data-testid="coach-class-link-hint" style={{ margin: '6px 0 0', fontSize: 12, color: dt.textMuted, lineHeight: 1.45 }}>
                {hint}
              </p>
            )}
          </Field>
        )}
        {zoom === 'reconnect' && reconnectUrl && (
          <p data-testid="coach-class-zoom-reconnect" style={{ margin: 0, fontSize: 12.5, color: dt.textMuted, lineHeight: 1.5 }}>
            Want VerseMate to create the Zoom meeting for you?{' '}
            <a href={reconnectUrl} style={{ color: dt.gold2, fontWeight: 700 }}>
              Reconnect Zoom
            </a>{' '}
            to allow it.
          </p>
        )}
        {syncOption && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 14, color: dt.textPrimary, cursor: 'pointer' }}>
            <input type="checkbox" checked={syncZoom} onChange={(e) => setSyncZoom(e.target.checked)} data-testid="coach-class-sync-zoom" />
            Also change the meeting in your Zoom account
          </label>
        )}
        <NotetakerSwitch on={draft.notetaker} onChange={(on) => set('notetaker', on)} />
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
        <button type="button" onClick={submit} disabled={!canSave} data-testid="coach-class-save" className={TAP} style={{ background: canSave ? dt.brightGold : dt.barTrack, color: canSave ? dt.textPrimary : dt.textLight, fontWeight: 700, fontSize: 13.5, padding: '10px 18px', borderRadius: 9, border: 'none', cursor: canSave ? 'pointer' : 'default' }}>
          {busy ? 'Saving…' : submitLabel}
        </button>
        <button type="button" onClick={onCancel} data-testid="coach-class-cancel" className={TAP} style={{ border: `1px solid ${dt.inputBorder}`, color: dt.textMuted, fontWeight: 600, fontSize: 13.5, padding: '10px 18px', borderRadius: 9, background: 'transparent', cursor: 'pointer' }}>
          Cancel
        </button>
      </div>
      {footnote && <div style={{ fontSize: 12, color: dt.textLighter, marginTop: 12 }}>{footnote}</div>}
    </div>
  );
}

function NotetakerSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      data-testid="coach-class-notetaker"
      className={TAP}
      style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: dt.sans, fontSize: 14, color: dt.textPrimary, textAlign: 'left' }}
    >
      <span aria-hidden style={{ position: 'relative', flex: 'none', width: 36, height: 20, borderRadius: 99, background: on ? dt.brightGold : dt.barTrack, transition: 'background .15s' }}>
        <span style={{ position: 'absolute', top: 2, left: on ? 18 : 2, width: 16, height: 16, borderRadius: '50%', background: dt.cardBg, boxShadow: '0 1px 2px rgba(0,0,0,.2)', transition: 'left .15s' }} />
      </span>
      Record this class with the VerseMate notetaker
    </button>
  );
}

// ─── Past session row ────────────────────────────────────────────────────────

function PastSessionRow({ report, onView }: { report: CoachReportSummary; onView: () => void }) {
  const { rubric } = useRubric();
  const phone = usePhone();
  const band = statusBand(
    report.status ?? '',
    (rubric?.statusBands ?? []).map((b) => b.label),
  );
  // A phone stacks the row into a small card: date and status, the session,
  // then its score beside the button.
  const area = (name: string): React.CSSProperties => (phone ? { gridArea: name } : {});
  return (
    <div
      data-testid="coach-past-session"
      data-layout={phone ? 'stacked' : 'row'}
      style={{
        display: 'grid',
        alignItems: 'center',
        ...(phone
          ? { gridTemplateColumns: 'minmax(0, 1fr) auto', gridTemplateAreas: '"date band" "title title" "score view"', gap: '8px 12px', padding: '14px 14px' }
          : { gridTemplateColumns: '76px 1fr 108px 118px 128px', gap: 16, padding: '15px 18px' }),
        border: `1px solid ${dt.border2}`,
        borderRadius: 12,
        background: dt.innerBg,
      }}
    >
      <div style={{ fontSize: 13, color: dt.textLight, fontWeight: 600, ...area('date') }}>{shortDate(report.date)}</div>
      <div style={{ minWidth: 0, ...area('title') }}>
        <span style={{ fontWeight: 600, fontSize: 15 }}>{report.session}</span>
        {report.topic && <span style={{ fontSize: 13, color: dt.textLighter }}> · {report.topic}</span>}
        <div>
          <PipelineCopyTag reportId={report.id} held={report.held} />
        </div>
      </div>
      <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '.04em', padding: '5px 9px', borderRadius: 6, textAlign: 'center', color: band.c, background: band.bg, ...area('band') }}>
        {band.label}
      </div>
      <div style={{ textAlign: phone ? 'left' : 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', ...area('score') }}>
        {report.score === undefined ? '–' : `${Math.round(report.score)}/100 · ${letterGrade(report.score)}`}
      </div>
      <button type="button" onClick={onView} data-testid="coach-view-report" className={TAP} style={{ justifySelf: 'end', ...area('view'), cursor: 'pointer', fontSize: 13, fontWeight: 700, color: dt.gold2, background: dt.goldChip, border: `1px solid ${dt.goldChipBorder}`, padding: '8px 14px', borderRadius: 8 }}>
        View report →
      </button>
    </div>
  );
}

// ─── Small building blocks ───────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block' }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: dt.textMuted, display: 'block', marginBottom: 6 }}>{label}</span>
      {children}
    </label>
  );
}

function linkButton(color: string): React.CSSProperties {
  return { background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color, fontFamily: dt.sans };
}

function choiceStyle(on: boolean): React.CSSProperties {
  return {
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 600,
    padding: '8px 14px',
    borderRadius: 99,
    border: `1px solid ${on ? dt.goldChipBorder : dt.inputBorder}`,
    background: on ? dt.goldChip : 'transparent',
    color: on ? dt.gold2 : dt.textMuted,
  };
}

function inputStyle(invalid: boolean): React.CSSProperties {
  return {
    width: '100%',
    fontSize: 14,
    padding: '10px 12px',
    border: `1px solid ${invalid ? dt.rust : dt.inputBorder}`,
    borderRadius: 9,
    background: dt.inputBg,
    color: dt.textPrimary,
    fontFamily: dt.sans,
    outline: 'none',
    boxSizing: 'border-box',
  };
}

function recurrenceWord(r: string): string {
  return r === 'none' ? 'One-time' : (RECURRENCE_OPTIONS.find((o) => o.value === r)?.label ?? r);
}

const cardLabel: React.CSSProperties = { fontWeight: 700, color: dt.gold, flex: 'none', width: 78 };

function byDateDesc(a: { date: string }, b: { date: string }): number {
  return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
}

function shortDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
