'use client';

import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { navigationSections, type NavigationContent } from '@/components/nav/sections';

export default function MobileMenuPanel({ id, content, activeId, onClose, onReturnFocus }: {
  id: string;
  content: NavigationContent;
  activeId: string | null;
  onClose(): void;
  onReturnFocus(): void;
}) {
  return (
    <Sheet open onOpenChange={value => { if (!value) onClose(); }}>
      <SheetContent id={id} closeLabel={content.ui.closeMenu} aria-describedby={undefined} side="right" className="w-[260px] sm:w-[300px]" onCloseAutoFocus={event => { event.preventDefault(); onReturnFocus(); }}>
        <SheetHeader>
          <SheetTitle className="font-display text-xl">Stefano Cintioli</SheetTitle>
        </SheetHeader>
        <nav aria-label={content.ui.navigation} className="mt-8 flex flex-col gap-1 px-4">
          {navigationSections.map(([label, sectionId]) => {
            const isActive = sectionId === activeId;
            return (
              <a key={sectionId} href={`#${sectionId}`} onClick={onClose} aria-current={isActive ? 'location' : undefined} className={[
                'rounded-md px-3 py-3 font-display text-xl transition-colors',
                isActive ? 'text-gold-ink' : 'text-foreground/80 hover:text-foreground hover:bg-muted',
              ].join(' ')}>{content.nav[label]}</a>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
