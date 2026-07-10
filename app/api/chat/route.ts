import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { anthropic, MODEL, HEALTH_CONTEXT_PREAMBLE } from '@/lib/anthropic';
import { recordsAsPromptText } from '@/lib/store';
import { ChatMessage } from '@/lib/types';

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  let body: { messages?: ChatMessage[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const history = (body.messages ?? []).filter(
    (m) =>
      (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' &&
      m.content.trim()
  );
  if (history.length === 0 || history[history.length - 1].role !== 'user') {
    return NextResponse.json(
      { error: 'The last message must be from the user.' },
      { status: 400 }
    );
  }

  const data = recordsAsPromptText();

  const stream = anthropic.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    system: [
      {
        type: 'text',
        text: `${HEALTH_CONTEXT_PREAMBLE}

Answer the user's questions about their own health data. Ground every answer in
the record below — quote actual values, dates, units, and reference ranges.
If the data doesn't contain the answer, say so plainly rather than guessing.
Keep answers conversational and readable; use short markdown lists only when
they genuinely help.`,
      },
      {
        type: 'text',
        text: `The user's complete health record (newest first):\n\n${data}`,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: history.map((m) => ({ role: m.role, content: m.content })),
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (
            event.type === 'content_block_delta' &&
            event.delta.type === 'text_delta'
          ) {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === 'refusal') {
          controller.enqueue(encoder.encode("_I can't help with that question._"));
        }
      } catch (err) {
        const msg =
          err instanceof Anthropic.APIError
            ? `Claude API error: ${err.message}`
            : 'Unexpected error while answering.';
        controller.enqueue(encoder.encode(`\n\n**${msg}**`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}
