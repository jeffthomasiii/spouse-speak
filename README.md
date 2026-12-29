# Spouse Speak

**Same words. Happier marriages.**

Spouse Speak is a humorous, installable PWA for two people who love each other and somehow communicate in entirely different dialects.

A sender writes a natural message. Spouse Speak preserves the meaning and translates the delivery into the recipient's preferred communication style: short and direct, full-detail, romantic, or humor-forward.

## Phase 1

- Installable PWA shell and offline cache
- Responsive mobile-first interface
- Individual communication preferences for each spouse
- Adjustable parody level
- Two-way conversation model
- Original and translated message views
- Playful translation animation
- Local deterministic translation engine
- Built-in tea incident demo
- Local persistence
- No external services or API keys required

## Product principle

**Translate style, not truth.** Spouse Speak can shorten, expand, warm up, or playfully dramatize a message, but important plans, requests, times, and facts should not be intentionally changed.

## Run locally

Serve the repository over HTTP (for example, with a simple local web server) and open it in a browser. The service worker requires an HTTP origin.

## Architecture

Phase 1 intentionally uses plain HTML, CSS, and JavaScript. This keeps the PWA deployable on GitHub Pages with no build step. Translation logic lives separately in src/translator.js so a future AI-backed translator can replace or augment the local parody engine without rewriting the interface.

## Next phases

Phase 2 will focus on real couple pairing, authentication/data sync, a production translation service, message safety and meaning preservation, notifications, and a richer preference model.

> Spouse Speak is a parody communication tool, not relationship counseling, emergency communication, or evidence that your spouse can actually read your mind.


## Phase 2 pairing preview

Phase 2 introduces named spouse profiles and a six-digit pairing workflow. The current GitHub Pages implementation uses a local demo adapter so the UX and domain model can be tested without pretending that static hosting provides realtime cross-device messaging.

The backend contract is isolated in src/backend.js. Production work should replace that adapter with authenticated hosted storage while keeping the UI contract stable.

### Production backend responsibilities

- Authenticate each spouse as a distinct user.
- Redeem pairing codes exactly once and bind two users to a couple.
- Store original messages and recipient-specific translations.
- Synchronize conversations in realtime across devices.
- Keep AI/provider credentials server-side.
- Enforce authorization so only the paired couple can read its conversation.
- Support push notification subscriptions without exposing message data unnecessarily.


## Phase 3: original two-device backend foundation (historical)

Phase 3 adds an optional Supabase adapter while preserving the local demo fallback. Create a Supabase project, run supabase/schema.sql in its SQL editor, copy config.example.js to config.js, and provide the project URL and browser-safe publishable key.

The database schema uses authenticated users and row-level security. Only members of a couple can select that couple's messages, and message inserts must come from an authenticated member.

Realtime subscriptions update the chat when the paired spouse inserts a message. The app also supports a server-side translateEndpoint. If no endpoint is configured or it is unavailable, Spouse Speak falls back to the built-in parody translator.

**Never put a Supabase service_role key or AI provider API key in config.js.** AI credentials belong behind the server-side translation endpoint.


## Phase 4: original connected sign-in and pairing (historical)

When Supabase configuration is present, Spouse Speak switches from Demo mode to Connected mode. Each spouse signs in independently using a passwordless email magic link before creating or joining a six-digit couple code.

### Historical setup (use Phase 6 instructions below instead)

1. Create a free Supabase project.
2. Run `supabase/schema.sql` in the SQL Editor.
3. In the project Connect dialog, copy the project URL and **publishable key** into a local `config.js` based on `config.example.js`. Do not use a secret/service-role key in the PWA.
4. Under Authentication URL Configuration, set the Site URL to the deployed Spouse Speak URL and add `https://jeffthomasiii.github.io/spouse-speak/` as an allowed Redirect URL.
5. Ensure email authentication is enabled.
6. Deploy `config.js` with the static site. The publishable key is designed for public clients; the database is protected by the RLS policies in `supabase/schema.sql`.

The two spouses should use different email accounts. After both are authenticated, one creates the pairing code and the other joins it.


## Phase 5 — version 0.5.0: Translation Studio

The new Home / Translate / Chat / Profiles / More shell follows the approved illustrated mockups. Studio works without signing in and requires no paid AI or third-party translation API. Ten rule-based styles, four parody levels, seven custom traits, editable recipient profiles, demo chat and copy/share are available offline after the first successful load. The native share sheet depends on browser support; clipboard is the fallback. Original chat messages can always be revealed.

The local rule engine is deliberately conservative: it can compress the built-in tea example and remove some filler from arbitrary text, but will otherwise preserve message content and add labeled comic commentary rather than invent intent or commitments. It cannot understand arbitrary nuance like a language model. Review every result before sharing.

The optional connected preview is separate from the local demo. Phase 6 introduces server-controlled membership and recipient preference sync; actual hosted verification is still required. No hosted backend is configured by default. Do not use the connected preview for sensitive data until those checks are complete. Legacy preferences are migrated; prior paired messages remain in legacy storage rather than being copied into the demo.

For local testing, run `python3 -m http.server 8000` at the repo root, then open localhost:8000. Run `node --test tests/*.test.mjs` for dependency-free checks (Node 22+). After deployment, open More and verify Version 0.5.0. Test first-launch terms, guided tour, light/dark, both sample buttons, more styles, custom traits, copy/share, local Chat, original reveal, and offline restart after a successful online load. Browser installation and hosted pairing must be checked on actual devices.

