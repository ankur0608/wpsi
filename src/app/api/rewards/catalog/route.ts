import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getCatalogWithOwnership } from '@/lib/rewards-engine';
import { STORE_CATEGORIES } from '@/lib/rewards-catalog';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const catalog = await getCatalogWithOwnership(session.userId);
    return NextResponse.json(
      {
        success: true,
        data: {
          availableXp: catalog.availableXp,
          categories: STORE_CATEGORIES,
          products: catalog.products,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/rewards/catalog error:', error);
    return NextResponse.json({ error: 'Failed to load catalog' }, { status: 500 });
  }
}
