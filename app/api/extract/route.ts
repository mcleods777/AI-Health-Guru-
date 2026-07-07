import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { anthropic, MODEL, HEALTH_CONTEXT_PREAMBLE } from '@/lib/anthropic';

export const maxDuration = 300;

const EXTRACTION_SCHEMA = {
  type: 'object' as const,
  properties: {
    records: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          recordedAt: {
            type: 'string',
            description: 'ISO date (yyyy-mm-dd) the measurement was taken or sample collected. Use the date visible in the source; fall back to today only if none is present.',
          },
          category: {
            type: 'string',
            enum: ['lab', 'vital', 'medication', 'symptom', 'activity', 'note'],
          },
          name: {
            type: 'string',
            description: 'Canonical metric name, e.g. "Glucose", "Hemoglobin A1C", "Weight", "Blood Pressure Systolic". Split blood pressure into separate systolic/diastolic records.',
          },
          value: {
            type: ['number', 'null'],
            description: 'Numeric value, or null when the value is not purely numeric (then set valueText).',
          },
          valueText: {
            type: ['string', 'null'],
            description: 'Value as text when not purely numeric, e.g. ">90", "10 mg once daily".',
          },
          unit: { type: ['string', 'null'] },
          refLow: { type: ['number', 'null'] },
          refHigh: { type: ['number', 'null'] },
          refText: {
            type: ['string', 'null'],
            description: 'Reference range as text when not a simple low–high, e.g. "<5.7".',
          },
          status: {
            type: 'string',
            enum: ['normal', 'low', 'high', 'unknown'],
            description: 'Compare value against the reference range when available.',
          },
          notes: {
            type: ['string', 'null'],
            description: 'Relevant context, e.g. provider comments attached to this result.',
          },
        },
        required: [
          'recordedAt', 'category', 'name', 'value', 'valueText',
          'unit', 'refLow', 'refHigh', 'refText', 'status', 'notes',
        ],
        additionalProperties: false,
      },
    },
    summary: {
      type: 'string',
      description: 'One or two sentences describing what was found, in plain language.',
    },
    providerMessage: {
      type: ['string', 'null'],
      description: 'Any provider/clinician message visible in the source, quoted or closely paraphrased.',
    },
  },
  required: ['records', 'summary', 'providerMessage'],
  additionalProperties: false,
};

interface ExtractBody {
  images?: { mediaType: string; data: string }[];
  text?: string;
}

export async function POST(req: NextRequest) {
  let body: ExtractBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const images = body.images ?? [];
  const text = (body.text ?? '').trim();
  if (images.length === 0 && !text) {
    return NextResponse.json(
      { error: 'Provide at least one image or some text.' },
      { status: 400 }
    );
  }

  const content: Anthropic.ContentBlockParam[] = [];
  for (const img of images) {
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: img.mediaType as 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif',
        data: img.data,
      },
    });
  }

  const today = new Date().toISOString().slice(0, 10);
  const instruction = [
    `Today's date is ${today}.`,
    images.length > 0
      ? `Extract every health data point from the attached image(s) — lab results with values, units, reference ranges and collection dates; vitals; medications; provider messages. Do not invent values that are not visible.`
      : '',
    text
      ? `Also extract health data points from this description by the user (spoken or typed):\n"""\n${text}\n"""\nInterpret casual language (e.g. "weighed 205 this morning" → Weight 205 lb today).`
      : '',
    `Return every distinct data point as its own record.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  content.push({ type: 'text', text: instruction });

  try {
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      system: HEALTH_CONTEXT_PREAMBLE,
      messages: [{ role: 'user', content }],
      output_config: {
        format: { type: 'json_schema', schema: EXTRACTION_SCHEMA },
      },
    });

    if (response.stop_reason === 'refusal') {
      return NextResponse.json(
        { error: 'The model declined to process this input.' },
        { status: 422 }
      );
    }

    const textBlock = response.content.find((b) => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      return NextResponse.json({ error: 'No output produced.' }, { status: 502 });
    }
    const parsed = JSON.parse(textBlock.text);
    return NextResponse.json(parsed);
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) {
      return NextResponse.json(
        { error: 'Anthropic API key is missing or invalid. Set ANTHROPIC_API_KEY in .env.local.' },
        { status: 500 }
      );
    }
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        { error: 'Rate limited by the Claude API — wait a moment and try again.' },
        { status: 429 }
      );
    }
    if (err instanceof Anthropic.APIError) {
      return NextResponse.json(
        { error: `Claude API error: ${err.message}` },
        { status: 502 }
      );
    }
    throw err;
  }
}
