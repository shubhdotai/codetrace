# CodeTrace

CodeTrace is a focused output-prediction game for Python, JavaScript and C++.

## Game modes

- **Live Battle:** match with a player using the same language. Highest score wins after three minutes or three mistakes.
- **5-Minute Rush:** solve as many questions as possible before time expires.
- **Survival:** no clock; the run ends after three mistakes.

The 600 questions live in `data/problems.json`: 200 per language across five difficulty levels. A run draws 5, 6, 7 and 8 random questions from Levels 1–4, then uses the complete Level 5 pool. Questions cover language fundamentals, data structures and algorithms. Wrong answers appear in the end-of-run review.

No account is needed. A name and preferred language are stored only in the browser.

## Run locally

Node.js 22.13 or newer is required.

```bash
npm install
npm run dev
```
