import { BookOpen, Calendar, ChevronRight, CloudOff, Link2, User, Users } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { REPLAY_BLOCK_CLASS as NAMES_THE_HOST } from '../lib/analyticsPrivacy';
import { coverOf, groupDay, type Invitation } from './invitation';
import { appLink, browserLink, type Device, FIND_PLANS, planLink, type Store, storeLink } from './ways';
import { type Company, longDate, type PageLanguage, WORDS, type Words } from './words';

export type InvitationView =
  | { kind: 'loading' }
  | { kind: 'gone' }
  | { kind: 'failed'; retrying: boolean }
  | { kind: 'open'; invitation: Invitation };

export interface Visitor {
  language: PageLanguage;
  device: Device;
  today: string;
  channel: string;
}

interface Actions {
  onRetry?: () => void;
  onStore?: (store: Store, page: string) => void;
}

interface Shown extends Visitor, Actions {
  code: string;
  invitation: Invitation;
  words: Words;
}

const ROW_ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;
const STATE_ICON = { size: 40, strokeWidth: 1.5, 'aria-hidden': true } as const;

function datesHint({ invitation, words, today }: Shown) {
  if (invitation.full) return words.groupDates;
  const day = groupDay(invitation, today);
  if (day === 1) return words.today;
  if (day === 0) return words.tomorrow;
  return day > 1 ? words.nothingMissed(day) : null;
}

function whoIsIn({ host, people }: Invitation, words: Words) {
  if (host === null) return words.peopleAreIn(people);
  return people === 1 ? words.hostIsIn(host) : words.hostAndOthers(host, people - 1);
}

function companyOf({ full, host }: Invitation): Company {
  if (full) return 'alone';
  return host === null ? 'group' : { with: host };
}

function Fact({
  icon,
  title,
  hint,
  className = '',
}: {
  icon: ReactNode;
  title: string;
  hint?: string | null;
  className?: string;
}) {
  return (
    <div className={`inv-row ${className}`}>
      {icon}
      <div className="grow">
        <p>{title}</p>
        {hint ? <p className="label">{hint}</p> : null}
      </div>
    </div>
  );
}

function Facts(shown: Shown) {
  const { invitation, words, language, today } = shown;
  const { days, startDate, full, plan } = invitation;
  const date = longDate(startDate, language);
  return (
    <>
      {full ? (
        <div className="inv-card">
          <Fact icon={<Users {...ROW_ICON} />} title={words.full} hint={words.fullHint(plan)} />
        </div>
      ) : null}
      <div className="inv-card">
        <Fact
          icon={<Calendar {...ROW_ICON} />}
          title={startDate < today ? words.started(days, date) : words.starting(days, date)}
          hint={datesHint(shown)}
        />
        {full ? null : (
          <Fact icon={<User {...ROW_ICON} />} title={whoIsIn(invitation, words)} className={NAMES_THE_HOST} />
        )}
      </div>
    </>
  );
}

function MainWay({ shown, label, note }: { shown: Shown; label: string; note?: string }) {
  const { invitation, code, words } = shown;
  return (
    <a
      className="inv-button main"
      href={invitation.full ? planLink(invitation.slug) : browserLink(code)}
      aria-describedby={note}
    >
      {invitation.full ? words.readAlone : label}
    </a>
  );
}

function OpenInApp({ code, words, note }: { code: string; words: Words; note?: string }) {
  return (
    <a className="inv-link" href={appLink(code)} aria-describedby={note}>
      {words.openInApp}
    </a>
  );
}

function WaysIntoAFullGroup({ shown }: { shown: Shown }) {
  const { code, words, device } = shown;
  return (
    <div className="inv-ways">
      <MainWay shown={shown} label={words.readAlone} />
      <div className="inv-way">
        <p className="label" id="already-in">
          {words.alreadyIn}
        </p>
        <div className="inv-pair">
          <a className="inv-link" href={browserLink(code)} aria-describedby="already-in">
            {words.openPlan}
          </a>
          {device === 'desktop' ? null : <OpenInApp code={code} words={words} note="already-in" />}
        </div>
      </div>
    </div>
  );
}

function GetTheApp({ code, words, device, channel, onStore }: Shown) {
  const { store, page, href } = storeLink(device, channel);
  return (
    <div className="inv-way">
      <div className="inv-pair">
        <a className="inv-button" href={href} onClick={() => onStore?.(store, page)} aria-describedby="after-installing">
          {words.getApp}
        </a>
        <OpenInApp code={code} words={words} />
      </div>
      <p className="label" id="after-installing">
        {words.afterInstalling}
      </p>
    </div>
  );
}

function Ways({ shown }: { shown: Shown }) {
  const { words, device, invitation } = shown;
  if (invitation.full) return <WaysIntoAFullGroup shown={shown} />;
  const onAPhone = device !== 'desktop';
  return (
    <div className="inv-ways">
      <div className="inv-way">
        <MainWay shown={shown} label={onAPhone ? words.continueInBrowser : words.continueToJoin} note="free" />
        <p className="label" id="free">
          {words.free}
        </p>
        {onAPhone ? (
          <a className="inv-link" href="#day-1">
            {words.readDayOne}
          </a>
        ) : null}
      </div>
      {onAPhone ? <GetTheApp {...shown} /> : null}
    </div>
  );
}

