# FloodCommons

**Early prototype. Synthetic data only.**

FloodCommons is an offline-first tool for comparing flood-adaptation options for a house. It is being designed for Ago-Egun, a Lagos waterfront community, where advice about flooding can be scattered and costly, and where households should control their own information.

It is for residents, community builders and field workers. It supports decisions. It does not certify that a building is safe or structurally sound, and it does not predict floods. See [SAFETY.md](SAFETY.md).

> DEMO VALUES - NOT ENGINEERING GUIDANCE. Rules not yet reviewed by a qualified professional.

**Try it:** https://floodcommons.vercel.app (same app on [GitHub Pages](https://glorious21.github.io/floodcommons/))

## What works today
- Landing page with a 3D sample house. Raising the water runs the real rules.
- Step-by-step assessment with consent first. Without consent, nothing is saved or evaluated.
- Rules engine that reads its rules and limits from `rules/adaptation-rules.yaml`.
- Results showing each rule's id, reason, assumptions, caution and review status.
- Professional referral, missing-information and no-flooding results.
- Report download as an HTML file.
- Saved records on the device, with sharing levels, correction and deletion.
- Use without internet after the first visit.
- Optional assistant, on a computer running [Ollama](https://ollama.com). It suggests form answers from a field note, and a person approves each one. It also finds the rule a question is about and shows that rule's own text.

## What does not work yet
- The assistant is not available on a phone or without the local setup below. It makes mistakes: see the [test results](docs/assistant-evaluation.md).
- No rule has been reviewed by a qualified professional. The guidance has not been validated for Lagos waterfront construction.
- The project's own 7 reference cases have not been run, because their data file has not been received. `data/synthetic-assessments.json` covers the same 7 situations with stand-in numbers chosen by the developers.
- The sharing levels are a demonstration. Nothing is shared, and the community governance roles are proposed and do not exist yet. See [GOVERNANCE.md](GOVERNANCE.md).
- Records are not encrypted and stay in one browser. Clearing browser data deletes them.

## Run it
Needs Node.js 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. To try offline use, run `npm run build` and then `npm run preview`.

## Run the assistant
1. Install Ollama, then run `ollama pull qwen3:4b`.
2. Run `npm run dev` and open **Assistant**. It connects by itself on `localhost`.

Notes and questions go only to the model on the same computer. No cloud AI service is used. The rules engine decides which options appear, and the assistant cannot change that.

## Test it
```
npm test                        # rules engine and assistant checks
npm run test:e2e                # whole app, in Microsoft Edge
npm run assistant:test -- test  # the real local model, on 40 notes and 30 questions
```

Set `BROWSER_CHANNEL=chrome` to use Chrome for the browser tests.

## Where things are
| Path | Contents |
|---|---|
| `rules/` | Adaptation rules and demo limits |
| `src/engine/` | Rules engine, separate from the screens |
| `src/app/` | Screens, storage and report |
| `assistant/` | Instructions to the model, checks on its replies, and the evaluation script |
| `data/` | Invented notes, questions and assessments |
| `docs/` | Assistant test plan and results |
| `schema/` | Definition of a valid assessment |
| `tests/` | Engine and browser tests |

## Licence
Code: MIT, see [LICENSE](LICENSE). Documentation: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
