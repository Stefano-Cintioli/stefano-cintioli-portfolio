import { notFound } from 'next/navigation';
import { locales } from '@/i18n/locales';
import { setRequestLocale } from 'next-intl/server';
import { getContent, type Locale } from '@/content';
import { SiteNav } from '@/components/nav/site-nav';
import { SiteFooter } from '@/components/site-footer';
import { Hero } from '@/components/sections/hero';
import { BuilderSessions } from '@/components/sections/builder-sessions';
import { Events } from '@/components/sections/events';
import { Contact } from '@/components/sections/contact';
import { CommunityGrowth } from '@/components/sections/community-growth';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();
  setRequestLocale(locale);
  const language = locale as Locale;
  const content = getContent(language);
  return <>
    <SiteNav content={{ nav: content.nav, ui: content.ui }} locale={language} />
    <main id="main">
      <Hero content={content} />
      <BuilderSessions copy={content.guilds} />
      <CommunityGrowth copy={content.reach} locale={language} />
      <Events copy={content.events} ui={content.ui} locale={language} />
      <Contact content={content} />
    </main>
    <SiteFooter content={content} />
  </>;
}
