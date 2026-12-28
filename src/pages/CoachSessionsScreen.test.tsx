/**
 * Sessions (/coach/sessions) as the notetaker's schedule: the class form's
 * time, zone and notetaker switch, editing a class, the "Connect your Zoom
 * account" card (connect, the return from Zoom, disconnect), the leader's Zoom
 * meetings, what the bot did for each class, Class settings (church and Bible
 * coach, moved here from the old Coach Settings page), and an admin scheduling
 * for a leader on the drill-in.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import CoachSessionsScreen from './CoachSessionsScreen';
import * as coachService from '@/services/coachService';
import type { AdminCoachClass, CoachClass, CoachMe, NotetakerActivity, NotetakerMeeting } from '@/services/coachService';

vi.mock('@/services/coachService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/coachService')>();
  return {
    ...actual,
    fetchCoachMe: vi.fn(),
    fetchCoachReportSummaries: vi.fn(),
    fetchCoachClasses: vi.fn(),
    fetchAllCoachClasses: vi.fn(),
    fetchAdminCoaches: vi.fn(),
    fetchNotetakerStatus: vi.fn(),
    fetchNotetakerMeetings: vi.fn(),
    fetchNotetakerActivity: vi.fn(),
    disconnectNotetaker: vi.fn(),
    createCoachClass: vi.fn(),
    updateCoachClass: vi.fn(),
    deleteCoachClass: vi.fn(),
    createAdminCoachClass: vi.fn(),
    updateAdminCoachClass: vi.fn(),
    deleteAdminCoachClass: vi.fn(),
    setClassShareLink: vi.fn(),
    setAdminClassShareLink: vi.fn(),
    saveCoachAffiliatedChurch: vi.fn(),
    saveCoachBibleCoach: vi.fn(),
  };
});

vi.mock('@/contexts/AppContext', () => ({
  useApp: () => ({
    state: { isSignedIn: true, userFirstName: 'Avery', userLastName: 'Hollis', userEmail: 'avery@example.com', userAvatarUrl: '' },
  }),
}));

const me: CoachMe = {
  isCoach: true,
  isAdmin: false,
  profile: { id: 'avery', name: 'Avery Hollis', email: 'avery@example.com', group: 'Saturday Morning', coachName: '' },
  zoomLink: '',
  affiliatedChurch: '',
  bibleCoach: '',
  model: 'v3',
  clusters: [],
  statusBands: [],
};

const CONNECT_URL = 'https://notetaker.example/zoom/install?from=versemate';
const PORTAL_CONNECT_URL = 'https://notetaker.example/zoom/install?from=portal';
const unknownStatus = {
  known: false,
  connected: false,
  zoomEmail: null,
  connectUrl: CONNECT_URL,
  portalConnectUrl: PORTAL_CONNECT_URL,
  canManageMeetings: false,
};
const connectedStatus = { ...unknownStatus, known: true, connected: true, zoomEmail: 'avery@zoom.example' };
// Connected after the meeting scopes were added (notetaker D31).
const managingStatus = { ...connectedStatus, canManageMeetings: true };
const quietActivity: NotetakerActivity = { available: false, classes: {} };

const thursday: CoachClass = {
  id: 'c1',
  name: 'Thursday — James',
  classDate: '2026-10-22',
  recurrence: 'weekly',
  zoomLink: 'https://zoom.us/j/1?pwd=x',
  startTime: '19:00',
  timeZone: 'America/Chicago',
  notetaker: true,
  shareUrl: 'https://app.versemate.org/class/0123456789abcdef0123456789abcdef',
};
// Created before start times existed: no time, no zone; its recordings page is off.
const older: CoachClass = { ...thursday, id: 'c2', name: 'Saturday — Acts', classDate: '2026-10-24', startTime: null, timeZone: null, shareUrl: null };

const ofAvery = (c: CoachClass): AdminCoachClass => ({ ...c, leader: { id: 'avery', name: 'Avery Hollis', email: 'avery@example.com' } });

function Location() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/coach/sessions" element={<CoachSessionsScreen />} />
          <Route path="/coach/leader/:coachId/sessions" element={<CoachSessionsScreen />} />
        </Routes>
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Lets a settled status query render before asserting it rendered nothing. */
async function statusSettled() {
  await waitFor(() => expect(coachService.fetchNotetakerStatus).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  // Anything not mocked above (the learning offer) gets a 404, never the network.
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
  vi.mocked(coachService.fetchCoachMe).mockResolvedValue(me);
  vi.mocked(coachService.fetchCoachReportSummaries).mockResolvedValue({ items: [], total: 0, streakWeeks: 0, quarterSessions: 0 });
  vi.mocked(coachService.fetchCoachClasses).mockResolvedValue([thursday, older]);
  vi.mocked(coachService.fetchAllCoachClasses).mockResolvedValue([ofAvery(thursday), ofAvery(older)]);
  vi.mocked(coachService.fetchAdminCoaches).mockResolvedValue([
    { id: 'avery', name: 'Avery Hollis', group: 'Saturday Morning', coachName: '', sessionCount: 2, latest: null },
  ]);
  vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(unknownStatus);
  vi.mocked(coachService.fetchNotetakerMeetings).mockResolvedValue({ available: true, meetings: [] });
  vi.mocked(coachService.fetchNotetakerActivity).mockResolvedValue(quietActivity);
  vi.mocked(coachService.disconnectNotetaker).mockResolvedValue({ available: true, disconnected: true });
  vi.mocked(coachService.createCoachClass).mockResolvedValue(thursday);
  vi.mocked(coachService.updateCoachClass).mockResolvedValue(thursday);
  vi.mocked(coachService.createAdminCoachClass).mockResolvedValue(ofAvery(thursday));
  vi.mocked(coachService.updateAdminCoachClass).mockResolvedValue(thursday);
  vi.mocked(coachService.deleteAdminCoachClass).mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('Sessions, leader view', () => {
  it('says when each class meets and what the notetaker still needs', async () => {
    renderAt('/coach/sessions');

    await screen.findByText('Saturday — Acts');
    const when = screen.getAllByTestId('coach-class-when').map((el) => el.textContent);
    expect(when).toEqual(['Thursdays at 7:00 PM (America/Chicago)', 'Saturdays']);
    const states = screen.getAllByTestId('coach-class-notetaker-state').map((el) => el.textContent?.trim());
    expect(states).toEqual(['Notetaker records this class', 'Add the start time and time zone so the notetaker can join']);
  });

  it('adds a class with its start time, zone and notetaker choice', async () => {
    renderAt('/coach/sessions');

    fireEvent.click(await screen.findByTestId('coach-sessions-add'));
    const form = screen.getByTestId('coach-class-form');
    expect(within(form).getByTestId('coach-class-notetaker')).toHaveAttribute('aria-checked', 'true');
    expect((within(form).getByTestId('coach-class-zone') as HTMLSelectElement).value).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );

    fireEvent.change(within(form).getByTestId('coach-class-name'), { target: { value: 'Tuesday — Acts' } });
    fireEvent.change(within(form).getByTestId('coach-class-date'), { target: { value: '2026-10-20' } });
    fireEvent.change(within(form).getByTestId('coach-class-recurrence'), { target: { value: 'biweekly' } });
    fireEvent.change(within(form).getByTestId('coach-class-time'), { target: { value: '18:30' } });
    fireEvent.change(within(form).getByTestId('coach-class-zone'), { target: { value: 'America/New_York' } });
    expect(within(form).getByTestId('coach-class-when-preview')).toHaveTextContent('When Every other Tuesday at 6:30 PM (America/New_York)');

    fireEvent.change(within(form).getByTestId('coach-class-zoom'), { target: { value: 'https://us02web.zoom.us/j/9' } });
    expect(within(form).getByTestId('coach-class-link-hint')).toHaveTextContent('paste the invite link that includes it (…?pwd=…)');
    fireEvent.change(within(form).getByTestId('coach-class-zoom'), { target: { value: 'https://meet.google.com/abc' } });
    expect(within(form).getByTestId('coach-class-link-hint')).toHaveTextContent('The notetaker joins Zoom meetings only for now.');
    fireEvent.change(within(form).getByTestId('coach-class-zoom'), { target: { value: 'https://us02web.zoom.us/j/9?pwd=q' } });
    expect(within(form).queryByTestId('coach-class-link-hint')).toBeNull();

    fireEvent.click(within(form).getByTestId('coach-class-notetaker'));
    expect(within(form).getByTestId('coach-class-notetaker')).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(within(form).getByTestId('coach-class-save'));

    await waitFor(() =>
      expect(coachService.createCoachClass).toHaveBeenCalledWith({
        name: 'Tuesday — Acts',
        classDate: '2026-10-20',
        recurrence: 'biweekly',
        zoomLink: 'https://us02web.zoom.us/j/9?pwd=q',
        startTime: '18:30',
        timeZone: 'America/New_York',
        notetaker: false,
      }),
    );
    expect(coachService.createAdminCoachClass).not.toHaveBeenCalled();
  });

  it('edits a class made before start times, so it gets a time and zone', async () => {
    renderAt('/coach/sessions');

    await screen.findByText('Saturday — Acts');
    fireEvent.click(screen.getAllByTestId('coach-class-edit')[1]);
    const form = screen.getByTestId('coach-class-form');
    expect((within(form).getByTestId('coach-class-name') as HTMLInputElement).value).toBe('Saturday — Acts');
    expect((within(form).getByTestId('coach-class-time') as HTMLInputElement).value).toBe('');

    fireEvent.change(within(form).getByTestId('coach-class-time'), { target: { value: '09:00' } });
    fireEvent.change(within(form).getByTestId('coach-class-zone'), { target: { value: 'America/Denver' } });
    fireEvent.click(within(form).getByTestId('coach-class-save'));

    await waitFor(() =>
      expect(coachService.updateCoachClass).toHaveBeenCalledWith('c2', {
        name: 'Saturday — Acts',
        classDate: '2026-10-24',
        recurrence: 'weekly',
        zoomLink: 'https://zoom.us/j/1?pwd=x',
        startTime: '09:00',
        timeZone: 'America/Denver',
        notetaker: true,
      }),
    );
    expect(coachService.updateAdminCoachClass).not.toHaveBeenCalled();
  });

  it('suggests connecting Zoom above the classes', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue({ ...unknownStatus, known: true });
    renderAt('/coach/sessions');

    const card = await screen.findByTestId('coach-notetaker-connect');
    expect(card).toHaveTextContent('Connect your Zoom account (recommended)');
    expect(card).toHaveTextContent('the host has to admit it and allow recording');
    // Zoom brings the leader back here, so the connection starts in this tab.
    const connect = within(card).getByTestId('coach-notetaker-connect-button');
    expect(connect).toHaveAttribute('href', PORTAL_CONNECT_URL);
    expect(connect).not.toHaveAttribute('target');
    expect(within(card).getByTestId('coach-notetaker-how')).toHaveAttribute('href', 'https://versemate.org/coach/notetaker');
    // Above the "Recurring classes" heading.
    const heading = screen.getByText('Recurring classes');
    expect(card.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names the connected Zoom account', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(connectedStatus);
    renderAt('/coach/sessions');

    expect(await screen.findByTestId('coach-notetaker-connected')).toHaveTextContent('Zoom connected as avery@zoom.example');
    expect(screen.queryByTestId('coach-notetaker-connect')).toBeNull();
  });

  it('welcomes a leader back from Zoom once, reads the new connection and drops the marker from the address', async () => {
    const success = vi.spyOn(toast, 'success');
    const order: string[] = [];
    success.mockImplementation((message) => {
      order.push(`toast: ${String(message)}`);
      return 1;
    });
    vi.mocked(coachService.fetchNotetakerStatus).mockImplementation(async () => {
      order.push('status read');
      return connectedStatus;
    });
    renderAt('/coach/sessions?zoom=connected');

    expect(await screen.findByTestId('coach-notetaker-connected')).toHaveTextContent('Zoom connected as avery@zoom.example');
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/coach\/sessions$/));
    await waitFor(() => expect(coachService.fetchNotetakerMeetings).toHaveBeenCalled());
    // Said once, and the connection shown was read after the return, not before it.
    expect(order.filter((o) => o.startsWith('toast'))).toEqual(['toast: Zoom connected. The notetaker now joins your classes as your guest.']);
    expect(order.indexOf('status read')).toBeGreaterThan(order.indexOf('toast: Zoom connected. The notetaker now joins your classes as your guest.'));
  });

  it('says nothing on an ordinary visit', async () => {
    const success = vi.spyOn(toast, 'success');
    renderAt('/coach/sessions');
    await screen.findByText('Saturday — Acts');
    await statusSettled();
    expect(success).not.toHaveBeenCalled();
  });

  it('disconnects Zoom only after the leader confirms, saying what changes', async () => {
    const success = vi.spyOn(toast, 'success');
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(connectedStatus);
    renderAt('/coach/sessions');

    fireEvent.click(await screen.findByTestId('coach-notetaker-disconnect'));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Disconnect your Zoom account?');
    expect(dialog).toHaveTextContent('the host will have to let it in and allow recording each time');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep it connected' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(coachService.disconnectNotetaker).not.toHaveBeenCalled();

    const before = vi.mocked(coachService.fetchNotetakerStatus).mock.calls.length;
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue({ ...connectedStatus, connected: false, zoomEmail: null });
    fireEvent.click(screen.getByTestId('coach-notetaker-disconnect'));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Disconnect Zoom' }));

    await waitFor(() => expect(coachService.disconnectNotetaker).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(success).toHaveBeenCalledWith('Zoom disconnected'));
    await waitFor(() => expect(vi.mocked(coachService.fetchNotetakerStatus).mock.calls.length).toBeGreaterThan(before));
    expect(await screen.findByTestId('coach-notetaker-connect')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says so when the notetaker could not be reached to disconnect', async () => {
    const error = vi.spyOn(toast, 'error');
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(connectedStatus);
    vi.mocked(coachService.disconnectNotetaker).mockResolvedValue({ available: false, disconnected: false });
    renderAt('/coach/sessions');

    fireEvent.click(await screen.findByTestId('coach-notetaker-disconnect'));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Disconnect Zoom' }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('The notetaker isn’t reachable right now, so Zoom is still connected. Try again later.'),
    );
  });

  it("lists the leader's Zoom meetings and makes one a class, the form filled from the meeting", async () => {
    const meeting = (over: Partial<NotetakerMeeting>): NotetakerMeeting => ({
      meetingId: '555',
      topic: 'Tuesday Acts',
      joinUrl: 'https://us02web.zoom.us/j/555?pwd=p',
      hostEmail: 'avery@zoom.example',
      classDate: '2026-12-01',
      startTime: '18:30',
      timeZone: 'America/New_York',
      recurrence: 'biweekly',
      invited: false,
      classId: null,
      ...over,
    });
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(connectedStatus);
    vi.mocked(coachService.fetchNotetakerMeetings).mockResolvedValue({
      available: true,
      meetings: [meeting({}), meeting({ meetingId: '1', topic: 'Thursday — James', classId: 'c1', recurrence: 'weekly' })],
    });
    renderAt('/coach/sessions');

    const rows = await screen.findAllByTestId('coach-zoom-meeting');
    expect(rows[0]).toHaveTextContent('Tuesday Acts');
    expect(rows[0]).toHaveTextContent('Every other Tuesday at 6:30 PM (America/New_York)');
    expect(within(rows[1]).getByTestId('coach-zoom-meeting-recorded')).toHaveTextContent('Recorded by the notetaker');
    expect(within(rows[1]).queryByTestId('coach-zoom-meeting-record')).toBeNull();

    fireEvent.click(within(rows[0]).getByTestId('coach-zoom-meeting-record'));
    const form = screen.getByTestId('coach-class-form');
    expect(form).toHaveTextContent('NEW CLASS FROM ZOOM');
    expect((within(form).getByTestId('coach-class-name') as HTMLInputElement).value).toBe('Tuesday Acts');
    expect((within(form).getByTestId('coach-class-recurrence') as HTMLSelectElement).value).toBe('biweekly');
    fireEvent.click(within(form).getByTestId('coach-class-save'));

    await waitFor(() =>
      expect(coachService.createCoachClass).toHaveBeenCalledWith({
        name: 'Tuesday Acts',
        classDate: '2026-12-01',
        recurrence: 'biweekly',
        zoomLink: 'https://us02web.zoom.us/j/555?pwd=p',
        startTime: '18:30',
        timeZone: 'America/New_York',
        notetaker: true,
      }),
    );
  });

  it('shows no Zoom meetings until Zoom is connected, nor when the notetaker does not answer', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue({ ...unknownStatus, known: true });
    const first = renderAt('/coach/sessions');
    await screen.findByTestId('coach-notetaker-connect');
    expect(coachService.fetchNotetakerMeetings).not.toHaveBeenCalled();
    expect(screen.queryByTestId('coach-zoom-meetings')).toBeNull();
    first.unmount();

    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(connectedStatus);
    vi.mocked(coachService.fetchNotetakerMeetings).mockResolvedValue({ available: false, meetings: [] });
    renderAt('/coach/sessions');
    await screen.findByTestId('coach-notetaker-connected');
    await waitFor(() => expect(coachService.fetchNotetakerMeetings).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('coach-zoom-meetings')).toBeNull();
    expect(screen.queryByText(/not reachable|went wrong/i)).toBeNull();
  });

  it('says when each class records next and how its last runs went', async () => {
    vi.mocked(coachService.fetchNotetakerActivity).mockResolvedValue({
      available: true,
      classes: {
        c1: {
          next: '2026-12-04T01:00+00:00',
          recent: [
            { start: '2026-11-27T01:00:00+00:00', status: 'failed', reason: 'not_admitted', updatedAt: null },
            { start: '2026-11-20T01:00:00+00:00', status: 'recorded', reason: null, updatedAt: null },
          ],
        },
      },
    });
    renderAt('/coach/sessions');

    const card = (await screen.findAllByTestId('coach-class-card'))[0];
    await waitFor(() => expect(within(card).getByTestId('coach-class-next')).toHaveTextContent('Next recording: Thu, Dec 3 at 7:00 PM'));
    expect(within(card).getByTestId('coach-class-last-run')).toHaveTextContent('Missed on Thu, Nov 26: nobody let the bot in from the waiting room');
    expect(within(card).getByTestId('coach-class-earlier-runs')).toHaveTextContent('Recorded on Thu, Nov 19');
    expect(vi.mocked(coachService.fetchNotetakerActivity).mock.calls[0]).toEqual([false]);
    // The class with no word from the notetaker says nothing.
    expect(within(screen.getAllByTestId('coach-class-card')[1]).queryByTestId('coach-class-activity')).toBeNull();
  });

  it('keeps quiet about activity while the notetaker does not answer', async () => {
    renderAt('/coach/sessions');
    await screen.findByText('Saturday — Acts');
    await waitFor(() => expect(coachService.fetchNotetakerActivity).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('coach-class-activity')).toBeNull();
    expect(screen.queryByTestId('coach-error')).toBeNull();
  });

  it('shows no Zoom card when the notetaker did not answer or the request failed', async () => {
    const first = renderAt('/coach/sessions');
    await screen.findByText('Saturday — Acts');
    await statusSettled();
    expect(screen.queryByTestId('coach-notetaker-connect')).toBeNull();
    expect(screen.queryByTestId('coach-notetaker-connected')).toBeNull();
    first.unmount();

    vi.mocked(coachService.fetchNotetakerStatus).mockClear().mockRejectedValue(new Error('coach api failed: 502'));
    renderAt('/coach/sessions');
    await screen.findByText('Saturday — Acts');
    await statusSettled();
    expect(screen.queryByTestId('coach-notetaker-connect')).toBeNull();
    expect(screen.queryByTestId('coach-notetaker-connected')).toBeNull();
    expect(screen.queryByTestId('coach-error')).toBeNull();
  });
});

