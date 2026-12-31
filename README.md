# CISSP Prep Lab v3

Offline-first CISSP exam prep that runs in any modern browser on any platform (desktop, phone, tablet) and installs as a PWA.
Plain HTML + CSS + ES modules — **no build step, no dependencies**.

## Features
- **Mock exam** — 125 questions, 3-hour timer, weighted by real domain mix, flag-for-review, results only at the end
- **Practice** — domain/filter selection, instant feedback and explanations, live score
- **Quick domain test** — 10 questions in one tap
- **Hard bank, missed and unseen filters** — ★ mark questions; missed questions are tracked automatically
- **Key concepts** with search · **Acronyms** reference + flashcards (188)
- **Progress** — domain accuracy, score history, export/import/reset
- Dark mode, keyboard shortcuts (1–4 / A–D answer, ←/→ navigate, Enter next), accessible, responsive

## Run locally
ES modules and the service worker need http (not `file://`):
```bash
python3 -m http.server 8080   # then open http://localhost:8080
```

## Deploy on GitHub Pages
1. Push to a GitHub repo's `main` branch.
2. Settings → Pages → Source: **GitHub Actions**. The included workflow publishes the site.

## Project layout
```
index.html  manifest.webmanifest  sw.js
css/styles.css
js/{main,store,data,util}.js   js/views/{home,setup,quiz,concepts,acronyms,progress}.js
data/{questions,concepts,acronyms}.json
```
Progress is stored in `localStorage` only (key prefix `cpl.`). When you change any cached file, bump `VERSION` in `sw.js`.

## Adding questions
Append to `data/questions.json`:
`{ "id", "domain", "domainLabel", "text", "choices": [4], "correctIndex": 0-3, "hard": false, "explanation" }`
(`domain` is one of the keys in `js/data.js`.)
