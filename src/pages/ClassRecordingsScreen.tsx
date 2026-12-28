/**
 * A class's recordings (/class/:token), for students who missed a class
 * (ThorSPB/notetaker D33). Anyone with the link opens it without signing in;
 * the link is the only key, and the class's leader can replace it or turn it
 * off. The notetaker posts it in the meeting chat.
 *
 * Lists the class's recordings newest first; choosing one mints a
 * short-lived address for that video and plays it here. Recordings are kept
 * for 90 days.
 */

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import { dt } from '@/components/coach/dashboardTheme';
import { recordingLength, recordingWhen } from '@/lib/classRecordings';
import {
  fetchPublicClassPage,
  fetchPublicRecordingUrl,
  type PublicClassPage,
} from '@/services/coachService';

type Recording = PublicClassPage['recordings'][number];

export default function ClassRecordingsScreen() {
  const { token = '' } = useParams();
  const page = useQuery({
    queryKey: ['class-recordings', token],
    queryFn: () => fetchPublicClassPage(token),
    retry: false,
  });
  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const play = async (rec: Recording) => {
    setOpening(rec.id);
    setFailed(false);
    try {
      const { url } = await fetchPublicRecordingUrl(token, rec.id);
      setPlaying({ id: rec.id, url });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setFailed(true);
    } finally {
      setOpening(null);
    }
  };

  const data = page.data;
  const current = data?.recordings.find((r) => r.id === playing?.id);

  return (
    <div style={{ minHeight: '100vh', width: '100%', boxSizing: 'border-box', background: dt.pageBg, color: dt.textPrimary, fontFamily: dt.sans, padding: 'clamp(16px, 4vw, 44px) clamp(12px, 4vw, 44px) 64px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto', background: dt.cardBg, border: `1px solid ${dt.cardBorder}`, borderRadius: 18, boxShadow: dt.shadow, padding: 'clamp(20px, 4vw, 40px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 28 }}>
          <div aria-hidden style={{ width: 30, height: 30, borderRadius: 7, background: dt.darkBg, color: dt.darkText, display: 'grid', placeItems: 'center', fontFamily: dt.serif, fontSize: 18 }}>V</div>
          <span style={{ fontFamily: dt.serif, fontSize: 20, fontWeight: 600 }}>VerseMate</span>
          <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.14em', color: dt.gold, borderLeft: '1px solid ${dt.border2}', paddingLeft: 11 }}>CLASS RECORDINGS</span>
        </div>

        {page.isLoading ? (
          <p data-testid="class-recordings-loading" style={{ color: dt.textMuted }}>Loading…</p>
        ) : page.isError ? (
          <div data-testid="class-recordings-error">
            <h1 style={headline}>Something went wrong</h1>
            <p style={muted}>The recordings could not be loaded. Try again in a minute.</p>
          </div>
        ) : !data ? (
          <div data-testid="class-recordings-missing">
            <h1 style={headline}>This link isn't active</h1>
            <p style={muted}>Ask your class leader for the current link to the class recordings.</p>
          </div>
        ) : (
          <>
            <h1 data-testid="class-recordings-title" style={headline}>{data.className}</h1>
            <p style={{ ...muted, margin: '0 0 24px' }}>Missed a class? Watch it here. Recordings stay for 90 days.</p>

            {playing && current && (
              <div data-testid="class-recordings-player" style={{ marginBottom: 28 }}>
                <video key={playing.url} src={playing.url} controls autoPlay playsInline preload="metadata" style={{ width: '100%', borderRadius: 12, background: '#000', display: 'block' }} />
                <div style={{ fontSize: 14, color: dt.body, marginTop: 10 }}>{recordingWhen(current.startedAt, data.timeZone)}</div>
              </div>
            )}
            {failed && (
              <p role="alert" style={{ color: dt.rust, fontSize: 14 }}>That recording could not be opened. Try again in a minute.</p>
            )}

            {data.recordings.length === 0 ? (
              <div data-testid="class-recordings-empty" style={{ background: dt.innerBg, border: `1px dashed ${dt.dashed}`, borderRadius: 13, padding: '20px 22px', fontSize: 14, color: dt.textMuted }}>
                No recordings yet. Each class appears here a little while after it ends.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {data.recordings.map((r, i) => {
                  const on = playing?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => play(r)}
                      disabled={opening !== null}
                      data-testid="class-recording"
                      aria-current={on ? 'true' : undefined}
                      style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', textAlign: 'left', cursor: opening ? 'progress' : 'pointer', padding: '14px 18px', borderRadius: 12, border: `1px solid ${on ? dt.goldChipBorder : dt.border2}`, background: on ? dt.goldChip : dt.innerBg, fontFamily: dt.sans, color: dt.textPrimary }}
                    >
                      <span aria-hidden style={{ flex: 'none', width: 34, height: 34, borderRadius: '50%', background: dt.darkBg, color: dt.goldChip, display: 'grid', placeItems: 'center' }}>
                        <Play size={15} fill="currentColor" />
                      </span>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: 'block', fontWeight: 600, fontSize: 15 }}>
                          {recordingWhen(r.startedAt, data.timeZone)}
                          {i === 0 && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: dt.gold2 }}>LATEST</span>}
                        </span>
                        <span style={{ display: 'block', fontSize: 13, color: dt.textMuted, marginTop: 2 }}>
                          {opening === r.id ? 'Opening…' : recordingLength(r.durationS) || 'Watch'}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const headline: React.CSSProperties = { fontFamily: dt.serif, fontWeight: 500, fontSize: 'clamp(28px, 5vw, 38px)', lineHeight: 1.1, letterSpacing: '-.01em', margin: '0 0 8px' };
const muted: React.CSSProperties = { fontSize: 15, color: dt.textMuted, margin: 0, lineHeight: 1.5 };
