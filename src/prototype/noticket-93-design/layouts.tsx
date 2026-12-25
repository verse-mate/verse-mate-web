import { type Invitation, media, useInvitation, useIsPhone } from './api';
import { when, whoIsIn } from './copy';
import { AppWays, Cover, DayOne, Facts, Frame, headline, MainWay, Ways } from './parts';

export function InvitationFirst({ invitation }: { invitation: Invitation }) {
  return (
    <div className="inv-first">
      <section className="top">
        <h1 className="inv-title">{headline(invitation)}</h1>
        <Cover invitation={invitation} />
        <div className="facts">
          <Facts invitation={invitation} />
          <Ways invitation={invitation} />
        </div>
      </section>
      <DayOne invitation={invitation}>
        <MainWay invitation={invitation} />
      </DayOne>
    </div>
  );
}

export function ReadingFirst({ invitation }: { invitation: Invitation }) {
  const phone = useIsPhone();
  if (!phone) {
    return (
      <div className="inv-reading">
        <section className="inv-aside">
          <Cover invitation={invitation} />
          <h1 className="inv-title">{headline(invitation)}</h1>
          <Facts invitation={invitation} />
          <Ways invitation={invitation} />
        </section>
        <DayOne invitation={invitation} />
      </div>
    );
  }
  return (
    <>
      <div className="inv-reading">
        <section className="inv-card inv-brief">
          <img src={media(invitation.plan.cover)} alt="" />
          <div className="words">
            <h1>{headline(invitation)}</h1>
            <p className="label">{when(invitation).title}</p>
            <p className="label">{whoIsIn(invitation)}</p>
          </div>
        </section>
        <DayOne invitation={invitation}>
          <AppWays />
        </DayOne>
      </div>
      <div className="inv-dock">
        <MainWay invitation={invitation} />
        <a className="inv-link" href="#app">
          Use the App Instead
        </a>
      </div>
    </>
  );
}

export function CoverFirst({ invitation }: { invitation: Invitation }) {
  return (
    <div className="inv-written">
      <section className="side">
        <div className="inv-picture">
          <img src={media(invitation.plan.cover)} alt="" />
          <h1>{headline(invitation)}</h1>
        </div>
        <div className="under">
          <Facts invitation={invitation} />
          <Ways invitation={invitation} />
        </div>
      </section>
      <div className="text">
        <DayOne invitation={invitation}>
          <MainWay invitation={invitation} />
        </DayOne>
      </div>
    </div>
  );
}

export function OptionPage({ layout: Layout }: { layout: (props: { invitation: Invitation }) => JSX.Element }) {
  const { data } = useInvitation();
  return <Frame>{data ? <Layout invitation={data} /> : null}</Frame>;
}