describe('Sessions, the class meeting managed in the leader\'s Zoom (notetaker D31)', () => {
  const ownMeeting: NotetakerMeeting = {
    meetingId: '1',
    topic: 'Thursday — James',
    joinUrl: 'https://zoom.us/j/1?pwd=x',
    hostEmail: 'avery@zoom.example',
    classDate: '2026-10-22',
    startTime: '19:00',
    timeZone: 'America/Chicago',
    recurrence: 'weekly',
    invited: false,
    classId: 'c1',
  };

  beforeEach(() => {
    vi.spyOn(toast, 'success');
    vi.spyOn(toast, 'error');
  });

  it('creates the Zoom meeting for a new class: no link to type, but a date, time and zone', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(managingStatus);
    renderAt('/coach/sessions');

    fireEvent.click(await screen.findByTestId('coach-sessions-add'));
    const form = screen.getByTestId('coach-class-form');
    const create = await within(form).findByTestId('coach-class-zoom-create');
    expect(within(form).getByTestId('coach-class-zoom-use-link')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(create);
    expect(create).toHaveAttribute('aria-checked', 'true');
    expect(within(form).queryByTestId('coach-class-zoom')).toBeNull();

    fireEvent.change(within(form).getByTestId('coach-class-name'), { target: { value: 'Tuesday — Acts' } });
    expect(within(form).getByTestId('coach-class-zoom-create-note')).toHaveTextContent('Set the date, start time and time zone');
    expect(within(form).getByTestId('coach-class-save')).toBeDisabled();
    fireEvent.change(within(form).getByTestId('coach-class-date'), { target: { value: '2027-01-05' } });
    fireEvent.change(within(form).getByTestId('coach-class-time'), { target: { value: '18:30' } });
    fireEvent.change(within(form).getByTestId('coach-class-zone'), { target: { value: 'America/New_York' } });
    expect(within(form).getByTestId('coach-class-zoom-create-note')).toHaveTextContent('schedules this class in your Zoom account');
    fireEvent.click(within(form).getByTestId('coach-class-save'));

    await waitFor(() =>
      expect(coachService.createCoachClass).toHaveBeenCalledWith({
        name: 'Tuesday — Acts',
        classDate: '2027-01-05',
        recurrence: 'weekly',
        zoomLink: '',
        startTime: '18:30',
        timeZone: 'America/New_York',
        notetaker: true,
        createZoomMeeting: true,
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Class added, and its Zoom meeting created'));
  });

  it('offers no meeting creation without a connection that allows it, and says how to allow it', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(connectedStatus);
    renderAt('/coach/sessions');

    const notice = await screen.findByTestId('coach-notetaker-reconnect');
    expect(notice).toHaveTextContent('Reconnect Zoom to let VerseMate create, reschedule and delete your class meetings');
    expect(within(notice).getByTestId('coach-notetaker-reconnect-button')).toHaveAttribute('href', PORTAL_CONNECT_URL);
    fireEvent.click(screen.getByTestId('coach-sessions-add'));
    const form = screen.getByTestId('coach-class-form');
    expect(within(form).queryByTestId('coach-class-zoom-create')).toBeNull();
    expect(within(form).getByTestId('coach-class-zoom-reconnect')).toHaveTextContent('Reconnect Zoom to allow it');
  });

  it('says nothing about reconnecting to a leader whose connection already allows it', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(managingStatus);
    renderAt('/coach/sessions');
    await screen.findByTestId('coach-notetaker-connected');
    expect(screen.queryByTestId('coach-notetaker-reconnect')).toBeNull();
  });

  it('reschedules the meeting with the class unless the leader unticks it', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(managingStatus);
    vi.mocked(coachService.fetchNotetakerMeetings).mockResolvedValue({ available: true, meetings: [ownMeeting] });
    renderAt('/coach/sessions');

    await screen.findByTestId('coach-zoom-meetings');
    fireEvent.click(screen.getAllByTestId('coach-class-edit')[0]);
    let form = screen.getByTestId('coach-class-form');
    const sync = within(form).getByTestId('coach-class-sync-zoom') as HTMLInputElement;
    expect(sync.checked).toBe(true);
    fireEvent.change(within(form).getByTestId('coach-class-time'), { target: { value: '20:00' } });
    fireEvent.click(within(form).getByTestId('coach-class-save'));
    await waitFor(() =>
      expect(coachService.updateCoachClass).toHaveBeenCalledWith('c1', expect.objectContaining({ startTime: '20:00', syncZoom: true })),
    );

    fireEvent.click(screen.getAllByTestId('coach-class-edit')[0]);
    form = screen.getByTestId('coach-class-form');
    fireEvent.click(within(form).getByTestId('coach-class-sync-zoom'));
    fireEvent.click(within(form).getByTestId('coach-class-save'));
    await waitFor(() => expect(coachService.updateCoachClass).toHaveBeenCalledTimes(2));
    expect(vi.mocked(coachService.updateCoachClass).mock.calls[1][1]).not.toHaveProperty('syncZoom');
  });

  it("offers no Zoom change for a class whose meeting isn't in the leader's Zoom", async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(managingStatus);
    vi.mocked(coachService.fetchNotetakerMeetings).mockResolvedValue({ available: true, meetings: [ownMeeting] });
    renderAt('/coach/sessions');

    await screen.findByTestId('coach-zoom-meetings');
    fireEvent.click(screen.getAllByTestId('coach-class-edit')[1]);
    expect(within(screen.getByTestId('coach-class-form')).queryByTestId('coach-class-sync-zoom')).toBeNull();
  });

  it('removes the class, and its Zoom meeting only when the leader ticks that', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(managingStatus);
    vi.mocked(coachService.fetchNotetakerMeetings).mockResolvedValue({ available: true, meetings: [ownMeeting] });
    vi.mocked(coachService.deleteCoachClass).mockResolvedValue(undefined);
    const confirm = vi.spyOn(window, 'confirm');
    renderAt('/coach/sessions');

    await screen.findByTestId('coach-zoom-meetings');
    fireEvent.click(screen.getAllByTestId('coach-class-remove')[0]);
    const tick = (await screen.findByTestId('coach-class-remove-zoom')) as HTMLInputElement;
    expect(tick.checked).toBe(false);
    fireEvent.click(tick);
    fireEvent.click(screen.getByRole('button', { name: 'Remove class and meeting' }));
    await waitFor(() => expect(coachService.deleteCoachClass).toHaveBeenCalledWith('c1', { deleteZoomMeeting: true }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Class and its Zoom meeting removed'));
    expect(confirm).not.toHaveBeenCalled();
  });

  it("says why when Zoom couldn't make the change, and keeps the form", async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue(managingStatus);
    vi.mocked(coachService.createCoachClass).mockRejectedValue(
      new coachService.CoachApiError('classes', 409, 'Reconnect your Zoom account to let VerseMate create and change its meetings.', {
        code: 'reconnect_required',
      }),
    );
    renderAt('/coach/sessions');

    fireEvent.click(await screen.findByTestId('coach-sessions-add'));
    const form = screen.getByTestId('coach-class-form');
    fireEvent.click(await within(form).findByTestId('coach-class-zoom-create'));
    fireEvent.change(within(form).getByTestId('coach-class-name'), { target: { value: 'Tuesday — Acts' } });
    fireEvent.change(within(form).getByTestId('coach-class-date'), { target: { value: '2027-01-05' } });
    fireEvent.change(within(form).getByTestId('coach-class-time'), { target: { value: '18:30' } });
    fireEvent.click(within(form).getByTestId('coach-class-save'));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not add the class: Reconnect your Zoom account to let VerseMate create and change its meetings.',
      ),
    );
    expect(screen.getByTestId('coach-class-form')).toBeInTheDocument();
  });
});

