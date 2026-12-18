"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { VirtualFileSystem } from './virtual-filesystem';
import { HistoryStore } from './history-store';
import { CommandRegistry } from './command-registry';
import { AutocompleteEngine } from './autocomplete-engine';
import { portfolioContent } from './vfs-content';
import { predefinedCommands } from './commands';
import { HistoryItem, CommandContext } from './types';
import { CommandParser } from './command-parser';
import { HELP_MENU } from './commands/help-menu';

// Default instances
const vfsInstance = new VirtualFileSystem(portfolioContent);
const historyStoreInstance = typeof window !== 'undefined' ? new HistoryStore(200) : null;
const registryInstance = new CommandRegistry();
predefinedCommands.forEach(cmd => registryInstance.register(cmd));
const autocompleteInstance = new AutocompleteEngine(registryInstance);

/** Staged GitHub entrance: dock the privacy link, grow taller, reveal the skyline. */
export type GithubStage = 'idle' | 'privacy' | 'expand' | 'reveal';

const GITHUB_PRIVACY_MS = 300;
const GITHUB_EXPAND_MS = 450;

function waitMs(ms: number): Promise<void> {
    return new Promise(resolve => {
        if (!ms || (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
            resolve();
            return;
        }
        setTimeout(resolve, ms);
    });
}

interface TerminalProviderState {
    cwd: string;
    setCwd: (path: string) => void;
    history: HistoryItem[];
    activeSection: string | null;
    githubStage: GithubStage;
    /** Incremented per github run; a GithubOutput gates its reveal on the run it mounted in. */
    githubRunId: number;
    activeProjectVideo: string | null;
    playProjectVideo: (id: string) => void;
    pushHistory: (entry: Omit<HistoryItem, 'id' | 'timestamp'>) => void;
    clearHistory: () => void;
    executeCommand: (cmdStr: string) => void;
    vfs: VirtualFileSystem;
    historyStore: HistoryStore | null;
    registry: CommandRegistry;
    autocomplete: AutocompleteEngine;
}

const TerminalContext = createContext<TerminalProviderState | null>(null);

export const useTerminal = () => {
    const context = useContext(TerminalContext);
    if (!context) {
        throw new Error('useTerminal must be used within a TerminalProvider');
    }
    return context;
};

export const TerminalProvider = ({ children }: { children: ReactNode }) => {
    const [cwd, setCwdState] = useState('/');
    const cwdRef = useRef(cwd);
    const commandQueue = useRef<Promise<void>>(Promise.resolve());
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [activeSection, setActiveSection] = useState<string | null>(null);
    const [githubStage, setGithubStage] = useState<GithubStage>('idle');
    const [githubRunId, setGithubRunId] = useState(0);
    const githubSeqRef = useRef(0);
    const [activeProjectVideo, setActiveProjectVideo] = useState<string | null>(null);

    const setCwd = useCallback((path: string) => {
        cwdRef.current = path;
        setCwdState(path);
    }, []);

    useEffect(() => {
        if (historyStoreInstance) {
            setHistory(historyStoreInstance.getAll());
        }
    }, []);

    // Drop any pending GitHub entrance step when the provider unmounts.
    useEffect(() => () => { githubSeqRef.current += 1; }, []);

    const clearHistory = useCallback(() => {
        githubSeqRef.current += 1;
        setGithubStage('idle');
        setActiveSection(null);
        setActiveProjectVideo(null);
        if (historyStoreInstance) {
            historyStoreInstance.clear();
            setHistory([]);
        }
    }, []);

    const pushHistory = useCallback((entry: Omit<HistoryItem, 'id' | 'timestamp'>) => {
        if (historyStoreInstance) {
            historyStoreInstance.push(entry);
            setHistory(historyStoreInstance.getAll());
        }
    }, []);

    const executeCommand = useCallback(function executeCommand(cmdStr: string) {
        const execution = commandQueue.current.then(async () => {
            if (!cmdStr.trim()) {
                pushHistory({ command: '', output: '' });
                return;
            }

            const parsed = CommandParser.parse(cmdStr);

            const ctx: CommandContext = {
                cwd: cwdRef.current,
                setCwd,
                vfs: vfsInstance,
                historyStore: historyStoreInstance as HistoryStore,
                pushHistory,
                clearHistory,
                executeCommand: executeCommand, // Allow commands to trigger other commands
                autocomplete: autocompleteInstance
            };

            const section = registryInstance.get(parsed.name)?.name;
            if (section === 'github') {
                // Sequential entrance: (1) privacy link docks left, (2) terminal
                // grows taller, (3) the skyline is revealed. The output mounts
                // right away so its data fetch overlaps stages 1-2.
                const seq = ++githubSeqRef.current;
                setGithubRunId(seq);
                setGithubStage('privacy');
                setActiveProjectVideo(null);
                const output = await registryInstance.execute(parsed, ctx);
                pushHistory({ command: cmdStr, output });
                if (historyStoreInstance) {
                    historyStoreInstance.resetNavigation();
                }
                await waitMs(GITHUB_PRIVACY_MS);
                if (githubSeqRef.current !== seq) return;
                setGithubStage('expand');
                setActiveSection('github');
                await waitMs(GITHUB_EXPAND_MS);
                if (githubSeqRef.current !== seq) return;
                setGithubStage('reveal');
                return;
            }

            const output = await registryInstance.execute(parsed, ctx);
            if (section && section in HELP_MENU && React.isValidElement(output)) {
                setActiveProjectVideo(null);
                setActiveSection(section);
                setGithubStage('idle');
            }
            pushHistory({ command: cmdStr, output });
            if (historyStoreInstance) {
                historyStoreInstance.resetNavigation();
            }
        });
        // Recover the queue tail, while preserving failures on the returned promise.
        commandQueue.current = execution.catch(() => {});
        return execution;
    }, [setCwd, pushHistory, clearHistory]);

    const value: TerminalProviderState = {
        cwd,
        setCwd,
        history,
        activeSection,
        githubStage,
        githubRunId,
        activeProjectVideo,
        playProjectVideo: setActiveProjectVideo,
        pushHistory,
        clearHistory,
        executeCommand,
        vfs: vfsInstance,
        historyStore: historyStoreInstance,
        registry: registryInstance,
        autocomplete: autocompleteInstance
    };

    return (
        <TerminalContext.Provider value={value}>
            {children}
        </TerminalContext.Provider>
    );
};
