import { NextRequest, NextResponse } from 'next/server';
import { GovernmentExam, ojasExamsBaseline } from '@/data/governmentExams';

export const dynamic = 'force-dynamic';

const OJAS_PORTAL_URL = 'https://ojas.gujarat.gov.in/';
const OJAS_ADVT_LIST_URL = 'https://ojas.gujarat.gov.in/AdvtList.aspx?type=lCxUjNjnTp8=';

interface CacheRecord {
  timestamp: number;
  exams: GovernmentExam[];
}

let serverCache: CacheRecord | null = null;
const CACHE_TTL_MS = 30 * 60 * 1000;

function stripHtml(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseMarqueeAnnouncements(html: string): GovernmentExam[] {
  const marqueeMatches = [...html.matchAll(/<marquee[^>]*>([\s\S]*?)<\/marquee>/gi)];
  const exams: GovernmentExam[] = [];
  const seen = new Set<string>();

  // Match items like: "GSSSB - Manager Grade- II ( અંતિમ તારીખ 15-December-2026 )"
  const itemRegex =
    /\b([A-Z][A-Z0-9/]{1,15})\s+-\s+([\s\S]+?)(?:\s*\(\s*(?:અંતિમ તારીખ|Last Date)?\s*([0-9]{1,2}-[A-Za-z]+-[0-9]{4})\s*\))?(?=\s+[A-Z][A-Z0-9/]{1,15}\s+-\s+|$)/g;

  for (const m of marqueeMatches) {
    const content = stripHtml(m[1]);
    if (!content) continue;

    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(content)) !== null) {
      const dept = match[1].trim();
      const rawTitle = match[2].trim();
      const lastDate = match[3] ? match[3].trim() : '';

      if (
        rawTitle.length <= 3 ||
        rawTitle.includes('One Time Registration') ||
        rawTitle.includes('OTR') ||
        rawTitle.includes('વેબસાઇટ નો ઉપયોગ કરવો') ||
        rawTitle.includes('રોલ નબર') ||
        rawTitle.includes('કન્ફર્મેશન નબર')
      ) {
        continue;
      }

      const fullTitle = `${dept} - ${rawTitle}`;
      const dedupeKey = fullTitle.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const slug = fullTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60);

      exams.push({
        id: `ojas-live-${slug || exams.length + 1}`,
        title: fullTitle,
        shortName: dept,
        conductingBody: dept,
        level: 'Gujarat State',
        stream: 'State Subordinate & Revenue',
        qualification: 'Graduate (Any Stream)',
        status: 'Applications Open',
        vacancies: 'See OJAS Advertisement',
        ageLimit: 'As per OJAS rules',
        applicationStart: 'Active',
        applicationEnd: lastDate,
        examDate: 'To be announced',
        salaryPayScale: 'As per Gujarat Govt rules',
        description: `Official recruitment advertisement published on OJAS (${dept}).`,
        selectionStages: ['As per official OJAS notification'],
        keySubjects: ['General Knowledge', 'Gujarati', 'Reasoning & Aptitude'],
        applicationFee: 'As per OJAS notification',
        officialWebsite: OJAS_ADVT_LIST_URL,
        isOjasVerified: true,
        source: 'OJAS',
      });
    }
  }

  return exams;
}

async function fetchLiveOjasExams(): Promise<{ exams: GovernmentExam[]; error?: string }> {
  try {
    const res = await fetch(OJAS_PORTAL_URL, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,gu;q=0.8',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });

    if (!res.ok) {
      return { exams: [], error: `OJAS responded with HTTP ${res.status}` };
    }
    const html = await res.text();
    const exams = parseMarqueeAnnouncements(html);
    return {
      exams,
      error: exams.length === 0 ? 'No marquee advertisements parsed from OJAS HTML' : undefined,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown fetch error';
    console.error('Error fetching OJAS portal announcements:', message);
    return { exams: [], error: message };
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get('refresh') === 'true';

    if (!forceRefresh && serverCache && Date.now() - serverCache.timestamp < CACHE_TTL_MS) {
      return NextResponse.json(
        {
          success: true,
          source: 'OJAS',
          officialPortal: OJAS_PORTAL_URL,
          total: serverCache.exams.length,
          cached: true,
          fallback: false,
          exams: serverCache.exams,
        },
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store' },
        },
      );
    }

    const { exams: liveExams, error: liveError } = await fetchLiveOjasExams();
    const isFallback = liveExams.length === 0;
    const exams = isFallback ? ojasExamsBaseline : liveExams;

    if (!isFallback) {
      serverCache = {
        timestamp: Date.now(),
        exams,
      };
    }

    return NextResponse.json(
      {
        success: true,
        source: 'OJAS',
        officialPortal: OJAS_PORTAL_URL,
        total: exams.length,
        cached: false,
        fallback: isFallback,
        ...(liveError ? { liveError } : {}),
        exams,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  } catch (error) {
    console.error('Error serving OJAS exams:', error);
    const exams = serverCache?.exams ?? ojasExamsBaseline;
    return NextResponse.json(
      {
        success: true,
        source: 'OJAS',
        officialPortal: OJAS_PORTAL_URL,
        total: exams.length,
        cached: Boolean(serverCache),
        fallback: !serverCache,
        exams,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
}
