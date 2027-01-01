# Élan

A French-first home training web app for adults 40 and up, with English and right-to-left Arabic interfaces. French, English and Arabic coaching are selected independently. The [engineering plan](docs/plan.md) explains the architecture and technology choices.

## Start locally

Use Node 22.12+ and npm. Development and tests also ran on Node 20.19.6. Run from the project directory.

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The installation copies MediaPipe’s WebAssembly runtime and downloads Google's Pose Landmarker Lite model into public/pose. If interrupted, rerun `npm run model`. Your browser loads both from this app. No provider credentials are required to use a private guest profile, training, progress, camera tracking or exercise recordings.

Try **Tester la caméra** from the home screen. See the [camera guide, validation results and cost estimate](docs/camera.md).

1. Open the profile icon or **Mon programme**. In step one, the optional gender choice controls the home photo. Profiles without a choice keep the original photo. Age is optional. Review the starter schedule of three 15-minute sessions per week and the chair, wall and dumbbells. Select seated-only exercises in step three if preferred. Confirm limitations before exercising. Select your dumbbells or use the slider to add a custom weight. Custom equipment is inventoried and can be referenced by future catalog entries.
2. Review **Entraînement**. Edit each day, select exercises, or open a single demonstration in the library. **Commencer** opens the first exercise. The initial warm-up is manual. For the camera, follow the front or side instruction, keep one person visible and hold the initial position. Adjust sensitivity in the movement preferences. Tracking is experimental. Use manual controls when unsure.
3. Save completed sets and rate effort. The plan reduces work after significant fatigue, discomfort, difficult or uncertain feedback. Two easy sessions with sufficient completed reps can add repetitions. The planner never assigns a heavier weight. Stop for concerning symptoms and follow the on-screen guidance. This is a wellness tool. For individual medical needs consult a qualified professional. Safety references include [NHS chest pain](https://www.nhs.uk/conditions/chest-pain/) and [dizziness](https://www.nhs.uk/symptoms/dizziness/).
4. At the target count the camera ends the set. Tap **Fin de série** to finish early. Correct the result with − or +, then tap **Démarrer la série suivante** when ready. The timer never starts a set. **Exercice suivant** opens the next demonstration.
5. Tap **Terminer la séance** to review. Choose **Revenir à la séance** to continue or **Enregistrer la séance** to open the saved day in **Entraînement**. The day lists actual sets, reps, timed holds and loads separately from the plan. The camera test is for setup only. It never writes to the training log.
6. The profile includes voice settings, text size, history reset and account deletion. On shared devices, sign out after use. Guest access is tied to a 90-day browser cookie. Clearing that cookie loses guest access. Use separate browser profiles for guests.

## Personal training plan

Open **Bilan musculaire** on the home screen. Record a comfortable number of reps and effort for each compatible movement. You can pause, resume or skip an exercise. Review the week and tap **Activer mon programme** to apply it. See [training notes](docs/training.md).

## Home screen shortcut

Share [the Élan install page](https://elan-training-40.vercel.app/install) and open it in the phone browser. Follow the install prompt or the steps shown for Safari or Chrome. Launch from the icon to open the web app in its own window. Account access and saving require a connection. The first sign-in needs approval.

## Free mode

Keep `ENABLE_PAID_AI` unset or false. Production defaults to free mode, even if a key exists. Users can ask the local guide about an exercise, camera setup, or a full session. It matches phrases in French, English and Arabic, filters the catalogue through profile restrictions, and suggests a session for confirmation. It is a rule-based guide with limited follow-up support. The local guide does not send questions to a server.

See the [seven-day template, training references, weekly checks and coach access](docs/training.md).

## Family sharing

1. Sign in with Google using a different account for each person. On the viewer’s device choose **Famille → Suivre un proche**, enter a display name and choose **Créer un code**.
2. On the training device choose **Famille → Partager mes séances**, enter a name and the 12-character code, then check the name shown before approving. The name is chosen by the viewer. Exchange the code directly with someone you know.
3. Each code works once for 15 minutes. Creating another invalidates the previous code. Finish linking the first person before generating a code for the second.
4. The viewer can see whether a workout was logged today and open the 30 most recent sessions containing at least one rep or timed hold. Each row shows the date, workout duration, exercises, sets, reps or hold times and recorded loads. Dates use the calendar day recorded on the training device. An empty day means no qualifying session has been saved. The viewer cannot change those records or see the camera, profile, or feedback.
5. The dashboard refreshes every minute while visible and on return to the tab. Tap **Actualiser** for an immediate update. Either person can remove the link from **Famille**.

Only digests of the invitation codes are stored. Accepting a code consumes it in the transaction that creates the link. The server checks the signed-in account on every request and returns only the fields in the sharing schema.

## Connect services

### Vercel deployment

The production project is `elan-training-40` at https://elan-training-40.vercel.app. It uses the Neon Free database `elan-training-db` in Frankfurt. Vercel holds the production database variables. Local `.data` records are not uploaded or migrated. The local guide and exercise recordings run without a key. Paid services are disabled.

The Vercel function in `api/[route].ts` serves the shared Express API. Vite builds the frontend and the install script downloads the camera model. Camera inference runs on the user's device. Set `APP_ORIGIN` to `https://elan-training-40.vercel.app`. Google sign-in additionally needs sensitive production variables `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from a Google OAuth web client with the exact redirect URI `https://elan-training-40.vercel.app/api/callback`. Google consent and audience settings must be completed in the owner's Google Cloud project. Redeploy after changing environment variables.

Run `npm test`, `npm run build` and `node tests/production.mjs` before deployment. The browser suite tests an isolated database and simulated email. Production rejects unauthenticated requests to /api/state with HTTP 401.

### Sign-in approval

On Vercel, or with Google enabled in production, Élan requires approval for the first sign-in to each Google account. Later sign-ins open immediately and email a notice to the owner. For local testing copy .env.example to .env and restart Node. Register the exact local callback http://localhost:5173/api/callback and set APPROVAL_EMAIL to enable supervised mode in development. Store credentials only on the server.

- Set APPROVAL_EMAIL to the owner's inbox and RESEND_API_KEY to a [sending-only key](https://resend.com/docs/dashboard/api-keys/permissions). With the [default sender](https://resend.com/docs/guides/neon-integration), this inbox must match the Resend account. Redeploy after configuration. GOOGLE_ALLOWED_EMAILS optionally restricts applicants before review. No access is granted if email delivery fails.
- The owner receives the verified Google email address and a reference. Check both with the applicant and choose **Autoriser** or **Refuser**. Keep the link private. Anyone with the link can decide that request. It expires in 15 minutes. A separate HttpOnly browser cookie is required to complete the sign-in. Only digests of the two random tokens are stored. Opening a link alone grants no access.
- Keep the applicant's tab open while waiting. The account is created or restored only after approval. An accessible legacy guest cookie can carry a guest's history into a new account. Existing Google sessions last up to 90 days. Signing out or changing devices starts a new Google sign-in, which emails the owner without asking for approval again. If notification delivery fails, the approved user can still sign in. Signed-out users have no guest access in supervised mode. Older local guest-only development configurations remain available.
- Requests are limited to four per Google identity and 24 overall per 15 minutes. Expired records are removed when the next request arrives. Family sharing still requires separate consent.

- **Optional cloud features** are disabled by default. Keep ENABLE_PAID_AI unset or false for the free family setup. The training guide runs locally.
- **Voice** uses MP3 exercise explanations in the selected coaching language. Tap **Écouter les explications** if autoplay is blocked. The player pauses when the exercise begins. Live counts and other dynamic messages use available device voices. Text cues remain visible.
- **Costs** are zero for local inference. Optional paid calls, if enabled in the future, use the shared allowance described below. Keep hosting and database on their free plans. The allowance does not control charges outside this app, tax, exchange rates or provider account top-ups. No paid request is made by installation, startup or automated tests.

## Deploy

Build using `npm ci && npm run build` and run `npm start`. This is a long-lived Node application serving both React and /api. Set HOST to 0.0.0.0 inside a managed container, PORT to the assigned port, and APP_ORIGIN to the exact public HTTPS origin without a trailing slash. Add that origin plus /api/callback to Google's redirect allowlist. Terminate TLS at the hosting provider or reverse proxy and keep the development server private. Remote phone camera access requires HTTPS. The manifest and service worker support installation and cache compiled static assets. Account data still needs a connection.

Use a persistent volume at .data for a single Node process with PGlite. Keep .data outside the web root and never mount it in two processes concurrently. Alternatively supply DATABASE_URL for dedicated PostgreSQL with verified TLS, a private database and a role allowed to create tables and the restricted elan_reader role. If managed PostgreSQL forbids role creation, provision that NOLOGIN role and grant membership with admin option before startup. See [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html). Back up the database according to your retention policy. The app does not delete independent backups.

Sessions store a token digest, owner and expiry. Account reads, edits and deletion set a transaction-local owner and use a restricted role. The API validates request bodies and checks account ID and revision. Signed-in devices refresh when refocused or every 45 seconds outside dialogs. Concurrent changes trigger a conflict instead of overwriting records. Completed sets can be recovered for review in the same tab after reload. Closing a tab can lose unfinished work. Private histories are stored as versioned JSON documents. Keep the 5 MB request ceiling and small-pilot scope in mind.

## Verification

```sh
npm test
npm run build
npx playwright install chromium
node tests/production.mjs
```

The production harness starts a temporary in-memory database and loopback servers on ports 5192, 5193 and 5196. It does not use real accounts or provider keys. BROWSER_MODULE optionally points to a compatible serverless Chromium launcher. The Linux test environment used @sparticuz/chromium 131. Tests cover counting phases, confidence loss, exercise filters, feedback, sharing and revocation, playback without speech synthesis, speech event ordering, API authorization, persistence, browser workflows, RTL and camera fallback. Test-only photos from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) are covered by the [project license](docs/exercise-license.txt). No test input is used by the app. The original 3D demonstrations use articulated models. The two home portraits are AI-generated.

### Exercise demonstrations

Each of the 53 activities opens with three short captions in the selected interface language. Watch the demo before turning on the camera. Tap the picture in the library or enlarge it during the introduction. Slow motion, pause and replay are independent of the recorded instructions. Reduced-motion mode waits for Play. Where available, the seated and dumbbell choices change the demonstration.

The app loads one 48-frame WebP sheet for the active demonstration. The library uses small still images. No renderer or video service is needed on the phone. The 72 variants ship under `public/demo`. To regenerate them locally with a C++17 compiler and the existing npm development dependencies, run `node scripts/demo/build.mjs`, or pass one variant such as `curl-seat-load`. Use `--proof` for contact sheets. The renderer uses joint rotations, two-bone inverse kinematics and fixed contact points. The demonstrations illustrate movement and do not assess the viewer's form.

The inference tests show one curl from repeated real photographs and one lateral raise from a controlled browser video stream. The curl test exercises the model and counter directly and bypasses the production orientation filter. A 48-frame headless CPU test measured about 34 ms median and 39 ms p95 inference time in this environment. This is a fixture measurement. Real accuracy, latency and pronunciation remain unverified. Nineteen experimental rep-counted exercises use joint angles and, for selected exercises, relative wrist, hip or ankle displacement. Visibility and rough camera orientation gate the count. The overlay highlights the measured joints on the live skeleton. The amber reference diagram turns green at the detected starting pose and blue during movement. The check is limited to the visible landmarks and requested view. No clinical form, injury, pain or joint-load assessment is inferred.

### Before public rollout

- Test two Google users, denied consent, sign-out, deletion and a second device against the configured HTTPS host. Verify one user's journal is invisible to the other.
- On actual iOS Safari, Android Chrome and desktop webcams, record manual reference counts for each exercise at different speeds, camera angles, ranges and lighting. Test interruption, occlusion, multiple people and returning to the tab. Measure missed and extra counts and p50/p95 latency. Keep tracking experimental until those checks pass.
- Check the recorded explanations and live announcements on both phones, including muted, interrupted and blocked playback.

## Audio credits

Exercise names and instructions from `src/library.ts` and `src/more.ts` were rendered offline using [Piper](https://github.com/rhasspy/piper) and the [Piper voices collection](https://huggingface.co/rhasspy/piper-voices). The French [SIWIS voice](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/fr/fr_FR/siwis/medium) is based on the [SIWIS French Speech Synthesis Database](https://datashare.is.ed.ac.uk/handle/10283/2353) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The other voices are [US English Lessac](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/lessac/medium) and [Jordanian Arabic Kareem](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/ar/ar_JO/kareem/medium). The generated clips were loudness normalized and converted to mono 24 kHz MP3. Only the rendered recordings ship to the browser. Regenerate the matching clip whenever the corresponding exercise text changes.



## Guided library and assistant

The library now has 53 activities covering chest, thighs, biceps, triceps, shoulders, hamstrings, back, glutes and gentle mobility. Training → Exercises includes a muscle filter. Each exercise opens an explanation and schematic demonstration, a replayable spoken explanation, optional load selection where supported, then an explicit camera or manual start. The app includes 53 recordings in each of French, English and Arabic. Paid cloud speech is disabled for this budget.

New camera configurations cover floor push-ups, supported triceps kickbacks, shoulder presses, standing hamstring curls, hip hinges, supported rows and bridges. These count angle-based movement cycles and are experimental. A passing synthetic landmark test does not establish accuracy on people. The user has tested curls on a phone. Validate the new exercises against manual counts before relying on them. Supported hanging is an explicitly selected timed exercise with feet supported. Visibility gates its clock, but the camera cannot verify a hang, grip, equipment security or body loading. Timed sets store seconds separately from repetitions.

The optional cloud assistant uses the server-side OpenAI Responses API and an eligible exercise list. Users consent before messages and available exercise instructions are sent. The assistant can explain movements and propose exercises. Starting or saving a proposal requires a user action. The server validates exercise IDs against the current profile. No camera footage is sent to the chat provider. Conversations remain in the current dialog and are not written to the application database. The provider request uses `store: false`, which does not override the provider's own abuse-monitoring retention policy.

The optional provider requires ENABLE_PAID_AI=true, a server-side OPENAI_API_KEY and Google sign-in. Review provider rates and the reservation logic in server/budget.ts before enabling it. This deployment keeps it disabled.

Exercise guidance was checked against the [NHS strength exercises](https://www.nhs.uk/live-well/exercise/strength-exercises/) and [ACE exercise library](https://www.acefitness.org/resources/everyone/exercise-library/). Instructions and diagrams are original. These references do not validate the app's computer vision. OpenAI request formatting follows [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs).
# Elan
