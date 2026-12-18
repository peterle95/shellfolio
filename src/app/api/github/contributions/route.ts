import { NextResponse } from 'next/server';
import { fetchGithubContributions } from '@/lib/github/contributions';

export async function GET() {
    const result = await fetchGithubContributions();

    if (result.status === 'ok') {
        return NextResponse.json(result, {
            headers: {
                'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
            },
        });
    }

    return NextResponse.json(result, {
        status: result.status === 'not-configured' ? 503 : 502,
        headers: { 'Cache-Control': 'no-store' },
    });
}