describe('Sessions, a class\'s recordings page (ThorSPB/notetaker D33)', () => {
  beforeEach(() => {
    vi.spyOn(toast, 'success');
    vi.spyOn(toast, 'error');
    vi.mocked(coachService.setClassShareLink).mockResolvedValue(thursday);
    vi.mocked(coachService.setAdminClassShareLink).mockResolvedValue(thursday);
  });

  it('copies, replaces or turns off the link to a class\'s recordings', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderAt('/coach/sessions');

    await screen.findByText('Saturday — Acts');
    const [first, second] = screen.getAllByTestId('coach-class-recordings');
    fireEvent.click(within(first).getByTestId('coach-class-recordings-copy'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(thursday.shareUrl));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('Recordings link copied')));

    fireEvent.click(within(first).getByTestId('coach-class-recordings-new'));
    expect(confirm).toHaveBeenLastCalledWith('Make a new recordings link? The current one stops working.');
    await waitFor(() => expect(coachService.setClassShareLink).toHaveBeenCalledWith('c1', 'new'));

    fireEvent.click(within(first).getByTestId('coach-class-recordings-off'));
    await waitFor(() => expect(coachService.setClassShareLink).toHaveBeenCalledWith('c1', 'off'));

    expect(within(second).getByText('Page off')).toBeInTheDocument();
    fireEvent.click(within(second).getByTestId('coach-class-recordings-on'));
    await waitFor(() => expect(coachService.setClassShareLink).toHaveBeenCalledWith('c2', 'new'));
    expect(coachService.setAdminClassShareLink).not.toHaveBeenCalled();
  });

  it('keeps the link when the leader cancels', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderAt('/coach/sessions');
    await screen.findByText('Saturday — Acts');
    fireEvent.click(within(screen.getAllByTestId('coach-class-recordings')[0]).getByTestId('coach-class-recordings-off'));
    expect(coachService.setClassShareLink).not.toHaveBeenCalled();
  });

  it('an admin changes a leader\'s class link through the admin route', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.mocked(coachService.fetchCoachMe).mockResolvedValue({ ...me, isAdmin: true });
    renderAt('/coach/leader/avery/sessions');
    await screen.findByText('Saturday — Acts');
    fireEvent.click(within(screen.getAllByTestId('coach-class-recordings')[0]).getByTestId('coach-class-recordings-new'));
    await waitFor(() => expect(coachService.setAdminClassShareLink).toHaveBeenCalledWith('c1', 'new'));
    expect(coachService.setClassShareLink).not.toHaveBeenCalled();
  });
});

