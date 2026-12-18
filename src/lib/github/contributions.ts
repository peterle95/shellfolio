import { contactLinks } from '@/lib/portfolio-data';

/**
 * Server-side GitHub contributions fetch.
 *
 * GitHub's REST API has no contribution-calendar endpoint; the calendar is
 * only available through GraphQL (`contributionsCollection`), which always
 * requires authentication. The token therefore lives only on the server
 * (`GITHUB_TOKEN`, optionally `GH_TOKEN`) and must never be exposed as a
 * `NEXT_PUBLIC_*` variable. This module is imported only by the API route.
 */

export type ContributionDayData = { date: string; count: number };

export type GithubContributionsResult =
    | { status: 'ok'; login: string; profileUrl: string; data: ContributionDayData[] }
    | { status: 'not-configured'; login: string; profileUrl: string }
    | { status: 'upstream-error'; login: string; profileUrl: string };

const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
const FETCH_TIMEOUT_MS = 10_000;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const CONTRIBUTION_CALENDAR_QUERY = `
    query($login: String!) {
        user(login: $login) {
            contributionsCollection {
                contributionCalendar {
                    weeks {
                        contributionDays {
                            date
                            contributionCount
                        }
                    }
                }
            }
        }
    }
`;

export function resolveGithubLogin(): string {
    const fromEnv = process.env.GITHUB_USERNAME?.trim().replace(/^@/, '');
    if (fromEnv) return fromEnv;
    const url = contactLinks.github.replace(/\/+$/, '');
    return url.split('/').pop() ?? 'peterle95';
}

function resolveGithubToken(): string | undefined {
    return process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim() || undefined;
}

type ContributionCalendarResponse = {
    data?: {
        user?: {
            contributionsCollection?: {
                contributionCalendar?: {
                    weeks?: Array<{
                        contributionDays?: Array<{
                            date?: unknown;
                            contributionCount?: unknown;
                        }>;
                    }>;
                };
            };
        } | null;
    } | null;
    errors?: unknown;
};

function flattenCalendar(payload: ContributionCalendarResponse): ContributionDayData[] | null {
    const weeks = payload.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
    if (!Array.isArray(weeks)) return null;

    const days: ContributionDayData[] = [];
    for (const week of weeks) {
        for (const day of week.contributionDays ?? []) {
            if (typeof day.date !== 'string' || !DATE_KEY.test(day.date)) continue;
            const count = Number(day.contributionCount);
            if (!Number.isFinite(count) || count < 0) continue;
            days.push({ date: day.date, count: Math.floor(count) });
        }
    }
    days.sort((a, b) => a.date.localeCompare(b.date));
    return days;
}

export async function fetchGithubContributions(): Promise<GithubContributionsResult> {
    const login = resolveGithubLogin();
    const profileUrl = `https://github.com/${login}`;
    const token = resolveGithubToken();

    if (!token) {
        return { status: 'not-configured', login, profileUrl };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
        const response = await fetch(GITHUB_GRAPHQL_URL, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
                'User-Agent': 'shellfolio',
            },
            body: JSON.stringify({
                query: CONTRIBUTION_CALENDAR_QUERY,
                variables: { login },
            }),
            signal: controller.signal,
            next: { revalidate: 3600 },
        });

        if (!response.ok) {
            return { status: 'upstream-error', login, profileUrl };
        }

        const payload = (await response.json().catch(() => null)) as ContributionCalendarResponse | null;
        const data = payload ? flattenCalendar(payload) : null;
        if (!data) {
            return { status: 'upstream-error', login, profileUrl };
        }

        return { status: 'ok', login, profileUrl, data };
    } catch {
        return { status: 'upstream-error', login, profileUrl };
    } finally {
        clearTimeout(timeout);
    }
}
