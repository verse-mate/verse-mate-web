import { BookOpen, Calendar, ChevronRight, User, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { type Invitation, media, useIsPhone } from './api';
import { dayOfPlan, headline, splitDevotional, theRest, when, whoIsIn } from './copy';
import './invitation.css';

export type Theme = 'light' | 'dark';

const JOIN = 'https://mobile.versemate.org/join/k7Qm2xTr9A';
const APP = 'versemate://join/k7Qm2xTr9A';
const STORE = 'https://apps.apple.com/app/id6756897180';
const stay = (event: { preventDefault: () => void }) => event.preventDefault();

export function Frame({ theme = 'light', children }: { theme?: Theme; children: ReactNode }) {
  return (
    <div className="inv" data-theme={theme}>
      <header className="inv-bar">
        <img src={media(theme === 'dark' ? 'logo-white.png' : 'logo.png')} alt="VerseMate" />
      </header>
      {children}
    </div>
  );
}

export function Cover({ invitation }: { invitation: Invitation }) {
  return <img className="inv-cover" src={media(invitation.plan.cover)} alt="" />;
}

export function Facts({ invitation }: { invitation: Invitation }) {
  const { title, hint } = when(invitation);
  return (
    <div className="inv-card">
      <div className="inv-row">
        <Calendar size={20} strokeWidth={1.75} aria-hidden />
        <div className="grow">
          <p>{title}</p>
          {hint ? <p className="label">{hint}</p> : null}
        </div>
      </div>
      {invitation.full ? null : (
        <div className="inv-row">
          <User size={20} strokeWidth={1.75} aria-hidden />
          <p className="grow">{whoIsIn(invitation)}</p>
        </div>
      )}
    </div>
  );
}

export function FullNote({ invitation }: { invitation: Invitation }) {
  return (
    <div className="inv-card">
      <div className="inv-row">
        <Users size={20} strokeWidth={1.75} aria-hidden />
        <div className="grow">
          <p>This group is full.</p>
          <p className="label">{`Five people can read a plan together. You can read ${invitation.plan.title} on your own.`}</p>
        </div>
      </div>
    </div>
  );
}

export function MainWay({ invitation, besideTheApp }: { invitation: Invitation; besideTheApp?: boolean }) {
  if (invitation.full) {
    return (
      <a className="inv-button main" href={`https://mobile.versemate.org/plans/${invitation.plan.slug}`} onClick={stay}>
        Read It on My Own
      </a>
    );
  }
  return (
    <a className="inv-button main" href={JOIN} onClick={stay}>
      {besideTheApp ? 'Continue in the Browser' : 'Continue to Join'}
    </a>
  );
}

function OpenInApp() {
  return (
    <a className="inv-link" href={APP} onClick={stay}>
      Open in the App
    </a>
  );
}

export function Ways({ invitation }: { invitation: Invitation }) {
  const phone = useIsPhone();
  if (invitation.full) {
    return (
      <div className="inv-ways">
        <MainWay invitation={invitation} />
        <div className="inv-way">
          <p className="label">Already in this group?</p>
          <div className="inv-pair">
            <a className="inv-link" href={JOIN} onClick={stay}>
              Open the Plan
            </a>
            {phone ? <OpenInApp /> : null}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="inv-ways">
      <div className="inv-way">
        <MainWay invitation={invitation} besideTheApp={phone} />
        <p className="label">Free. You need an account to join, not to read day 1.</p>
        {phone ? (
          <a className="inv-link" href="#day-1">
            Read Day 1 First
          </a>
        ) : null}
      </div>
      {phone ? (
        <div className="inv-way app">
          <div className="inv-pair">
            <a className="inv-button" href={STORE} onClick={stay}>
              Get the App
            </a>
            <OpenInApp />
          </div>
          <p className="label">After installing, come back to the message and open the link again.</p>
        </div>
      ) : null}
    </div>
  );
}

export function DayOne({ invitation, children }: { invitation: Invitation; children?: ReactNode }) {
  const { day_one } = invitation;
  const day = dayOfPlan(invitation);
  const devotional = day_one.devotional ? splitDevotional(day_one.devotional) : null;
  return (
    <section className="inv-day" aria-labelledby="day-1">
      <article className="inv-text">
        {day_one.title ? <p className="label">{day}</p> : null}
        <h2 className="inv-title" id="day-1" tabIndex={-1}>
          {day_one.title ?? day}
        </h2>
        {devotional?.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        {devotional?.meditation ? (
          <div className="inv-meditation">
            <p className="inv-section">Meditation</p>
            <p>{devotional.meditation}</p>
          </div>
        ) : null}
        {day_one.credit ? <p className="caption">{day_one.credit}</p> : null}
      </article>
      <section className="inv-passages">
        <h3 className="inv-section">{day_one.passages.length === 1 ? 'Read the passage' : 'Read the passages'}</h3>
        <ul className="inv-card">
          {day_one.passages.map(({ label, href }) => (
            <li key={label}>
              <a className="inv-row" href={href} onClick={stay}>
                <BookOpen size={20} strokeWidth={1.75} aria-hidden />
                <span className="grow">{label}</span>
                <ChevronRight size={20} strokeWidth={1.75} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section className="inv-end">
        <h2 className="inv-heading">{theRest(invitation)}</h2>
        {children}
        <p className="label">VerseMate is a free app for reading the Bible and understanding it.</p>
      </section>
    </section>
  );
}

export { headline };
