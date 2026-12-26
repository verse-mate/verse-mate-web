import { CloudOff, Link2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { media, Unavailable, useInvitation } from './api';
import { headline } from './copy';
import { InvitationFirst } from './layouts';
import { Frame, type Theme } from './parts';

const PLANS = 'https://mobile.versemate.org/plans';
const TRY_AGAIN = '/noticket-93-design/invitation/open';

function Nothing({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action: ReactNode }) {
  return (
    <main className="inv-nothing">
      {icon}
      <h1 className="inv-heading">{title}</h1>
      <p>{text}</p>
      {action}
    </main>
  );
}

export function InvitationPage({ theme }: { theme?: Theme }) {
  const { data, error } = useInvitation();
  if (error instanceof Unavailable) {
    return (
      <Frame theme={theme}>
        <Nothing
          icon={<Link2 size={40} strokeWidth={1.5} aria-hidden />}
          title="This invitation is no longer available"
          text="Ask the person who sent it for a new link, or pick a plan and start reading today."
          action={
            <a className="inv-button main" href={PLANS} onClick={(event) => event.preventDefault()}>
              Find Plans
            </a>
          }
        />
      </Frame>
    );
  }
  if (error) {
    return (
      <Frame theme={theme}>
        <Nothing
          icon={<CloudOff size={40} strokeWidth={1.5} aria-hidden />}
          title="Couldn’t load this invitation"
          text="Your invitation is fine. Try again in a moment."
          action={
            <a className="inv-button" href={`${import.meta.env.BASE_URL.replace(/\/$/, '')}${TRY_AGAIN}`}>
              Try Again
            </a>
          }
        />
      </Frame>
    );
  }
  return <Frame theme={theme}>{data ? <InvitationFirst invitation={data} /> : null}</Frame>;
}

export function MessagePreview() {
  const { data } = useInvitation();
  if (!data) return null;
  return (
    <main className="inv-chat">
      <h1 className="inv-hidden">The invitation in a message</h1>
      <div className="bubble">
        <p>{`Would you read ${data.plan.title} with me? ${data.plan.duration_days} days, starting January 8.`}</p>
        <div className="preview">
          <div className="picture">
            <img src={media(data.plan.cover)} alt="" />
            <img className="logo" src={media('logo-white.png')} alt="VerseMate" />
          </div>
          <div className="words">
            <p className="title">{headline(data)}</p>
            <p>{`Read day 1 now, no account needed. ${data.plan.duration_days} days, starting January 8.`}</p>
            <p>app.versemate.org</p>
          </div>
        </div>
        <p className="address">https://app.versemate.org/join/k7Qm2xTr9A</p>
      </div>
    </main>
  );
}
