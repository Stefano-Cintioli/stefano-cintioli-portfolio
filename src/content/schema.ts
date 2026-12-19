export type Locale = 'en' | 'es' | 'pt';

export interface EventItem {
  id: string;
  title: string;
  date: string;
  description: string;
  url: string;
  videoId?: string;
  language?: string;
  photo?: string;
  photoPosition?: string;
  alt?: string;
}

export interface ContactItem {
  kind: 'email' | 'x' | 'linkedin' | 'telegram' | 'github' | 'instagram';
  label: string;
  href: string;
}

export interface SiteContent {
  seo: { title: string; description: string; keywords: string[] };
  nav: { work: string; reach: string; events: string; contact: string };
  hero: {
    eyebrow: string;
    status: string;
    headline: { lineA: string; preAccent: string; accent: string; postAccent: string };
    sub: string;
    cta: { label: string; href: string };
    photoAlt: string;
  };
  guilds: {
    intro: string;
    role: string;
    photoAlt: string;
    caption: string;
    workshops: string;
    attendance: string;
    participants: string;
    scope: string;
    example: string;
    recap: string;
    goalLabel: string;
    goal: string;
  };
  reach: {
    heading: string;
    period: string;
    accounts: string;
    personalX: string;
    linkedin: string;
    bnbX: string;
    impressions: string;
    engagements: string;
    interactions: string;
    net: string;
    gross: string;
    chart: string;
  };
  events: {
    heading: string;
    interview: string;
    bangkokAlt: string;
    part: string;
    inPerson: string;
    online: string;
    filter: string;
    recap: string;
    conferences: EventItem[];
    recordings: EventItem[];
  };
  contact: { heading: string; body: string; primaryCta: { label: string; href: string }; items: ContactItem[] };
  requestForm: { title: string; intro: string; name: string; email: string; company: string; link: string; message: string; hint: string; submit: string; sending: string; success: string; error: string; privacy: string; close: string; done: string };
  footer: { copyright: string };
  ui: { previous: string; next: string; close: string; closeMenu: string; youtube: string; openMenu: string; navigation: string; skip: string; carousel: string; language: string; theme: string; light: string; dark: string };
}
