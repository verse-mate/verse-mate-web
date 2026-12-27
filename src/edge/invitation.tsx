import { renderToStaticMarkup } from 'react-dom/server';
import { EMBEDDED_ID, type Embedded } from '../invitation/embedded';
import { InvitationPage, type InvitationView, pageTitle } from '../invitation/InvitationPage';
import { dateIn, type Invitation, invitationCode, previewOf, toInvitation } from '../invitation/invitation';
import { deviceOf } from '../invitation/ways';
import { pageLanguage, type PageLanguage, shortDate, WORDS } from '../invitation/words';
import { type ApiGet, ApiUnavailable, createApi } from './api';
import type { EdgeRequest } from './common';
import { SITE_ORIGIN } from './config';
import { DEFAULT_CARD, rewriteShell } from './head';
import { ITEM_TTL } from './pageData';
import { escapeHtml, jsonForScript } from './text';

const INVITATION_TTL = 60;
const SMART_BANNER = 'app-id=6756897180, affiliate-data=pt=128394884&ct=reader-banner&mt=8';

export function matchInvitation(pathname: string) {
  const param = pathname.match(/^\/join\/([^/]+)\/?$/)?.[1];
  return param ? { code: invitationCode(param) } : null;
}

async function loadInvitation(api: ApiGet, code: string): Promise<Invitation | null> {
  const answer = await api('/plan-groups/invitations/{code}', { path: { code } }, { ttl: INVITATION_TTL });
  if (!answer) return null;
  const plan = await api('/reading-plans/plans/{slug}', { path: { slug: answer.plan.slug } }, { ttl: ITEM_TTL });
  if (!plan) throw new ApiUnavailable(`no plan ${answer.plan.slug}`);
  return toInvitation(answer, plan);
}

function visitorOf({ request, url }: EdgeRequest) {
  const { cf } = request as Request & { cf?: { timezone?: string } };
  const accepted = (request.headers.get('accept-language') ?? '').split(',');
  return {
    language: pageLanguage([url.searchParams.get('lang'), ...accepted]),
    device: deviceOf(request.headers.get('user-agent') ?? ''),
    today: dateIn(cf?.timezone),
    channel: 'none',
  };
}

function previewText(invitation: Invitation | null, language: PageLanguage, today: string) {
  const words = WORDS[language];
  if (!invitation) return { description: words.previewGone, image: DEFAULT_CARD, imageAlt: 'VerseMate' };
  const { days, startDate, slug, plan } = invitation;
  const describe = startDate < today ? words.previewStarted : words.previewStarting;
  const picture = previewOf(slug);
  return {
    description: describe(days, shortDate(startDate, language)),
    image: picture ? `${SITE_ORIGIN}${picture}` : DEFAULT_CARD,
    imageAlt: picture ? words.pictureOf(plan) : 'VerseMate',
  };
}

export async function renderInvitation(edge: EdgeRequest, shell: Response, code: string | null) {
  const visitor = visitorOf(edge);
  const invitation = code ? await loadInvitation(createApi(edge.config.apiUrl, edge.runtime), code) : null;
  const view: InvitationView = invitation ? { kind: 'open', invitation } : { kind: 'gone' };
  const title = pageTitle(view, visitor.language) ?? '';
  const { description, image, imageAlt } = previewText(invitation, visitor.language, visitor.today);
  const url = `${SITE_ORIGIN}/join/${code ?? ''}`;
  const embedded: Embedded = { code: code ?? '', invitation };
  const extras = [
    '<meta name="robots" content="noindex">',
    `<meta property="og:url" content="${escapeHtml(url)}">`,
    '<meta name="theme-color" content="#121212" media="(prefers-color-scheme: dark)">',
    `<script type="application/json" id="${EMBEDDED_ID}">${jsonForScript(embedded)}</script>`,
  ];
  return rewriteShell(shell, {
    lang: visitor.language,
    title: `${title} · VerseMate`,
    extras: extras.join(''),
    body: renderToStaticMarkup(<InvitationPage view={view} code={code ?? ''} {...visitor} />),
    contents: {
      'meta[name="description"]': description,
      'meta[property="og:title"]': title,
      'meta[property="og:description"]': description,
      'meta[property="og:image"]': image,
      'meta[property="og:image:type"]': image === DEFAULT_CARD ? 'image/png' : 'image/jpeg',
      'meta[property="og:image:alt"]': imageAlt,
      'meta[name="twitter:title"]': title,
      'meta[name="twitter:description"]': description,
      'meta[name="twitter:image"]': image,
      'meta[name="theme-color"]': '#ffffff',
      'meta[name="apple-itunes-app"]': invitation ? `${SMART_BANNER}, app-argument=${url}?via=page` : SMART_BANNER,
    },
  });
}
