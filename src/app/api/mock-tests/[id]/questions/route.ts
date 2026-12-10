import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { canStartMockTest, getMockTestGrants } from '@/lib/mock-test-access';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const mockTest = await prisma.mockTest.findUnique({
      where: { id },
      select: { id: true, title: true, durationMinutes: true, planType: true, isActive: true, isComingSoon: true },
    });

    if (!mockTest?.isActive || mockTest.isComingSoon) {
      return Response.json({ success: false, message: 'Mock test is unavailable' }, { status: 404 });
    }

    const session = await getSessionFromRequest(req);
    const grants = await getMockTestGrants(session?.userId);
    if (!canStartMockTest(mockTest, grants)) {
      return Response.json(
        { success: false, message: 'Unlock this mock test in the XP Store or with an eligible plan.' },
        { status: session ? 403 : 401 },
      );
    }

    const questions = await prisma.mockTestQuestion.findMany({
      where: { mockTestId: id },
      orderBy: { no: 'asc' },
    });

    // Map questions to match the ApiMcqRow interface expected by the practice page
    const mcqs = questions.map(q => ({
      id: q.id,
      subject: mockTest.title, // Use mock test title as subject
      part: 'A',
      topic: 'Mock Test',      // Default topic
      difficulty: q.difficulty,
      question: q.question,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      imageUrl: q.imageUrl,
      language: q.language,
      translationId: q.translationId,
    }));

    return Response.json({ 
      success: true, 
      data: mcqs, 
      meta: { 
        total: mcqs.length,
        durationMinutes: mockTest.durationMinutes || 120
      }
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    console.error('[GET /api/mock-tests/[id]/questions]', err);
    return Response.json(
      { 
        success: false, 
        message: 'Failed to fetch mock test questions', 
        error: err instanceof Error ? err.message : String(err) 
      }, 
      { status: 500 }
    );
  }
}
