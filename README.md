# ProspectorAI

Finds local businesses that don't have a website and drafts a personalised outreach email to each one.

## What it does

ProspectorAI takes a location and business type, searches for matching
businesses, and filters down to the ones with no web presence. For each of
those, it generates an outreach email tailored to that specific business,
turning what is normally manual research and copywriting into a single
automated run.

The flow is three stages:
1. **Prospecting** — query the Google Places API for businesses matching the
   search criteria.
2. **Filtering** — keep only businesses with no website listed.
3. **Generation** — pass each remaining business to the Claude API to write a
   personalised outreach email.

## Stack

- TypeScript / Node.js
- Google Places API (business search)
- Claude API (email generation)

## Setup

```bash
# clone and install
git clone https://github.com/Rondiggitydawg/ProspectorAI.git
cd ProspectorAI
npm install
```

Set the required API keys:

```bash
# [PLACEHOLDER: confirm exact env var names from your code]
GOOGLE_PLACES_API_KEY=your_key_here
ANTHROPIC_API_KEY=your_key_here
```

Run it:

```bash
# [PLACEHOLDER: replace with the actual command, e.g. npm start / npx ts-node src/index.ts]
npm start
```

## Notes

- [PLACEHOLDER: optional — one line on a limitation or something you'd improve,
  e.g. "Filtering relies on the website field in Places data, so businesses
  with a social-only presence may slip through." Only keep this if it's true.]