function DayText({ shown }: { shown: Shown }) {
  const { invitation, words, language, today } = shown;
  const { dayOne, days, planLanguage } = invitation;
  const planWords = planLanguage === language ? undefined : planLanguage;
  const day = groupDay(invitation, today);
  const label = day > 1 ? `${words.dayOne(days)}. ${words.groupOnDay(day)}` : words.dayOne(days);
  return (
    <article className="inv-text">
      {dayOne.title ? <p className="label">{label}</p> : null}
      <h2 className="inv-title" id="day-1" tabIndex={-1} lang={dayOne.title ? planWords : undefined}>
        {dayOne.title ?? label}
      </h2>
      {dayOne.paragraphs.map((paragraph) => (
        <p key={paragraph} lang={planWords}>
          {paragraph}
        </p>
      ))}
      {dayOne.meditation ? (
        <div className="inv-meditation">
          <p className="inv-section">{words.meditation}</p>
          <p lang={planWords}>{dayOne.meditation}</p>
        </div>
      ) : null}
      {dayOne.credit ? <p className="caption">{dayOne.credit}</p> : null}
    </article>
  );
}

function DayOne({ shown }: { shown: Shown }) {
  const { invitation, words, language } = shown;
  const { dayOne, days, planLanguage } = invitation;
  return (
    <section className="inv-day" aria-labelledby="day-1">
      <DayText shown={shown} />
      <div className="inv-passages">
        <h3 className="inv-section">{words.passages(dayOne.passages.length)}</h3>
        <ul className="inv-card" lang={planLanguage === language ? undefined : planLanguage}>
          {dayOne.passages.map(({ label, href }) => (
            <li key={label}>
              <a className="inv-row" href={href}>
                <BookOpen {...ROW_ICON} />
                <span className="grow">{label}</span>
                <ChevronRight {...ROW_ICON} />
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="inv-end">
        <h2 className={`inv-heading ${NAMES_THE_HOST}`}>
          {words.rest(dayOne.paragraphs.length > 0, days - 1, companyOf(invitation))}
        </h2>
        <MainWay shown={shown} label={words.continueToJoin} />
        <p className="label">{words.about}</p>
      </div>
    </section>
  );
}

function OpenInvitation({ shown, headlineRef }: { shown: Shown; headlineRef?: Ref<HTMLHeadingElement> }) {
  const { invitation, words } = shown;
  const cover = coverOf(invitation.slug);
  return (
    <main className="inv-first">
      <div className={cover ? 'top' : 'top plain'}>
        <h1 className={`inv-title ${NAMES_THE_HOST}`} ref={headlineRef} tabIndex={-1}>
          {words.headline(invitation.host, invitation.plan)}
        </h1>
        {cover ? <img className="inv-cover" src={cover} alt="" width={480} height={320} /> : null}
        <div className="facts">
          <Facts {...shown} />
          <Ways shown={shown} />
        </div>
      </div>
      <DayOne shown={shown} />
    </main>
  );
}

function Nothing({
  icon,
  title,
  hint,
  action,
  headlineRef,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  action: ReactNode;
  headlineRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <main className="inv-nothing">
      {icon}
      <h1 className="inv-heading" ref={headlineRef} tabIndex={-1}>
        {title}
      </h1>
      <p>{hint}</p>
      {action}
    </main>
  );
}

export function pageTitle(view: InvitationView, language: PageLanguage) {
  const words = WORDS[language];
  if (view.kind === 'loading') return null;
  return view.kind === 'open' ? words.headline(view.invitation.host, view.invitation.plan) : words[view.kind];
}

function announcement(view: InvitationView, language: PageLanguage) {
  if (view.kind === 'open') return '';
  if (view.kind === 'failed' && view.retrying) return WORDS[language].loading;
  return pageTitle(view, language) ?? '';
}

function Content({
  view,
  code,
  visitor,
  actions,
  headlineRef,
}: {
  view: InvitationView;
  code: string;
  visitor: Visitor;
  actions: Actions;
  headlineRef?: Ref<HTMLHeadingElement>;
}) {
  const words = WORDS[visitor.language];
  if (view.kind === 'loading') {
    return (
      <main className="inv-nothing" aria-busy="true">
        <div className="inv-loading" role="img" aria-label={words.loading} />
      </main>
    );
  }
  if (view.kind === 'gone') {
    return (
      <Nothing
        icon={<Link2 {...STATE_ICON} />}
        title={words.gone}
        hint={words.goneHint}
        headlineRef={headlineRef}
        action={
          <a className="inv-button main" href={FIND_PLANS}>
            {words.findPlans}
          </a>
        }
      />
    );
  }
  if (view.kind === 'failed') {
    return (
      <Nothing
        icon={<CloudOff {...STATE_ICON} />}
        title={words.failed}
        hint={words.failedHint}
        action={
          <button type="button" className="inv-button" onClick={actions.onRetry} aria-busy={view.retrying}>
            {words.tryAgain}
          </button>
        }
      />
    );
  }
  return (
    <OpenInvitation
      shown={{ ...visitor, ...actions, code, invitation: view.invitation, words }}
      headlineRef={headlineRef}
    />
  );
}

export function InvitationPage({
  view,
  code,
  headlineRef,
  onRetry,
  onStore,
  ...visitor
}: Visitor & Actions & { view: InvitationView; code: string; headlineRef?: Ref<HTMLHeadingElement> }) {
  return (
    <div className="inv">
      <header className="inv-bar">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcSet="/versemate-logo-white.png" />
          <img src="/versemate-logo.png" alt="VerseMate" />
        </picture>
      </header>
      <p className="sr-only" role="status">
        {announcement(view, visitor.language)}
      </p>
      <Content view={view} code={code} visitor={visitor} actions={{ onRetry, onStore }} headlineRef={headlineRef} />
    </div>
  );
}
