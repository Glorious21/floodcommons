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

## What does not work yet
- **The AI assistant is not built**, so there are no evaluation results.
- No rule has been reviewed by a qualified professional. The guidance has not been validated for Lagos waterfront construction.
- The project's 7 reference cases have not been run, because their data file has not been received. Our tests cover the same 7 situations with our own made-up numbers.
- The sharing levels are a demonstration. Nothing is shared, and the community governance roles are proposed and do not exist yet.
- Records are not encrypted and stay in one browser. Clearing browser data deletes them.

## Run it
Needs Node.js 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. To try offline use, run `npm run build` and then `npm run preview`.

## Test it
```
npm test            # rules engine
npm run test:e2e    # whole app, in Microsoft Edge
```

Set `BROWSER_CHANNEL=chrome` to use Chrome for the browser tests.

## Where things are
| Path | Contents |
|---|---|
| `rules/` | Adaptation rules and demo limits |
| `src/engine/` | Rules engine, separate from the screens |
| `src/app/` | Screens, storage and report |
| `schema/` | Definition of a valid assessment |
| `tests/` | Engine and browser tests |

## Licence
Code: MIT, see [LICENSE](LICENSE). Documentation: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
