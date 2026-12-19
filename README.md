# JavaDSA Forge

[Open JavaDSA Forge](https://chakradhara-02.github.io/JavaDSA-Forge/) on your phone or scan this QR code.

<img alt="Install JavaDSA Forge" src="./install-qr.png" width="190">

- Android Chrome users can tap **Install app** or open the browser menu and choose Install.
- On iPhone, open Safari, tap **Share**, choose **Add to Home Screen**, and tap **Add**.

The GitHub Pages edition includes the roadmap, saved progress, in-app alarms and offline study. Progress stays in the current browser or installed app. YouTube and external exercises require internet. GitHub Pages cannot run the push server, so keep the app open for reminders. The full local build below includes Web Push.

To update the static edition, run `npm ci`, `npm run build:pages` and `npm run test:pages`, then commit the refreshed docs directory alongside the source. Pages serves main /docs.

## Phase 2 · Scheduled reminders

### Run the complete app

Use Node 24.13+ and npm 11 from this directory. Keep the Node process running for closed-tab reminders.

```sh
npm ci
npm run vapid
npm run build
npm start
```

Open http://127.0.0.1:3187/schedule. The same Express process serves the production app and reminder API. Open the app online once, then use the browser's Install app or Add to Home Screen option if available. The production service worker caches the learning material. YouTube, problem sites and push delivery require network access.

For development, run `npm run server` and `npm run dev` in separate terminals. Visit http://127.0.0.1:5177. Development registers the push worker without the offline cache. You can also run `npm run preview` after building, alongside the server. A preview started with the Phase 1 configuration needs a restart for the new proxy. Use the same origin consistently. Local data is separate for each host, port, browser and device. Clearing site data erases local progress.

### Configure reminders

1. On first visit, choose Enable notifications or Not now. The app requests browser permission only after the explicit click. You can revisit this in Schedule. If blocked, change site notification permission in your browser.
2. Turn on Weekly plan, choose one or more days and set up to 12 distinct daily slots. Adjust the planned session length from 5 to 240 minutes. Save the schedule. The initial 06:00 and 20:00 examples are off until you opt in. The session length is a target. Focus timers belong to Phase 3.
3. Select Test notification. With a synced subscription this requests a real test push. Otherwise it previews an in-app alert and chime. Test closed-tab delivery by scheduling a slot a few minutes ahead, saving, closing the tab and leaving the server running.
4. Start studying opens the current topic and stops that slot's reminders. This does not award completion. Snoozing is limited to two five-minute waits per slot, even after reload. The remaining escalation times stay anchored to the original slot. A snooze that overlaps a scheduled alert replaces it. Close or ignore a notification to leave escalation active. Action buttons vary by platform. Opening the notification body takes you to the schedule.
5. Pause and save your weekly plan to suspend reminders, or turn off Web Push to retain in-app alerts only. Disconnect push before clearing site data. The schedule follows the time zone you saved. A zone change offers a switch. Nonexistent spring-forward times are skipped and repeated local times fire once.

The browser displays the latest outstanding alert, with a sound after user interaction if permitted. While push is enabled the app gives push a 12-second head start before sounding a fallback. The server checks due times every ten seconds, including on startup. It sends at T+0, T+5, T+15 and T+30 minutes with a two-minute catch-up window, a 90-second transport TTL and persisted deduplication. The last prompt stays actionable in the app for 15 minutes. Offline edits are queued locally and retried on reconnect or while the app is open. Pending changes must reach the server before closed-tab scheduling is reliable.

### Server and privacy

`npm run vapid` creates a VAPID key pair if missing and preserves existing keys. The server also creates it on first startup. By default, keys and SQLite reminder state are in the operating system user's home directory under .javadsa-forge, outside the web root. Keep this directory private and persistent. An optional local .env file can set:

```dotenv
PORT=3187
VAPID_SUBJECT=mailto:you@example.org
# FORGE_DATA_DIR=/absolute/private/directory
# VAPID_PUBLIC_KEY=your-base64url-public-key
# VAPID_PRIVATE_KEY=your-base64url-private-key
```

Use a real contact address for deployment. Supply both key values or neither. If keys change, turn push off and re-enable it. Only the public key goes to the client. The front-end proxies expect port 3187. Run one backend process per data directory.

No sign-in is required. Opting into push stores a random browser identifier, push subscription, time zone, schedule and reminder actions on the server. Study answers and code stay in IndexedDB. Client revisions prevent stale updates from replacing newer ones. Expired subscriptions are removed on a 404 or 410. This is a single-user loopback deployment. Do not expose the unauthenticated API to the public internet. A remote deployment would need HTTPS, access controls and a continuously available host. Localhost on a phone refers to the phone, not the computer.

Browsers and operating systems can delay or mute delivery. If the computer hosting this server sleeps, the scheduler stops until it wakes. In-app fallback needs an open tab. A browser cannot force study or block other apps.

### Checks

```sh
npm test
npm run build
npm start
```

In a second PowerShell terminal, with Chrome installed, run:

```powershell
$env:BASE_URL='http://127.0.0.1:3187'
$env:OFFLINE='true'
npm run smoke
npm run test:reminders
```

Set CHANNEL to msedge to try Microsoft Edge. The reminder browser tests use an isolated profile, a simulated clock, a mock subscription and a synthetic service worker push. The API test runs against in-memory SQLite with a fake delivery adapter. These checks do not prove delivery through a real push provider.

## Phase 1 · Learning path



## Working through topics

Search, filter, bookmark or open any topic. Read the three note levels, try the Java examples and tick each reviewed level. Examples are snippets and may require a surrounding class, method, inputs and Java standard library imports. Practice links open externally. Paste a solution URL or code to record a solve. Evidence is self-reported and never executed. Retake the five-question quiz as needed. The best score persists.

The sample roadmap shows Done with 90% coverage of the selected video, all three note levels checked, one saved solution and a quiz score of at least 80%. One solution is the provisional sample target. There are no timed sessions or enforced weekly locks in this phase. The schema supports an explicit locked flag to preview an inaccessible topic.

Playback uses the YouTube IFrame API. While playing in a visible tab, the app measures changes in media time against elapsed time and playback speed. It stores the union of accepted intervals, discarding jumps, long sampling gaps and duplicate coverage. Switching sources preserves separate coverage. Watching on youtube.com cannot update this app. This is a client-side estimate, not tamper-proof proof of attention.

Video settings are available from the top bar. Switch sources, paste a replacement HTTPS video URL, or return to the primary. Reporting a broken video flags it locally. It does not send a message. Custom and reported videos display a Verify link badge.

## Data and architecture

- data/curriculum.json contains six Java Core+ topics and four DSA examples. Each entry has primary video metadata at the top level, a backup object, layered notes, five practice problems and five quiz questions. Answer indexes are zero-based. Keep topic IDs stable. Add topics by updating this file and running the tests.
- src/lib/course.ts validates data with Zod. src/lib/state.ts contains the Zustand store, Dexie database and topic checklist. src/lib/watch.ts holds playback interval logic.
- src/components contains the React roadmap, topic views, artwork and player. Styling uses Tailwind and custom CSS with locally bundled fonts.
- src/sw.js and scripts/offline.mjs implement the offline production build.

Video metadata was checked against [YouTube oEmbed](https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=BSVKUk58K6U&format=json). Problem URLs, names and difficulties were matched to the [Doocs problem index](https://github.com/doocs/leetcode/tree/main/solution). A verified flag records a metadata or catalog match. Embedding rights, regional availability and future reachability can change. The notes, tasks and quiz questions are original study material. Practice links for Java Core+ apply the concepts through algorithm exercises.

- src/reminders contains the shared recurrence rules, schedule UI, Dexie state and push worker. server contains the Express API, key setup and cron dispatcher.

## Delivery boundary

Phase 2 ends here. Strict focus, streaks, debt, contracts and weekly gates belong to Phase 3. Analytics and polish follow in Phase 4.
