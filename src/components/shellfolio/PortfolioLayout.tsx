"use client";

import type { ReactNode } from 'react';
import { useTerminal } from '@/lib/terminal/terminal-state';
import { VisualEffects } from './VisualEffects';

export function PortfolioLayout({ children }: { children: ReactNode }) {
    const { activeSection } = useTerminal();
    const projectsOpen = activeSection === 'projects';

    return (
        <>
            <VisualEffects showBadge={!projectsOpen} />
            <div data-projects-open={projectsOpen} className={`relative z-10 w-full max-w-7xl ${projectsOpen ? 'h-[calc(100dvh-1rem)] sm:h-[calc(100dvh-4rem)]' : 'h-[80dvh]'} max-h-full min-h-0 flex flex-col min-[1400px]:flex-row gap-0 min-[1400px]:gap-8`}>
                {!projectsOpen && <div aria-hidden="true" data-badge-slot className="hidden min-[1400px]:flex min-[1400px]:w-1/3 shrink-0" />}
                <div className="w-full min-[1400px]:flex-1 h-full min-h-0 min-w-0">
                    {children}
                </div>
            </div>
        </>
    );
}
