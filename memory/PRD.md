# Zenith — Product Requirements

**Tagline:** An AI-powered daily journal & mood tracker.

## What it does
- User writes a free-form journal entry. Zenith sends the text to Claude Sonnet 4.5 (`claude-sonnet-4-5-20250929`) via the Emergent universal key.
- Claude returns a strict JSON object: `mood` (one of joyful / content / neutral / anxious / sad / angry), `mood_score` (1-10), 2-3 sentence empathetic `insight`, and a short `affirmation`.
- The entry + analysis is stored in MongoDB.
- A mood calendar heatmap, streak counters, mood distribution, and an AI-generated weekly reflection round out the experience.

## Screens
| Screen | Path | Highlights |
| --- | --- | --- |
| Today | `/(tabs)/index.tsx` | Greeting, streak chips, today's mood card OR call-to-write, recent entries list, floating + button. |
| Journal | `/(tabs)/journal.tsx` | All entries with horizontal mood filter chips and per-entry cards. |
| Insights | `/(tabs)/insights.tsx` | Streak stats, calendar heatmap, mood distribution bars, AI weekly reflection. |
| Composer | `/composer.tsx` (modal) | Full-screen writer with rotating prompt, sticky save bar using `react-native-keyboard-controller`. |
| Entry detail | `/entry/[id].tsx` | Full text, mood + score badges, Zenith's reflection card, affirmation card, delete. |

## Backend (FastAPI)
| Verb | Path | Purpose |
| --- | --- | --- |
| POST | `/api/journal/entries` | Create entry, analyse with Claude, return entry + analysis. |
| GET | `/api/journal/entries` | List entries newest-first. |
| GET | `/api/journal/entries/{id}` | Single entry. |
| DELETE | `/api/journal/entries/{id}` | Remove. |
| GET | `/api/insights/stats` | total_entries, current_streak, longest_streak, mood distribution, day-keyed calendar. |
| GET | `/api/insights/weekly` | Claude-generated headline + themes + suggestion across last 7 days. |

## Storage
- MongoDB collection `journal_entries`. Documents store `id` (uuid), `text`, `created_at` (ISO UTC), `date` (YYYY-MM-DD UTC), `analysis` subdocument.
- `_id` is excluded from all responses.

## Integrations
- `emergentintegrations.llm.chat.LlmChat` with provider `anthropic` and model `claude-sonnet-4-5-20250929`. EMERGENT_LLM_KEY lives in `/app/backend/.env`.

## Notable UX details
- Mood color palette pulled from `/app/design_guidelines.json`.
- Bottom tab bar respects safe area insets.
- Composer uses `KeyboardAwareScrollView` + `KeyboardStickyView` for a frictionless writing experience.
- Filter chip row in Journal is a single horizontal scroller (per spec).
