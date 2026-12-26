import type { Invitation } from './api';
import { Cover, DayOne, Facts, FullNote, headline, MainWay, Ways } from './parts';

export function InvitationFirst({ invitation }: { invitation: Invitation }) {
  return (
    <main className="inv-first">
      <section className="top">
        <h1 className="inv-title">{headline(invitation)}</h1>
        <Cover invitation={invitation} />
        <div className="facts">
          {invitation.full ? <FullNote invitation={invitation} /> : null}
          <Facts invitation={invitation} />
          <Ways invitation={invitation} />
        </div>
      </section>
      <DayOne invitation={invitation}>
        <MainWay invitation={invitation} />
      </DayOne>
    </main>
  );
}
