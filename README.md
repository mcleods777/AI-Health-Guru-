# AI Health Guru

A personal health-data tracker powered by Claude. Add data by **photographing or
screenshotting** lab results (MyChart, monitors, documents), by **talking** to the
app, or by **typing** — Claude reads the input, extracts structured records for
you to review, and then powers a dashboard, an in-depth AI analysis, and a Q&A
chat grounded in your own numbers.

## Features

- **📷 Photo & screenshot import** — upload up to 8 images at a time (patient-portal
  screenshots, photos of lab printouts, blood-pressure monitors, scales). Claude
  vision extracts every metric with value, unit, reference range, collection date,
  and any provider message. Images are resized in the browser before upload.
- **🎙️ Voice input** — dictate ("weighed 205 this morning, BP 132 over 84") using
  the browser's speech recognition; Claude turns casual language into structured
  records.
- **⌨️ Text input** — same extraction from anything you type.
- **✅ Review before saving** — every extraction shows a review table; remove
  anything wrong before it's stored.
- **📊 Dashboard** — latest value per metric, out-of-range flags, trend charts with
  reference-range bands, and a full history table.
- **🧠 AI analysis** — Claude reads the entire record and writes an in-depth,
  streaming analysis: key findings, how values relate (e.g. glucose + A1c),
  trends, and focus areas to raise with your care team.
- **💬 Ask questions** — a chat grounded in your actual data, with prompt caching
  so follow-up questions are fast and cheap.

## Setup

```bash
npm install
cp .env.example .env.local   # then paste your Anthropic API key
npm run dev
```

Open http://localhost:3000. The app ships pre-seeded with the Nov 24, 2025
Comprehensive Metabolic Panel + Hemoglobin A1C so you can explore immediately;
delete those rows from the dashboard if you want to start clean.

### API key

The app uses the official Anthropic SDK with the `claude-opus-4-8` model.
Provide credentials either way:

- set `ANTHROPIC_API_KEY` in `.env.local`, **or**
- run `ant auth login` and leave the env var unset (the SDK picks up the profile).

## How data is stored

Records live in a local JSON file at `data/health-data.json` (git-ignored — your
health data never leaves your machine except for the Claude API calls that
process it). Delete the file to reset to the seed data.

## Architecture

| Piece | Where | What it does |
|---|---|---|
| `app/api/extract` | server | Images/text → Claude (vision + structured outputs, JSON schema) → proposed records |
| `app/api/records` | server | CRUD over the JSON store |
| `app/api/analyze` | server | Full record → Claude (adaptive thinking, high effort) → streaming markdown analysis |
| `app/api/chat` | server | Q&A grounded in the record, streaming, with prompt caching on the data block |
| `app/` pages | client | Dashboard, Add data (photo/voice/text), Analysis, Chat |
| `components/TrendChart` | client | Dependency-free SVG trend chart with reference band + hover tooltip |

## Disclaimer

AI Health Guru organizes your own health data and offers AI-generated
observations. It is **not medical advice** — always confirm decisions with your
care team.
