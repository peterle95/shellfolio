"use client";

import React, { ReactNode } from 'react';
import { useTerminal } from '@/lib/terminal/terminal-state';
import { CommandParser } from '@/lib/terminal/command-parser';
import { TerminalPromptLine } from './TerminalPromptLine';
import { TerminalViewport } from './TerminalViewport';

export function TerminalInteractiveViewport({ children }: { children: ReactNode }) {
    const { history, registry } = useTerminal();

    return (
        <TerminalViewport>
            {history.length === 0 && children}

            {history.map(item => {
                // GitHub skyline is tall: skip its echoed command line so the
                // chart starts at the top. Every other command keeps it.
                const hideCommandEcho = registry.get(CommandParser.parse(item.command || '').name)?.name === 'github';
                return (
                <div key={item.id} data-terminal-entry className="w-full mb-4 last:mb-0">
                    {item.command && !hideCommandEcho && (
                        <div className="flex items-start w-full relative mb-2 opacity-70">
                            <div className="flex items-center shrink-0 mr-3 select-none">
                                <span style={{ color: 'var(--terminal-prompt-user)' }}>moelzerpeter</span>
                                <span className="opacity-50">@</span>
                                <span style={{ color: 'var(--terminal-prompt-host)' }}>shellfolio</span>
                                <span className="opacity-60 mx-1">:</span>
                                <span className="whitespace-nowrap" style={{ color: 'var(--terminal-prompt-path)' }}>~</span>
                                <span className="ml-2" style={{ color: 'var(--terminal-prompt-symbol)' }}>$</span>
                            </div>
                            <div className="break-all">{item.command}</div>
                        </div>
                    )}
                    <div className="w-full animate-in fade-in duration-300">
                        {item.output}
                    </div>
                </div>
                );
            })}

            <TerminalPromptLine />
        </TerminalViewport>
    );
}