describe('Sessions, admin drill-in', () => {
  it("schedules a class for the leader through the admin route, and reads the list again", async () => {
    renderAt('/coach/leader/avery/sessions');

    await screen.findByText('Saturday — Acts');
    expect(coachService.fetchAllCoachClasses).toHaveBeenCalledTimes(1);
    const add = screen.getByTestId('coach-sessions-add');
    expect(add).toHaveTextContent('+ Schedule a class');
    fireEvent.click(add);

    const form = screen.getByTestId('coach-class-form');
    fireEvent.change(within(form).getByTestId('coach-class-name'), { target: { value: 'Monday — Ruth' } });
    fireEvent.change(within(form).getByTestId('coach-class-date'), { target: { value: '2026-10-26' } });
    fireEvent.change(within(form).getByTestId('coach-class-time'), { target: { value: '20:00' } });
    fireEvent.change(within(form).getByTestId('coach-class-zone'), { target: { value: 'America/Chicago' } });
    fireEvent.click(within(form).getByTestId('coach-class-save'));

    await waitFor(() =>
      expect(coachService.createAdminCoachClass).toHaveBeenCalledWith('avery', {
        name: 'Monday — Ruth',
        classDate: '2026-10-26',
        recurrence: 'weekly',
        zoomLink: '',
        startTime: '20:00',
        timeZone: 'America/Chicago',
        notetaker: true,
      }),
    );
    expect(coachService.createCoachClass).not.toHaveBeenCalled();
    await waitFor(() => expect(coachService.fetchAllCoachClasses).toHaveBeenCalledTimes(2));
  });

  it("edits and removes the leader's class through the admin routes, removing only after a confirm", async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderAt('/coach/leader/avery/sessions');

    await screen.findByText('Saturday — Acts');
    fireEvent.click(screen.getAllByTestId('coach-class-edit')[0]);
    const form = screen.getByTestId('coach-class-form');
    fireEvent.click(within(form).getByTestId('coach-class-notetaker'));
    fireEvent.click(within(form).getByTestId('coach-class-save'));
    await waitFor(() =>
      expect(coachService.updateAdminCoachClass).toHaveBeenCalledWith('c1', expect.objectContaining({ notetaker: false, startTime: '19:00' })),
    );
    expect(coachService.updateCoachClass).not.toHaveBeenCalled();

    await waitFor(() => expect(screen.queryByTestId('coach-class-form')).toBeNull());
    fireEvent.click(screen.getAllByTestId('coach-class-remove')[1]);
    expect(coachService.deleteAdminCoachClass).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByTestId('coach-class-remove')[1]);
    await waitFor(() => expect(coachService.deleteAdminCoachClass).toHaveBeenCalledWith('c2'));
    expect(coachService.deleteCoachClass).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("shows what the bot did for the leader's classes, from the admin route", async () => {
    vi.mocked(coachService.fetchNotetakerActivity).mockResolvedValue({
      available: true,
      classes: { c1: { next: null, recent: [{ start: '2026-12-04T01:00:00+00:00', status: 'waiting_room', reason: null, updatedAt: null }] } },
    });
    renderAt('/coach/leader/avery/sessions');

    expect(await screen.findByTestId('coach-class-last-run')).toHaveTextContent('Waiting in the waiting room: let VerseMate Coach in');
    expect(vi.mocked(coachService.fetchNotetakerActivity).mock.calls[0]).toEqual([true]);
  });

  it('asks nothing about Zoom: the connect card is the leader’s own', async () => {
    vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue({ ...unknownStatus, known: true });
    renderAt('/coach/leader/avery/sessions');

    await screen.findByText('Saturday — Acts');
    expect(coachService.fetchNotetakerStatus).not.toHaveBeenCalled();
    expect(coachService.fetchNotetakerMeetings).not.toHaveBeenCalled();
    expect(screen.queryByTestId('coach-notetaker-connect')).toBeNull();
  });
});

