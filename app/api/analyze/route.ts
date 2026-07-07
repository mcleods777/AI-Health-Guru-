import Anthropic from '@anthropic-ai/sdk';
import { anthropic, MODEL, HEALTH_CONTEXT_PREAMBLE } from '@/lib/anthropic';
import { recordsAsPromptText } from '@/lib/store';

export const maxDuration = 300;

export async function POST() {
  const data = recordsAsPromptText();

  const stream = anthropic.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'high' },
    system: [
      { type: 'text', text: HEALTH_CONTEXT_PREAMBLE },
      {
        type: 'text',
        text: `The user's complete health record follows (newest first):\n\n${data}`,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [
      {
        role: 'user',
        content: `Produce an advanced analysis of my health data. Structure it as markdown with these sections:

## Overview — the big picture in 2–3 sentences.
## Key findings — each out-of-range or noteworthy value: what it is, my number vs the reference range, what it commonly indicates, and how the values relate to each other (e.g. glucose and A1c together).
## Trends — anything changing over time (skip gracefully if there's only one time point).
## What's working — values that look good and are worth maintaining.
## Suggested focus areas — concrete, practical things to consider and questions worth raising with my care team.

Reference my actual numbers throughout. Do not pad; if a section has nothing meaningful, say so in one line.`,
      },
    ],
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
          controller.enqueue(encoder.encode('\n\n_The model declined to analyze this data._'));
        }
      } catch (err) {
        const msg =
          err instanceof Anthropic.APIError
            ? `Claude API error: ${err.message}`
            : 'Unexpected error while generating the analysis.';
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
