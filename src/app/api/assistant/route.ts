import { NextRequest } from 'next/server';
import { POST as postAssistantAsk } from '@/app/api/assistant/ask/route';

/**
 * Legacy /api/assistant route: never accepts client-supplied AQI or action definitions.
 * Delegates strictly to the server-authoritative /api/assistant/ask handler.
 */
export async function POST(request: NextRequest) {
  return postAssistantAsk(request);
}
