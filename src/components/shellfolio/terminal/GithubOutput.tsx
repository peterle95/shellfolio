"use client";

import React, { useEffect, useState } from 'react';
import ContributionSkyline from '@/components/21st/kedhareswer-contribution-skyline/components/contribution-skyline';
import type { ContributionDayData } from '@/lib/github/contributions';
import { OutputHeading, OutputLink, OutputText, OutputWarning } from './CommandOutput';

type LoadState =
    | { kind: 'loading' }
    | { kind: 'live'; login: string; profileUrl: string; data: ContributionDayData[] }
    | { kind: 'fallback'; login: string; profileUrl: string; reason: 'not-configured' | 'upstream-error' };

type ContributionsResponse = {
    status?: unknown;
    login?: unknown;
    profileUrl?: unknown;
    data?: unknown;
};

function isContributionDay(value: unknown): value is ContributionDayData {
    if (!value || typeof value !== 'object') return false;
    const day = value as { date?: unknown; count?: unknown };
    return (
        typeof day.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
        typeof day.count === 'number' &&
        Number.isFinite(day.count) &&
        day.count >= 0
    );
}

/**
 * `github` command output: the original Contribution Skyline component fed
 * with live data from `/api/github/contributions`. When no server-side
 * `GITHUB_TOKEN` is configured (or the fetch fails) the component's own
 * seeded sample year is shown and labelled as a preview, never as live data.
 */
export const GithubOutput = () => {
    const [state, setState] = useState<LoadState>({ kind: 'loading' });

    useEffect(() => {
        const controller = new AbortController();

        (async () => {
            try {
                const response = await fetch('/api/github/contributions', { signal: controller.signal });
                const payload = (await response.json().catch(() => ({}))) as ContributionsResponse;
                const login = typeof payload.login === 'string' && payload.login ? payload.login : 'peterle95';
                const profileUrl =
                    typeof payload.profileUrl === 'string' && payload.profileUrl ? payload.profileUrl : `https://github.com/${login}`;

                if (response.ok && payload.status === 'ok' && Array.isArray(payload.data)) {
                    const data = payload.data.filter(isContributionDay);
                    if (data.length > 0) {
                        setState({ kind: 'live', login, profileUrl, data });
                        return;
                    }
                }

                setState({
                    kind: 'fallback',
                    login,
                    profileUrl,
                    reason: payload.status === 'not-configured' ? 'not-configured' : 'upstream-error',
                });
            } catch {
                if (!controller.signal.aborted) {
                    setState({ kind: 'fallback', login: 'peterle95', profileUrl: 'https://github.com/peterle95', reason: 'upstream-error' });
                }
            }
        })();

        return () => controller.abort();
    }, []);

    const login = state.kind === 'loading' ? 'peterle95' : state.login;
    const profileUrl = state.kind === 'loading' ? 'https://github.com/peterle95' : state.profileUrl;

    return (
        <div className="w-full min-w-0">
            <OutputHeading>GitHub contribution skyline</OutputHeading>
            <OutputText>
                Last year of contributions for{' '}
                <OutputLink href={profileUrl}>@{login}</OutputLink>
                {state.kind === 'live' ? ' — live data from GitHub.' : ' — toggle between the flat heat map and the 3D skyline.'}
            </OutputText>

            {state.kind === 'fallback' && (
                <OutputWarning>
                    {state.reason === 'not-configured'
                        ? 'Live GitHub data is not connected on this deployment yet, so this is a preview with sample data. '
                        : 'Could not load live contributions right now, so this is a preview with sample data. '}
                    <OutputLink href={profileUrl}>View the real profile instead</OutputLink>.
                </OutputWarning>
            )}

            <div className="github-skyline-theme w-full min-w-0" aria-busy={state.kind === 'loading'}>
                {state.kind === 'loading' ? (
                    <div
                        className="flex h-[280px] items-center justify-center rounded-xl border text-sm opacity-70 motion-reduce:animate-none animate-pulse"
                        style={{ borderColor: 'var(--terminal-border)', backgroundColor: 'var(--terminal-header)' }}
                    >
                        Loading contributions…
                    </div>
                ) : (
                    <ContributionSkyline
                        data={state.kind === 'live' ? state.data : undefined}
                        palette="github"
                    />
                )}
            </div>

            <p className="mt-3 text-xs opacity-60">
                Contribution Skyline by{' '}
                <OutputLink href="https://21st.dev/@kedhareswer/components/contribution-skyline">Kedhareswer Naidu</OutputLink>
                {' '}via{' '}
                <OutputLink href="https://podie.dev/components/21st--kedhareswer-contribution-skyline">PODIE</OutputLink>.
            </p>
        </div>
    );
};
