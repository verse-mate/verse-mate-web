export const PAGE_LANGUAGES = ['en', 'es', 'pt', 'fr', 'de'] as const;
export type PageLanguage = (typeof PAGE_LANGUAGES)[number];

const LOCALES: Record<PageLanguage, string> = { en: 'en-US', es: 'es-MX', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE' };

export type Company = { with: string } | 'group' | 'alone';

export interface Words {
  headline(host: string | null, plan: string): string;
  starting(days: number, date: string): string;
  started(days: number, date: string): string;
  today: string;
  tomorrow: string;
  nothingMissed(day: number): string;
  groupDates: string;
  hostIsIn(host: string): string;
  hostAndOthers(host: string, others: number): string;
  peopleAreIn(people: number): string;
  full: string;
  fullHint(plan: string): string;
  continueInBrowser: string;
  continueToJoin: string;
  free: string;
  readDayOne: string;
  getApp: string;
  openInApp: string;
  afterInstalling: string;
  readAlone: string;
  alreadyIn: string;
  openPlan: string;
  dayOne(days: number): string;
  groupOnDay(day: number): string;
  meditation: string;
  passages(count: number): string;
  rest(wasRead: boolean, left: number, company: Company): string;
  about: string;
  gone: string;
  goneHint: string;
  findPlans: string;
  failed: string;
  failedHint: string;
  tryAgain: string;
  loading: string;
  previewStarting(days: number, date: string): string;
  previewStarted(days: number, date: string): string;
  previewGone: string;
  pictureOf(plan: string): string;
}

const companyIn =
  (names: { with: string; group: string; alone: string }) =>
  (company: Company) =>
    typeof company === 'string' ? names[company] : `${names.with} ${company.with}`;

const inEnglish = companyIn({ with: 'with', group: 'together', alone: 'on your own' });
const inSpanish = companyIn({ with: 'con', group: 'con el grupo', alone: 'por tu cuenta' });
const inPortuguese = companyIn({ with: 'com', group: 'com o grupo', alone: 'por conta própria' });
const inFrench = companyIn({ with: 'avec', group: 'avec le groupe', alone: 'de votre côté' });
const inGerman = companyIn({ with: 'mit', group: 'mit der Gruppe', alone: 'für dich' });

export const WORDS: Record<PageLanguage, Words> = {
  en: {
    headline: (host, plan) => `${host ?? 'A VerseMate reader'} invited you to read ${plan}`,
    starting: (days, date) => `${days} days, starting ${date}`,
    started: (days, date) => `${days} days, started ${date}`,
    today: 'That’s today.',
    tomorrow: 'That’s tomorrow.',
    nothingMissed: (day) => `Today is day ${day}. The days before it aren’t missed.`,
    groupDates: 'These are the group’s dates. On your own, start any day.',
    hostIsIn: (host) => `${host} is in`,
    hostAndOthers: (host, others) => `${host} and ${others} ${others === 1 ? 'other' : 'others'} are in`,
    peopleAreIn: (people) => (people === 1 ? '1 person is in' : `${people} people are in`),
    full: 'This group is full.',
    fullHint: (plan) => `Five people can read a plan together. You can read ${plan} on your own.`,
    continueInBrowser: 'Continue in the Browser',
    continueToJoin: 'Continue to Join',
    free: 'Free. You need an account to join, not to read day 1.',
    readDayOne: 'Read Day 1 First',
    getApp: 'Get the App',
    openInApp: 'Open in the App',
    afterInstalling: 'After installing, come back to the message and open the link again.',
    readAlone: 'Read It on My Own',
    alreadyIn: 'Already in this group?',
    openPlan: 'Open the Plan',
    dayOne: (days) => `Day 1 of ${days}`,
    groupOnDay: (day) => `The group is on day ${day}.`,
    meditation: 'Meditation',
    passages: (count) => (count === 1 ? 'Read the passage' : 'Read the passages'),
    rest: (wasRead, left, company) =>
      `${wasRead ? 'That was day 1.' : 'That’s day 1.'} Read the other ${left} ${inEnglish(company)}.`,
    about: 'VerseMate is a free app for reading the Bible and understanding it.',
    gone: 'This invitation is no longer available',
    goneHint: 'Ask the person who sent it for a new link, or pick a plan and start reading today.',
    findPlans: 'Find Plans',
    failed: 'Couldn’t load this invitation',
    failedHint: 'Your invitation is fine. Try again in a moment.',
    tryAgain: 'Try Again',
    loading: 'Loading the invitation',
    previewStarting: (days, date) => `Read day 1 now, no account needed. ${days} days, starting ${date}.`,
    previewStarted: (days, date) => `Read day 1 now, no account needed. ${days} days, started ${date}.`,
    previewGone: 'Find a reading plan on VerseMate.',
    pictureOf: (plan) => `${plan}, a reading plan on VerseMate`,
  },
  es: {
    headline: (host, plan) => `${host ?? 'Alguien en VerseMate'} te invitó a leer ${plan}`,
    starting: (days, date) => `${days} días, a partir del ${date}`,
    started: (days, date) => `${days} días, desde el ${date}`,
    today: 'Es hoy.',
    tomorrow: 'Es mañana.',
    nothingMissed: (day) => `Hoy es el día ${day}. Los días anteriores no cuentan como perdidos.`,
    groupDates: 'Estas son las fechas del grupo. Por tu cuenta, empieza cualquier día.',
    hostIsIn: (host) => `${host} ya está en el plan`,
    hostAndOthers: (host, others) =>
      `${host} y ${others} ${others === 1 ? 'persona más' : 'personas más'} ya están en el plan`,
    peopleAreIn: (people) => (people === 1 ? '1 persona ya está en el plan' : `${people} personas ya están en el plan`),
    full: 'Este grupo está completo.',
    fullHint: (plan) => `Hasta cinco personas pueden leer un plan juntas. Puedes leer ${plan} por tu cuenta.`,
    continueInBrowser: 'Continuar en el navegador',
    continueToJoin: 'Continuar para unirme',
    free: 'Gratis. Necesitas una cuenta para unirte, no para leer el día 1.',
    readDayOne: 'Leer primero el día 1',
    getApp: 'Obtener la app',
    openInApp: 'Abrir en la app',
    afterInstalling: 'Después de instalarla, vuelve al mensaje y abre el enlace otra vez.',
    readAlone: 'Leerlo por mi cuenta',
    alreadyIn: '¿Ya estás en este grupo?',
    openPlan: 'Abrir el plan',
    dayOne: (days) => `Día 1 de ${days}`,
    groupOnDay: (day) => `El grupo va por el día ${day}.`,
    meditation: 'Meditación',
    passages: (count) => (count === 1 ? 'Lee el pasaje' : 'Lee los pasajes'),
    rest: (wasRead, left, company) =>
      `${wasRead ? 'Ese fue el día 1.' : 'Ese es el día 1.'} Lee los otros ${left} ${inSpanish(company)}.`,
    about: 'VerseMate es una app gratuita para leer la Biblia y entenderla.',
    gone: 'Esta invitación ya no está disponible',
    goneHint: 'Pide un enlace nuevo a quien te la envió, o elige un plan y empieza a leer hoy.',
    findPlans: 'Ver planes',
    failed: 'No se pudo cargar esta invitación',
    failedHint: 'Tu invitación está bien. Inténtalo de nuevo en un momento.',
    tryAgain: 'Intentar de nuevo',
    loading: 'Cargando la invitación',
    previewStarting: (days, date) => `Lee el día 1 ahora, sin cuenta. ${days} días, a partir del ${date}.`,
    previewStarted: (days, date) => `Lee el día 1 ahora, sin cuenta. ${days} días, desde el ${date}.`,
    previewGone: 'Encuentra un plan de lectura en VerseMate.',
    pictureOf: (plan) => `${plan}, un plan de lectura en VerseMate`,
  },
  pt: {
    headline: (host, plan) => `${host ?? 'Alguém no VerseMate'} convidou você para ler ${plan}`,
    starting: (days, date) => `${days} dias, a partir de ${date}`,
    started: (days, date) => `${days} dias, desde ${date}`,
    today: 'É hoje.',
    tomorrow: 'É amanhã.',
    nothingMissed: (day) => `Hoje é o dia ${day}. Os dias anteriores não contam como perdidos.`,
    groupDates: 'Estas são as datas do grupo. Por conta própria, comece em qualquer dia.',
    hostIsIn: (host) => `${host} já está no plano`,
    hostAndOthers: (host, others) => `${host} e mais ${others} ${others === 1 ? 'pessoa' : 'pessoas'} já estão no plano`,
    peopleAreIn: (people) => (people === 1 ? '1 pessoa já está no plano' : `${people} pessoas já estão no plano`),
    full: 'Este grupo está completo.',
    fullHint: (plan) => `Até cinco pessoas podem ler um plano juntas. Você pode ler ${plan} por conta própria.`,
    continueInBrowser: 'Continuar no navegador',
    continueToJoin: 'Continuar para participar',
    free: 'Grátis. Você precisa de uma conta para participar, não para ler o dia 1.',
    readDayOne: 'Ler o dia 1 primeiro',
    getApp: 'Baixar o app',
    openInApp: 'Abrir no app',
    afterInstalling: 'Depois de instalar, volte à mensagem e abra o link de novo.',
    readAlone: 'Ler por conta própria',
    alreadyIn: 'Já está neste grupo?',
    openPlan: 'Abrir o plano',
    dayOne: (days) => `Dia 1 de ${days}`,
    groupOnDay: (day) => `O grupo está no dia ${day}.`,
    meditation: 'Meditação',
    passages: (count) => (count === 1 ? 'Leia a passagem' : 'Leia as passagens'),
    rest: (wasRead, left, company) =>
      `${wasRead ? 'Esse foi o dia 1.' : 'Esse é o dia 1.'} Leia os outros ${left} ${inPortuguese(company)}.`,
    about: 'O VerseMate é um app gratuito para ler a Bíblia e entendê-la.',
    gone: 'Este convite não está mais disponível',
    goneHint: 'Peça um link novo a quem enviou, ou escolha um plano e comece a ler hoje.',
    findPlans: 'Ver planos',
    failed: 'Não foi possível carregar este convite',
    failedHint: 'Seu convite está certo. Tente de novo em instantes.',
    tryAgain: 'Tentar de novo',
    loading: 'Carregando o convite',
    previewStarting: (days, date) => `Leia o dia 1 agora, sem precisar de conta. ${days} dias, a partir de ${date}.`,
    previewStarted: (days, date) => `Leia o dia 1 agora, sem precisar de conta. ${days} dias, desde ${date}.`,
    previewGone: 'Encontre um plano de leitura no VerseMate.',
    pictureOf: (plan) => `${plan}, um plano de leitura no VerseMate`,
  },
  fr: {
    headline: (host, plan) => `${host ?? 'Une personne sur VerseMate'} vous invite à lire ${plan}`,
    starting: (days, date) => `${days} jours, à partir du ${date}`,
    started: (days, date) => `${days} jours, depuis le ${date}`,
    today: 'C’est aujourd’hui.',
    tomorrow: 'C’est demain.',
    nothingMissed: (day) => `C’est aujourd’hui le jour ${day}. Les jours d’avant ne comptent pas comme manqués.`,
    groupDates: 'Ce sont les dates du groupe. De votre côté, commencez le jour de votre choix.',
    hostIsIn: (host) => `${host} participe déjà`,
    hostAndOthers: (host, others) =>
      `${host} et ${others} ${others === 1 ? 'autre personne' : 'autres personnes'} participent déjà`,
    peopleAreIn: (people) => (people === 1 ? '1 personne participe déjà' : `${people} personnes participent déjà`),
    full: 'Ce groupe est complet.',
    fullHint: (plan) => `Cinq personnes peuvent lire un plan ensemble. Vous pouvez lire ${plan} de votre côté.`,
    continueInBrowser: 'Continuer dans le navigateur',
    continueToJoin: 'Continuer pour participer',
    free: 'Gratuit. Il faut un compte pour participer, pas pour lire le jour 1.',
    readDayOne: 'Lire d’abord le jour 1',
    getApp: 'Obtenir l’app',
    openInApp: 'Ouvrir dans l’app',
    afterInstalling: 'Après l’installation, revenez au message et ouvrez à nouveau le lien.',
    readAlone: 'Le lire de mon côté',
    alreadyIn: 'Vous êtes déjà dans ce groupe ?',
    openPlan: 'Ouvrir le plan',
    dayOne: (days) => `Jour 1 sur ${days}`,
    groupOnDay: (day) => `Le groupe en est au jour ${day}.`,
    meditation: 'Méditation',
    passages: (count) => (count === 1 ? 'Lisez le passage' : 'Lisez les passages'),
    rest: (wasRead, left, company) =>
      `${wasRead ? 'C’était le jour 1.' : 'C’est le jour 1.'} Lisez les ${left} autres ${inFrench(company)}.`,
    about: 'VerseMate est une app gratuite pour lire la Bible et la comprendre.',
    gone: 'Cette invitation n’est plus disponible',
    goneHint:
      'Demandez un nouveau lien à la personne qui l’a envoyée, ou choisissez un plan et commencez à lire aujourd’hui.',
    findPlans: 'Voir les plans',
    failed: 'Impossible de charger cette invitation',
    failedHint: 'Votre invitation est bonne. Réessayez dans un instant.',
    tryAgain: 'Réessayer',
    loading: 'Chargement de l’invitation',
    previewStarting: (days, date) => `Lisez le jour 1 maintenant, sans compte. ${days} jours, à partir du ${date}.`,
    previewStarted: (days, date) => `Lisez le jour 1 maintenant, sans compte. ${days} jours, depuis le ${date}.`,
    previewGone: 'Trouvez un plan de lecture sur VerseMate.',
    pictureOf: (plan) => `${plan}, un plan de lecture sur VerseMate`,
  },
  de: {
    headline: (host, plan) => `${host ?? 'Jemand bei VerseMate'} lädt dich ein, ${plan} zu lesen`,
    starting: (days, date) => `${days} Tage, ab ${date}`,
    started: (days, date) => `${days} Tage, seit ${date}`,
    today: 'Das ist heute.',
    tomorrow: 'Das ist morgen.',
    nothingMissed: (day) => `Heute ist Tag ${day}. Die Tage davor gelten nicht als verpasst.`,
    groupDates: 'Das sind die Daten der Gruppe. Für dich kannst du an jedem Tag anfangen.',
    hostIsIn: (host) => `${host} ist dabei`,
    hostAndOthers: (host, others) =>
      `${host} und ${others} weitere ${others === 1 ? 'Person' : 'Personen'} sind dabei`,
    peopleAreIn: (people) => (people === 1 ? '1 Person ist dabei' : `${people} Personen sind dabei`),
    full: 'Diese Gruppe ist voll.',
    fullHint: (plan) => `Fünf Personen können einen Plan zusammen lesen. Du kannst ${plan} für dich lesen.`,
    continueInBrowser: 'Im Browser weiter',
    continueToJoin: 'Weiter zum Mitlesen',
    free: 'Kostenlos. Zum Mitlesen brauchst du ein Konto, zum Lesen von Tag 1 nicht.',
    readDayOne: 'Erst Tag 1 lesen',
    getApp: 'App laden',
    openInApp: 'In der App öffnen',
    afterInstalling: 'Geh nach dem Installieren zurück zur Nachricht und öffne den Link noch einmal.',
    readAlone: 'Für mich lesen',
    alreadyIn: 'Schon in dieser Gruppe?',
    openPlan: 'Plan öffnen',
    dayOne: (days) => `Tag 1 von ${days}`,
    groupOnDay: (day) => `Die Gruppe ist bei Tag ${day}.`,
    meditation: 'Meditation',
    passages: (count) => (count === 1 ? 'Lies die Stelle' : 'Lies die Stellen'),
    rest: (wasRead, left, company) =>
      `${wasRead ? 'Das war Tag 1.' : 'Das ist Tag 1.'} Lies die anderen ${left} ${inGerman(company)}.`,
    about: 'VerseMate ist eine kostenlose App, um die Bibel zu lesen und zu verstehen.',
    gone: 'Diese Einladung ist nicht mehr verfügbar',
    goneHint:
      'Bitte die Person, die sie geschickt hat, um einen neuen Link, oder such dir einen Plan aus und fang heute an zu lesen.',
    findPlans: 'Pläne ansehen',
    failed: 'Diese Einladung konnte nicht geladen werden',
    failedHint: 'Mit deiner Einladung ist alles in Ordnung. Versuch es gleich noch einmal.',
    tryAgain: 'Noch einmal versuchen',
    loading: 'Einladung wird geladen',
    previewStarting: (days, date) => `Lies Tag 1 jetzt, ganz ohne Konto. ${days} Tage, ab dem ${date}.`,
    previewStarted: (days, date) => `Lies Tag 1 jetzt, ganz ohne Konto. ${days} Tage, seit dem ${date}.`,
    previewGone: 'Finde einen Leseplan auf VerseMate.',
    pictureOf: (plan) => `${plan}, ein Leseplan auf VerseMate`,
  },
};

const baseOf = (tag: string) => tag.trim().split(/[-;]/)[0].toLowerCase();

export function pageLanguage(preferred: readonly (string | null | undefined)[]): PageLanguage {
  for (const tag of preferred) {
    const match = PAGE_LANGUAGES.find((language) => language === baseOf(tag ?? ''));
    if (match) return match;
  }
  return 'en';
}

const formatDate = (date: string, language: PageLanguage, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`)
    .toLocaleDateString(LOCALES[language], { ...options, timeZone: 'UTC' })
    .replace(/ (\d+)$/, '\u00a0$1');

export const longDate = (date: string, language: PageLanguage) =>
  formatDate(date, language, { weekday: 'long', month: 'long', day: 'numeric' });

export const shortDate = (date: string, language: PageLanguage) =>
  formatDate(date, language, { month: 'long', day: 'numeric' });
