# PyTrace

PyTrace is a focused Python output-prediction game inspired by chess puzzle rush and puzzle battle.

## Modes

- **Battle:** two players, one shared progression, three minutes, three mistakes.
- **5-Minute Rush:** solve as many as possible before time expires.
- **Survival:** no clock; the run ends after three mistakes.

Problems are read from `data/problems.json`. The bank contains 100 verified Python 3 snippets across five divisions. Answers stay server-side and are validated by the API or realtime match service.

## Run

Node.js 22.13 or newer is required.

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Validate

```bash
npm test
```

With the development server running, the realtime room flow can also be checked with:

```bash
npm run test:realtime
```

To regenerate the JSON bank after editing the source definitions:

```bash
node scripts/generate-problems.mjs
```
