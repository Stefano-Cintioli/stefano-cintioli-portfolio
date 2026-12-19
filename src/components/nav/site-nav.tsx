'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useScrollSpy } from '@/hooks/use-scroll-spy';
import { ThemeToggle } from '@/components/theme-toggle';
import { LocaleSwitcher } from '@/components/nav/locale-switcher';
import { MobileMenu } from '@/components/nav/mobile-menu';
import { navigationSections, type NavigationContent } from '@/components/nav/sections';
import type { Locale } from '@/content';

const NAV_IDS = navigationSections.map(([, id]) => id);

export function SiteNav({
  content,
  locale,
}: {
  content: NavigationContent;
  locale: Locale;
}) {
  const activeId = useScrollSpy(NAV_IDS);
  const [scrolled, setScrolled] = useState(false);
  const controls = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const closeOutside = (event: Event) => {
      const menu = controls.current?.querySelector<HTMLDetailsElement>('details[open]');
      if (menu && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, []);

  return (
    <header
      data-scrolled={scrolled ? 'true' : 'false'}
      className={cn(
        'fixed inset-x-0 top-0 z-50 h-[var(--nav-h)]',
        'border-b transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled
          ? 'bg-background/90 backdrop-blur-xl border-hairline'
          : 'bg-background border-transparent',
      )}
    >
      <div className="container max-w-6xl h-full flex items-center justify-between gap-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <a
          href="#hero"
          className="inline-flex h-11 min-w-11 items-center gap-2.5 shrink-0 justify-self-start rounded-lg text-foreground transition-colors hover:text-gold-ink"
        >
          <span aria-hidden="true" className="size-8 rounded-[9px] bg-[url('/assets/favicon.svg')] bg-cover dark:ring-1 dark:ring-hairline-2" />
          <span className="font-display text-sm font-semibold sm:text-base tracking-[-0.035em] leading-none max-[349px]:sr-only">
            Stefano Cintioli
          </span>
        </a>

        <nav aria-label={content.ui.navigation} className="hidden lg:flex items-center gap-8">
          {navigationSections.map(([label, id]) => {
            const isActive = id === activeId;
            return (
              <a
                key={id}
                href={`#${id}`}
                aria-current={isActive ? 'location' : undefined}
                className={cn(
                  'relative inline-flex items-center h-11 text-sm font-medium tracking-[-0.015em] transition-colors',
                  'after:absolute after:inset-x-0 after:bottom-1 after:h-[2px] after:rounded-full',
                  'after:bg-primary after:transition-transform after:duration-200',
                  isActive
                    ? 'text-foreground after:scale-x-100'
                    : 'text-foreground/70 hover:text-foreground after:scale-x-0 hover:after:scale-x-50',
                )}
              >
                {content.nav[label]}
              </a>
            );
          })}
        </nav>

        <div ref={controls} className="flex items-center justify-self-end">
          <ThemeToggle ui={content.ui} />
          <span className="mx-1 hidden h-4 w-px bg-hairline-2 sm:block" aria-hidden="true" />
          <LocaleSwitcher currentLocale={locale} label={content.ui.language} />
          <MobileMenu content={content} activeId={activeId} />
        </div>
      </div>
    </header>
  );
}
