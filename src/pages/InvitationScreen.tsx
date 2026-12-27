import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useParams } from 'react-router-dom';
import { publicClient, unwrap } from '@/api/client';
import { getReadingPlansPlansBySlug } from '@/api/generated/sdk.gen';
import '@/invitation/invitation.css';
import { readEmbedded } from '@/invitation/embedded';
import { InvitationPage, type InvitationView, pageTitle } from '@/invitation/InvitationPage';
import { dateIn, type Invitation, type InvitationAnswer, invitationCode, toInvitation } from '@/invitation/invitation';
import { openedForTheFirstTime } from '@/invitation/opened';
import { deviceOf, type Store } from '@/invitation/ways';
import { pageLanguage } from '@/invitation/words';
import { analytics } from '@/lib/analytics';
import { onFirstTouch, readFirstTouch } from '@/lib/firstTouch';

const NO_CHANNEL = 'none';

async function fetchInvitation(code: string): Promise<Invitation | null> {
  const asked = await publicClient.get<{ 200: InvitationAnswer }>({
    url: '/plan-groups/invitations/{code}',
    path: { code },
  });
  if (asked.response?.status === 404) return null;
  const answer = await unwrap<InvitationAnswer>(Promise.resolve(asked));
  const plan = await unwrap(getReadingPlansPlansBySlug({ client: publicClient, path: { slug: answer.plan.slug } }));
  return toInvitation(answer, plan);
}

const channelNow = () => {
  try {
    return readFirstTouch(window.localStorage)?.channel ?? NO_CHANNEL;
  } catch {
    return NO_CHANNEL;
  }
};
const useChannel = () => useSyncExternalStore(onFirstTouch, channelNow, () => NO_CHANNEL);

function trackStore(store: Store, page: string) {
  analytics.track('store_link_clicked', { store, page, first_touch_channel: channelNow() });
}

function useInvitationView(code: string | null) {
  const [retried, setRetried] = useState(false);
  const query = useQuery({
    queryKey: ['plan-invitation', `/join/${code}`],
    queryFn: () => fetchInvitation(code as string),
    enabled: code !== null,
    initialData: code ? readEmbedded(code) : null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const { data, isError, isFetching } = query;
  const viewNow = (): InvitationView => {
    if (data) return { kind: 'open', invitation: data };
    if (data === null) return { kind: 'gone' };
    return isError || retried ? { kind: 'failed', retrying: isFetching } : { kind: 'loading' };
  };
  const retry = () => {
    setRetried(true);
    void query.refetch();
  };
  return { view: viewNow(), retried, retry };
}

export default function InvitationScreen() {
  const code = invitationCode(useParams<{ code: string }>().code);
  const { view, retried, retry } = useInvitationView(code);
  const channel = useChannel();
  const headline = useRef<HTMLHeadingElement>(null);
  const language = pageLanguage([new URLSearchParams(window.location.search).get('lang'), ...navigator.languages]);
  const title = pageTitle(view, language);
  const openedPlan = view.kind === 'open' ? view.invitation.slug : null;

  useEffect(() => {
    document.documentElement.lang = language;
    if (title) document.title = `${title} · VerseMate`;
  }, [language, title]);

  useEffect(() => {
    if (!openedPlan || !code) return;
    if (retried) headline.current?.focus();
    if (openedForTheFirstTime(code)) {
      analytics.track('PLAN_INVITATION_OPENED', { slug: openedPlan, where: 'page' });
    }
  }, [openedPlan, code, retried]);

  return (
    <InvitationPage
      view={view}
      code={code ?? ''}
      language={language}
      device={deviceOf(navigator.userAgent, navigator.maxTouchPoints)}
      today={dateIn()}
      channel={channel}
      headlineRef={headline}
      onRetry={retry}
      onStore={trackStore}
    />
  );
}
