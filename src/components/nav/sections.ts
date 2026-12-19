import type { SiteContent } from '@/content';

export type NavigationContent = Pick<SiteContent, 'nav' | 'ui'>;

export const navigationSections = [
  ['work', 'guilds'],
  ['reach', 'community'],
  ['events', 'events'],
  ['contact', 'contact'],
] as const;