describe('Sessions, Class settings', () => {
  it("keeps the leader's church and Bible coach under the classes, and saves each", async () => {
    vi.mocked(coachService.fetchCoachMe).mockResolvedValue({ ...me, affiliatedChurch: 'Austin Ridge Church' });
    vi.mocked(coachService.saveCoachAffiliatedChurch).mockResolvedValue('Riverbend Church');
    vi.mocked(coachService.saveCoachBibleCoach).mockResolvedValue('Bryan Bailey');
    renderAt('/coach/sessions');

    const settings = await screen.findByTestId('coach-class-settings');
    expect(within(settings).getByRole('heading', { name: 'Class settings' })).toBeInTheDocument();
    const church = within(settings).getByLabelText('Affiliated church');
    expect(church).toHaveValue('Austin Ridge Church');
    // An empty stored coach falls back to the default.
    const coach = within(settings).getByLabelText('Your Bible coach');
    expect(coach).toHaveValue('Bryan Bailey');

    expect(within(settings).getByTestId('coach-church-save')).toBeDisabled();
    fireEvent.change(church, { target: { value: '  Riverbend Church ' } });
    fireEvent.click(within(settings).getByTestId('coach-church-save'));
    await waitFor(() => expect(coachService.saveCoachAffiliatedChurch).toHaveBeenCalledWith('Riverbend Church'));

    fireEvent.change(coach, { target: { value: 'Bryan Bailey' } });
    await waitFor(() => expect(coachService.saveCoachBibleCoach).toHaveBeenCalledWith('Bryan Bailey'));
  });

  it('shows them on an admin\'s own classes too', async () => {
    vi.mocked(coachService.fetchCoachMe).mockResolvedValue({ ...me, isCoach: false, isAdmin: true, profile: null });
    renderAt('/coach/sessions');
    expect(await screen.findByTestId('coach-class-settings')).toBeInTheDocument();
  });

  it("leaves them out of an admin's drill-in: they are the leader's own", async () => {
    renderAt('/coach/leader/avery/sessions');
    await screen.findByText('Saturday — Acts');
    expect(screen.queryByTestId('coach-class-settings')).toBeNull();
  });

  it('scrolls to them when the address asks for them, as an old /coach/settings link does', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    renderAt('/coach/sessions#class-settings');
    const settings = await screen.findByTestId('coach-class-settings');
    await waitFor(() => expect(scroll.mock.contexts).toContain(settings));
  });
});
