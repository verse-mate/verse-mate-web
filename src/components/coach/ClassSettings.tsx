/**
 * Class settings, at the foot of a leader's classes on Sessions (and of an
 * admin's own "My classes"): the coaching details that go with those classes,
 * the church the study belongs to and the Bible coach who reviews it. The Zoom
 * connection the notetaker joins with sits at the top of the same page.
 *
 * These used to be on a separate Coach Settings page behind the header avatar,
 * beside a copy of the account's name, email and photo form; that form is the
 * app's own (Settings), so it went, and these came here. /coach/settings
 * redirects to this section (#class-settings), which scrolls into view.
 */

import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import type { CoachMe } from '@/services/coachService';
import AffiliatedChurchCard from './AffiliatedChurchCard';
import BibleCoachCard from './BibleCoachCard';
import { dt } from './dashboardTheme';

export const CLASS_SETTINGS_ID = 'class-settings';

export default function ClassSettings({ me }: { me: CoachMe }) {
  const ref = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === `#${CLASS_SETTINGS_ID}`) ref.current?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <section ref={ref} id={CLASS_SETTINGS_ID} aria-labelledby={`${CLASS_SETTINGS_ID}-title`} data-testid="coach-class-settings" style={{ marginBottom: 44, scrollMarginTop: 16 }}>
      <h2 id={`${CLASS_SETTINGS_ID}-title`} style={{ fontFamily: dt.serif, fontWeight: 500, fontSize: 23, margin: '0 0 6px' }}>
        Class settings
      </h2>
      <p style={{ fontSize: 14, color: dt.textMuted, margin: '0 0 14px' }}>What goes with your classes: the church your study belongs to and the coach who reviews it.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 14 }}>
        <AffiliatedChurchCard initialChurch={me.affiliatedChurch} />
        <BibleCoachCard initialCoach={me.bibleCoach} />
      </div>
    </section>
  );
}
