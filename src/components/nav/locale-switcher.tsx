'use client';

import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { locales, localeLabels } from '@/i18n/locales';
import type { Locale } from '@/content/schema';

const SCROLL_KEY = 'locale-switch-scroll';
const languageNames = { en: 'English', es: 'Español', pt: 'Português' };

/** Native document links let the server own the Secure/HttpOnly preference. */
export function LocaleSwitcher({ currentLocale, label }: { currentLocale: Locale; label: string }) {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const saved = sessionStorage.getItem(SCROLL_KEY);
    if (saved !== null) { sessionStorage.removeItem(SCROLL_KEY); window.scrollTo(0, parseInt(saved, 10) || 0); }
  }, []);

  return <details name="header-control" ref={details} className="relative group" onKeyDown={event => {
    if (event.key === 'Escape' && details.current) { details.current.open = false; details.current.querySelector('summary')?.focus(); }
  }}>
    <summary aria-label={`${localeLabels[currentLocale]} ${label}`} title={label} className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full text-[0.8125rem] font-semibold transition-colors hover:bg-bg-2 group-open:bg-bg-2 [&::-webkit-details-marker]:hidden">
      {localeLabels[currentLocale]}
    </summary>
    <ul className="absolute right-0 top-12 z-50 min-w-[160px] rounded-xl border border-hairline bg-background p-1.5 shadow-lg">
      {locales.map(locale => <li key={locale}><a href={`/${locale}`} aria-current={locale === currentLocale ? 'true' : undefined} className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-sm hover:bg-bg-2 aria-[current=true]:font-semibold" onClick={event => {
        sessionStorage.setItem(SCROLL_KEY, String(window.scrollY));
        event.currentTarget.href = `/${locale}${window.location.search}${window.location.hash}`;
      }}><span lang={locale}>{languageNames[locale]}</span>{locale === currentLocale && <Check size={16} aria-hidden="true" />}</a></li>)}
    </ul>
  </details>;
}
