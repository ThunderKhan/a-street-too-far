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

### Optional local phone controls

A rider can steer from a phone. In **A friend** play, the resident can send a clue without reaching over the rider. Both watch the same computer. Either player can keep using the keyboard.

Use Node 24 and a separate, clean [Controller+ SDK](https://github.com/controller-plus/sdk) v0.40.4 checkout. After the regular `npm ci`, run these commands from the game directory:

```sh
git clone --depth 1 --branch v0.40.4 https://github.com/controller-plus/sdk.git ../sdk
git -C ../sdk rev-parse HEAD
# Expect 6576f93d770b32155411834ddc157269d927481c
npm ci --prefix ../sdk --omit=dev --ignore-scripts --no-audit --no-fund
npm run build:phones
node scripts/phones.mjs ../sdk 192.168.1.20
```

Replace the example IP with the computer's private IPv4 address on trusted Wi-Fi. Omit it for testing on the same computer only. Open `http://127.0.0.1:49509/` on the computer. This local preview serves `dist/phones` with the usual same-origin customer handler. Keep the server running.

1. Select **Phone controls**, then **Connect**. Scan the code on the computer with each phone's camera. Open the link in the browser and skip the name. No app or account is needed. This local host issues QR invitations only.
2. Choose **P1 Rider** or **P2 Resident** on each phone. Match the number and colour with the computer. Tap **Done**. Pick **Solo ride** or **Ride together** on P1. With a keyboard rider, use **Start shift → A friend → Share one screen → Ride with a friend**. Joining never changes the shift.
3. Drag the wheel and slide the pedals. Hold − to reverse or + for the handbrake. Use **Interact** to collect or deliver. **Call** numbers the quick questions in screen order. **Select** opens tools including recovery. **Start** pauses. After pickup in shared play, P2 can send a landmark, facade, street detail or wave.
4. Reopen **Phone controls** from pause or the receipt. A dropped phone has five minutes to return in the same tab. **Remove** releases its seat and changes the QR. **Disconnect all**, returning to the hub or closing the game ends pairing. Stop the preview with Ctrl+C.

Only **Connect** loads the local SDK host module (`/sdk/src/relay-host.mjs`) and requests a room from the loopback preview. The SDK's Node `ControllerHost` serves the browser controller at `/join` and relays controls through `/ws` on the chosen address, port 49510. HTTP and WebSockets on that network are unencrypted. Keep invitations private. The local host handles session IDs, optional names, connection status, inputs and per-seat control screens. Clues are selected by number. No address, conversation, answer or score is sent to phones. There is no public relay, peer negotiation or usage reporting. The phone server supplies an empty telemetry module. The separate live AI choice is unchanged.

The SDK stays in its checkout under the [Controller+ SDK Integration License 0.1](https://github.com/controller-plus/sdk/blob/6576f93d770b32155411834ddc157269d927481c/LICENSE.md), also served at `/sdk/LICENSE.md`. Keep its notices with any copies. For regular play or the portable export use `npm run build` as above. Neither needs the SDK.
