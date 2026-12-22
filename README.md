# A STREET TOO FAR

**The pin got you to the street. Which blue gate is theirs?** A browser game about the last few metres of a delivery. Ride through a neighborhood of lookalike entrances, ask what the resident can actually see, and compare your route with the road reference after the handoff.

## Play locally

Use Node.js 24 and npm. In the project directory:

```sh
npm ci
npm run dev
```

Open the localhost address printed by Vite. Don't double-click the source `index.html`. You can play without an account, a database or a provider key. For the production client, run `npm run build`, then `npm run preview`. Run the repeatable checks with `npm test`.

## The two sides of the call

- **Rider:** start a shift, collect at the depot, compare landmarks and deliver. Use WASD/arrows to drive, E to interact, Q for the phone, M for the map, V to cycle cameras (Z chase, X first person, B overhead), Space to brake, R to recover and Escape for the menu. The receipt compares the actual ride with the legal road reference.
- **Resident:** give a courier useful observations about your entrance, correct a wrong turn and receive your delivery.
- **Play together:** two people can share a keyboard. The rider drives normally; the resident can choose a specific clue with 1–3 or step outside and wave with 4. This is local, simultaneous play. A challenge link is for replaying a friend's puzzle asynchronously, not for joining a live internet lobby.

## Customer AI

The browser sends game observations to a **same-origin** `/api/customer` handler. With no usable provider, the game runs its labeled local simulation. Static hosting alone does not supply a live provider.

To opt into a provider, configure the chosen server-side `GEMINI_API_KEY` or `GROQ_API_KEY` and its model as described in `.env.example`. Do not use `VITE_` for a secret or put a real key in the repository. Provider quotas and charges are controlled by your provider. Testing on a real account is a separate, explicit step. The public share URL never needs a key.

See the [design index](docs/01.INDEX.MD), [implementation update](docs/15.BUILD-NOTES.MD), [release QA](docs/06.QA.MD) and [submission checklist](docs/14.DEPLOYMENT.MD). This branch is not itself a hosted game.

### Local verification and public hosting

The checked-in Vite adapter serves the same-origin customer API for both local development and preview. In a public serverless deployment use the handler under `api/` and enforce the deployment-wide budget in `.env.example`. A configured credential alone is not proof that a live clue was returned. For production, configure a shared quota or an actual provider-side hard spending limit; do not label a serverless host single-instance.

`npm test` runs offline checks. Browser acceptance requires Chromium: install via `npx playwright install chromium` and use the browser scripts in `package.json`. All tests use fictional addresses; a successful local or mocked turn is not a real provider test. See [resource references](docs/RESOURCE_INDEX.md) and [third-party development skill licenses](.agents/skills/SOURCE.md).

For the live-provider rehearsal, see [Live clues: configuration and proof](docs/16.LIVE-CLUES.MD). Art sources are listed in [the asset credits](docs/ART-CREDITS.md).

### Hosted Groq checks

In the Vercel project, set server environment variables for the intended deployment and redeploy.

- Set `CUSTOMER_AI_PROVIDER=groq`, `GROQ_API_KEY` and `GROQ_MODEL` (for example `openai/gpt-oss-20b` if available to your account).
- Set both Upstash REST values from `.env.example` and your daily call limit, or confirm an independently enforced provider hard cap as described there.
- Open `/api/customer`. Expect `configured: true`, `provider: "groq"` and `budgetConfigured: true`. These check configuration only. GET deliberately reports `live: false` and consumes no requests on the provider.
- Choose **Enable live AI clues** before a solo shift and ask a question by phone. Check the provider attribution on the reply. Local play and two-person keyboard play still work without credentials.

### Portable offline build

With Node 24, run `npm ci`, `npm run build`, then `node scripts/export-offline.mjs`.
Open `dist/A-Street-Too-Far.html` directly in a WebGL 2 browser. It includes the menu, textures, portraits and local clue logic. Use the hosted version for live clues and public challenge links.
