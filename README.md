# News Happening Now

Automated world-news videos for the YouTube channel **News Happening Now** (@NewsHappeningNowTV), made entirely in code at $0.

- **Every hour:** finds the world story most outlets are covering right now (Google News), researches it with Google Search grounding, and publishes a 35–50 s Short.
- **Every 4 hours:** the biggest story gets an 8–10 minute investigation with a full, balanced analysis.
- **Rotates automatically every video:** five design styles (journalism, poster, editorial, collage, sketch) and two voices (Kokoro *af_heart* female, Microsoft *Brian*).

## Rules the bot follows
- Every fact comes from the research sheet, and every video needs **2+ independent outlets**, or nothing is made.
- Each fact's source is on screen, and every source is listed in the description.
- Neutral on politics. Tragedies and conflicts only ever get the serious styles (journalism, editorial).
- Pictures come only from Wikimedia Commons under public-domain, CC0 or CC BY(-SA) licences, with credit. Maps come from Natural Earth.
- Synthetic voice disclosed in every description.

## How it works
`kit/write.mjs` (story + script) → `kit/images.mjs` (pictures) → `kit/make.sh` (pronunciation QA, voice, map prep, timeline, score, Remotion render in `remotion/Studio.tsx`, loudness) → `tools/upload.mjs` (YouTube).
Run locally: `bash tools/run.sh short --no-upload`.

## Secrets (GitHub → Settings → Secrets → Actions)
`GEMINI_API_KEY`, `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`, `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`. Never commit keys.

## Licences
Code: MIT. Fonts: Inter, JetBrains Mono, Unbounded, Anton (SIL OFL) and Tinos (Apache 2.0); see `kit/fonts`. Natural Earth: public domain. us-atlas: ISC. Pronunciation data: see `kit/qa/pronounce-data/LICENSE`. Kokoro-82M: Apache 2.0.