Phase 5 uses a new app-specific cache and versioned entry modules. Existing installed clients should update at the next service worker activation; if still on an older version, close all Spouse Speak tabs and relaunch when online. No uninstall or data reset should be necessary.


## Phase 6 — version 0.6.0: connected couples chat

**No paid AI service.** Studio and local demo still work without sign-in, including offline after installation. Connected chat uses Supabase Auth, Postgres and Realtime. A configured project is required; no credentials or paid service are bundled. The pinned Supabase browser client is loaded from esm.sh only when connected mode is opened. The free plan is appropriate for a small personal test within its limits; inactive projects can pause. Do not upgrade or add paid services just to test the parody app.

### One-time setup (project owner)

1. At [Supabase Dashboard](https://supabase.com/dashboard), create a project on the **Free** plan (or use your existing Spouse Speak project).
2. Open SQL Editor. Run the complete [supabase/schema.sql](supabase/schema.sql) as the project owner. It is transactional and supports new projects and the older schema. It preserves existing messages. It stops if legacy accounts have multiple memberships or a couple has more than two members; explicitly resolve those cases before re-running. Old six-digit invites are invalidated; use Generate new invitation.
3. Copy the project's HTTPS URL (e.g. `https://YOUR-PROJECT.supabase.co`) and **publishable** key from Connect/Project settings. Copy [config.example.js](config.example.js) to `config.js` at the repository root and set only these two values. A legacy anon key is also accepted. **Never commit a service-role or secret key, database password, SMTP credentials, access token, or user password.** Deploy the browser-safe config through GitHub Pages.
4. In Authentication, enable Email/password authentication. For a personal two-phone test, create two separate users in Authentication > Users > Add user, assign different strong passwords privately, and mark each email confirmed (auto-confirm the individual test users in the admin interface). Do not disable confirmation globally. The accounts can then sign in directly without sending email. Disable public sign-ups and anonymous sign-ins if this is a private test, and use only your own authorized accounts. 
5. In Authentication URL Configuration, set Site URL and allowed redirect URL to `https://jeffthomasiii.github.io/spouse-speak/` (or your actual deployed URL). Optional magic links require a working email delivery configuration: the [default Supabase SMTP service](https://supabase.com/docs/guides/auth/auth-smtp) only sends to authorized team addresses and has tight limits. No need to invite your spouse to the project admin team or purchase email delivery for initial testing.
6. Ensure `messages`, `couple_members`, and `couples` are enabled in the `supabase_realtime` publication (the migration includes this). See [Realtime Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes).

### Couple workflow

- Each person opens Chat → Connect with spouse and signs in with their own account.
- Choose your receiving name, style, intensity and custom traits on the connected Chat screen (the Profiles tab is local demo only).
- One person creates a one-time 16-character invitation, valid for 24 hours. Share privately. The other person enters it and joins; never both create a pair. An unused invitation can be cancelled and recreated. If paired, the server restores membership after each sign-in, without relying on browser pairing IDs.
- Messages are previewed using the recipient's server-saved profile. A sender reviews the translation, then sends. Both devices can reveal the original. The server rejects a stale recipient preference revision; edit and preview again. Failed or uncertain sends preserve the review so retrying uses the same message ID. A send acknowledgment means the hosted database accepted it, not that the spouse read it.
- Realtime subscriptions update membership and chat; refresh on reconnect, visibility and every 30 seconds while foregrounded. Latest 100 messages are shown. An offline or unavailable backend does not silently turn connected messages into demo entries. The local demo can still be used separately.

### Privacy and limits

RLS restricts reads to couple members; authenticated RPCs enforce a single couple per account, one-time invitations, two members, sender identity and profile revision. No client table writes. The server stores both texts, so this is **not end-to-end encrypted**. The hosted project owner can access stored data. Do not use for sensitive, medical or emergency messages. Connected history is kept in memory, not in the demo's localStorage; the SDK retains the local auth session until sign-out. Resetting local demo data does not delete hosted data or sign out. There is no public self-registration screen, push notification, read receipt or self-service dissolution of an already paired couple in this phase; a project administrator must handle any such account/data changes. No server-side AI translation.

### Verification

Run `node --test tests/*.test.mjs` (Node 22+) for client, adapter, PWA and schema contract checks. These are not live database tests. For a real database integration check, create three **disposable** confirmed users in a test project and follow [supabase/verify_phase6.sql](supabase/verify_phase6.sql). It checks membership, consumed invites, outsider access, message ownership, retry deduplication and stale profiles under the authenticated role, then rolls back.

Two-phone acceptance test:
1. Both phones show Version 0.6.0 in More → About; verify Studio still works without a sign-in.
2. Sign in separately. Try cancellation of an unused invitation, then create and join a fresh invitation. Confirm the owner transitions to paired and no invitation remains.
3. Set the recipient's style to Executive Summary; send a message from the other account. Change to Rom-Com and send another; preview reflects the new style and original text is accessible.
4. Send the tea example and "Cool." in both directions. Verify no duplicates and no lost text.
5. Disconnect one device from the network; verify connected status is unavailable and no local demo fallback. Reconnect and refresh. Retry the same pending send if its status is uncertain.
6. Sign out and sign in again; verify the same pair/history returns. Sign in as an unrelated third test account and verify the couple is not visible.
7. Check actual handset experience, realtime delivery, offline studio and installed PWA update.

No project URL/key was present when this release was built; live integration and browser/device rendering are not yet verified.
