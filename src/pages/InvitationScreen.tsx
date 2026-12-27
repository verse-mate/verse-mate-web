import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError, publicClient, unwrap } from '@/api/client';
import { getReadingPlansPlansBySlug } from '@/api/generated/sdk.gen';
import '@/invitation/invitation.css';
import { readEmbedded } from '@/invitation/embedded';
import { InvitationPage, type InvitationView, pageTitle } from '@/invitation/InvitationPage';
import {
  dateIn,
  INVITE_UNAVAILABLE,
  type Invitation,
  type InvitationAnswer,
  invitationCode,
  toInvitation,
} from '@/invitation/invitation';
import { openedForTheFirstTime } from '@/invitation/opened';
import { deviceOf, type Store } from '@/invitation/ways';
import { pageLanguage } from '@/invitation/words';
import { analytics } from '@/lib/analytics';
import { onFirstTouch, readFirstTouch } from '@/lib/firstTouch';

const NO_CHANNEL = 'none';
export const LOAD_LIMIT_MS = 15_000;

async function readInvitation(code: string): Promise<Invitation | null> {
  const asked = await publicClient.get<{ 200: InvitationAnswer }, { 404: { error?: string } }>({
    url: '/plan-groups/invitations/{code}',
    path: { code },
  });
  if (asked.response?.status === 404 && asked.error?.error === INVITE_UNAVAILABLE) return null;
  const answer = await unwrap<InvitationAnswer>(Promise.resolve(asked));
  const plan = await unwrap(getReadingPlansPlansBySlug({ client: publicClient, path: { slug: answer.plan.slug } }));
  return toInvitation(answer, plan);
}

function fetchInvitation(code: string) {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    const late = new ApiError(0, null, 'Network error: the invitation took too long to load');
    timer = setTimeout(() => reject(late), LOAD_LIMIT_MS);
  });
  return Promise.race([readInvitation(code), limit]).finally(() => clearTimeout(timer));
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
  const answered = view.kind === 'open' || view.kind === 'gone';
  const openedPlan = view.kind === 'open' ? view.invitation.slug : null;

  useEffect(() => {
    document.documentElement.lang = language;
    if (title) document.title = `${title} · VerseMate`;
  }, [language, title]);

  useEffect(() => {
    if (retried && answered) headline.current?.focus();
  }, [retried, answered]);

  useEffect(() => {
    if (openedPlan && code && openedForTheFirstTime(code)) {
      analytics.track('PLAN_INVITATION_OPENED', { slug: openedPlan, where: 'page' });
    }
  }, [openedPlan, code]);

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
