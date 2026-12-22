# WittyMiles — Product Strategy & Spruce Catalog Playbook

> **Thesis:** Strava activity descriptions are the last unmonetized micro-blog for obsessed runners and cyclists. WittyMiles turns every silent *"Morning Run"* into a modular, genuinely funny, occasionally meaningful micro-artifact—without turning feeds into AI slop.

**Stack Reference**
- **Frontend:** React + ReactBits Pro on Cloudflare Workers Static Assets (`wittymiles.com`)
- **API:** Hono.js on Neon Functions (`api.wittymiles.com`)
- **Database:** Neon Postgres (`neondb`), colocated with Neon Functions
- **Pricing:** Free ($0, 7 core spruces + tasteful bottom watermark) · Pro ($8/year, 4-week (28-day) free trial, no credit card required)

---

## 1. Competitive Angle vs. Zesty Rides

Zesty Rides proved athletes *will* connect Strava to inject flair into descriptions. It also left obvious gaps: generic one-size-fits-all templates, limited humor range, thin personalization, and no serious modular architecture for daily rituals or non-comedy voices.

| Dimension | Zesty Rides (Incumbent Pattern) | WittyMiles Edge |
| :--- | :--- | :--- |
| **Humor Voice** | Safe, broad, repeatable activity quips | **Sharp modular humor** with explicit roast calibration (e.g., *"slower than a potato"*, coffee-stop policing, HR melodrama) |
| **Meaning & Daily Rituals** | Mostly stats + light banter | **Faith & wisdom daily packs** (Daily Bible Verse matched to endurance/joy, Daily Stoic Check-in, Gratitude Line) alongside comedy |
| **Composability** | Rigid preset-style appends | **Stackable Spruce Blocks**: drag, reorder, toggle per sport (`Run` vs `Ride` vs `Walk`), and preserve user-written notes above the block |
| **Sign-offs** | Locked branding or limited options | **Open custom sign-offs** on Pro (write anything—team slogan, race countdown, shameless club plug, Bible ref, inside joke) |
| **Architecture & Speed** | External/fragmented automation glue | **Colocated Hono.js on Neon Functions + Neon Postgres**: fast webhook ACK, single-hop transactional queue, zero cold-start thrash |
| **Viral Loop** | Passive word of mouth | **Witty, non-spammy bottom watermarks** + privacy-safe public share cards (`wittymiles.com/r/:id`) |

**Positioning One-Liner:** *Zesty Rides sprinkles confetti on your workout. WittyMiles gives it a writer's room, a stat nerd, and a chaplain.*

---

### Live Shipped Catalog (15 Modules: 7 Free + 8 Pro)

The active WittyMiles spruce engine currently ships **15 live modules** (7 Free + 8 Pro), powered by a **75+ animal speed roast library** with live multiplier math and deterministic or rerollable selection (`roastVariantSeed`):

| Tier | Module ID | Name | Highlight |
| :--- | :--- | :--- | :--- |
| `Free` | `speed_roast` | **Speed Roast** | 75+ animal speed comparison library (e.g. *"3.1x slower than an aardvark"*, *"40.5x faster than a giant tortoise"*) + interactive **Roll animal roast** seed cycling |
| `Free` | `daily_miles` | **Daily Miles** | Running total logged today across earlier + current activities |
| `Free` | `daily_active_goal` | **Daily Active Goal** | Distance or minutes daily goal progress bar (`profile.goals.dailyActiveMode`, `dailyDistanceTargetMeters`, `dailyMinutesTarget`) |
| `Free` | `yearly_goal` | **Yearly Goal** | Annual distance goal progress bar against `profile.goals.yearlyDistanceTargetMeters` |
| `Free` | `ytd_counter` | **YTD Counter** | Live year-to-date distance, elevation, and activity count snapshot |
| `Free` | `bible_verse` | **Daily Bible Verse** | Deterministic daily scripture of endurance, joy, and strength |
| `Free` | `calorie_translator` | **Calorie Translator** | Converts workout energy burn into tacos, donuts, or pizza slices |
| `Pro` | `ai_title_sprucer` | **Title Sprucer** | Upgrades plain Strava titles to match your tone |
| `Pro` | `elevation_reality_check` | **Elevation Check** | Converts climbing gain into stair flights and landmarks |
| `Pro` | `streak_and_ytd` | **Streak & YTD** | Active day streak + YTD target recap |
| `Pro` | `weather_excuse` | **Weather Excuse** | Meteorological alibi from temperature, wind, and sky conditions |
| `Pro` | `effort_verdict` | **Effort Verdict** | Heart-rate and moving-ratio verdict |
| `Pro` | `gear_nudge` | **Gear Nudge** | Shoe and bike rotation reminders |
| `Pro` | `daily_wisdom_packs` | **Wisdom Packs** | Stoic quotes, dad jokes, and endurance lore |
| `Pro` | `custom_signoff` | **Custom Sign-off** | Replaces the WittyMiles watermark with your own footer |

#### 75+ Animal Speed Roast Library

`speed_roast` benchmarks peak activity speed against **75+ real animals** spanning slow pokes to apex sprinters (giant tortoise, garden snail, sloth, aardvark, duck, domestic cat, greyhound, cheetah, and more). Each roll computes exact relative speed multipliers:
- Slower than benchmark: e.g. `"3.1x slower than an aardvark"`
- Faster than benchmark: e.g. `"40.5x faster than a giant tortoise"`
- Interactive **Roll animal roast** control in the live studio increments `roastVariantSeed` so athletes can cycle through fresh matchups immediately.

---

### Extended Product Roadmap Catalog (28 Concrete Modules)

Every spruce renders as a compact, plain-text-safe Strava line (Strava strips HTML). Users stack up to **3 spruces** on Free or **unlimited** on Pro, with optional tone presets (`Dry`, `Roasted`, `Wholesome`, `Unhinged`) where supported.

**Anatomy of a Managed Description**
```text
[User's own notes — NEVER touched or deleted]

───
[Spruce 1]
[Spruce 2]
[Spruce 3]
[Custom Sign-off (Pro)  |  Watermark link (Free)]
```

### A. Comedy & Roasts (6)

| Name | One-Line Sample Strava Output | Data Source Needed | Tier |
| :--- | :--- | :--- | :--- |
| **Speed Reality Check** | `Pace check: 3.1x slower than an aardvark, yet 40.5x faster than a giant tortoise.` | `average_speed` / `max_speed`, `type`, 75+ animal speed multiplier library | `Free` |
| **Gravity Tax** | `Climbed 412 m. Gravity charged full retail price; no receipt, no refunds.` | `total_elevation_gain`, `distance` | `Free` |
| **Coffee Stop Detector** | `Moving time: 1h 42m. Elapsed: 2h 19m. Bold of you to call 37 min of espresso "recovery."` | `moving_time`, `elapsed_time`, optional stop-cluster heuristic from streams | `Free` |
| **Kudos Begging Optimizer** | `Suffering index: 8.4/10. A humble kudos costs $0 and prevents another FTP monologue.` | `suffer_score` (if available), `moving_time`, `total_elevation_gain` | `Free` |
| **Segment Excuse Generator** | `Missed the PR by 4s. Blame filed under: rogue squirrel + aerodynamic beard drag.` | Activity segments (`segment_efforts`), PR delta, Open-Meteo wind (optional) | `Pro` |
| **Heart-Rate Drama Queen** | `Peak 194 bpm on a "zone 2 easy jog." Either you saw a bear or you lied to yourself.` | `max_heartrate`, `average_heartrate`, user HR zones / workout type | `Pro` |

### B. Daily Rituals & Meaning (5)

| Name | One-Line Sample Strava Output | Data Source Needed | Tier |
| :--- | :--- | :--- | :--- |
| **Daily Bible Verse** | `Daily Word: "Let us run with perseverance the race marked out for us." — Heb 12:1` | Curated local verse DB keyed by day-of-year + mood tag (`endurance`, `joy`, `rest`, `gratitude`) | `Free` |
| **Daily Stoic Check-in** | `Stoic rep: "No man is free who is not master of himself." — Epictetus. Still working on it.` | Curated public-domain Stoic quotes table in `neondb` | `Free` |
| **Dad Joke of the Day** | `Why don't runners eat tacos before a 10K? Because it's a recipe for a fast exit.` | Curated clean dad-joke table in `neondb` (sport-filtered) | `Free` |
| **On-This-Day Throwback** | `On this day in 2024: 8.1 km @ 5:42/km. Today you're 19s/km quicker. Past-you is impressed.` | Historical activities table in `neondb` (same month/day window ±2 days) | `Pro` |
| **Gratitude Line** | `Grateful today for two working knees, dry socks, and leaving the phone in a pocket.` | Rotating prompt bank + optional user-pinned custom line | `Free` |

### C. Stat Alchemy & Progression (6)

| Name | One-Line Sample Strava Output | Data Source Needed | Tier |
| :--- | :--- | :--- | :--- |
| **Miles-to-the-Day Bank** | `Day bank: 11.4 km added → 142.8 km this month (38% ahead of last month's you).` | Aggregated user activities in `neondb` (MTD / WTD / YTD) | `Free` |
| **Calorie-to-Snack Translator** | `Burned ~640 kcal = 2.6 glazed donuts (legally tax-exempt until 2 PM).` | `calories` (or MET estimate from `moving_time` + `distance`), snack unit table | `Free` |
| **Daily Active Goal** | `Daily active goal: 6.4 / 5.0 mi (128%) or 42 / 30 min (140%) complete.` | `profile.goals` (`dailyMode`: distance/minutes + target), daily totals | `Free` |
| **Yearly Goal** | `2026 Run Goal: [███████░░░] 712 / 1,000 km (71.2% · 14 days ahead of pace).` | User target stored in `neondb` + Strava athlete stats / local sum | `Free` |
| **YTD Counter** | `YTD counter: 645.3 mi across 54 activities (+18,420 ft climbed).` | Running YTD sums stored in `neondb` | `Free` |
| **Active Streak & Rest-Day Callout** | `Streak: 6 days straight. Tomorrow is a sanctioned nap—your calves filed a motion.` | Activity timestamps in `neondb` (athlete local timezone) | `Pro` |
| **Gear Mileage / Shoe Graveyard** | `Pegasus 41: 684 / 700 km — start drafting the eulogy, foam officially retired.` | `gear_id`, Strava `/gear/:id` distance (cached in `neondb`), user threshold | `Pro` |
| **Distance Equivalence** | `16.2 km covered = 177 football fields, or roughly 0.000042 trips to the Moon.` | `distance`, curated reference table | `Free` |

### D. Context & Environment (6)

| Name | One-Line Sample Strava Output | Data Source Needed | Tier |
| :--- | :--- | :--- | :--- |
| **Headwind & Weather Alibi** | `Weather alibi: 24 km/h WNW headwind, 9°C, light rain. Your pace is hereby pardoned.` | Open-Meteo historical/hourly API using rounded `start_latlng` + `start_date` | `Free` |
| **Daylight / Golden-Hour Check** | `Golden-hour finish: beat sunset by 11 min. Headlamps stayed unemployed.` | Open-Meteo `sunrise`/`sunset` for rounded `start_latlng` + `start_date_local` + `elapsed_time` | `Free` |
| **Commute CO₂ & Fuel Saved** | `Commute win: 14.2 km bike → ~2.7 kg CO₂ and $2.15 in gas spared.` | `commute` flag (or manual toggle), `distance`, configurable MPG/gCO₂ factor | `Free` |
| **Peak / Elevation Milestone Spotter** | `Cumulative climbing this year just passed the Burj Khalifa (828 m) × 5. Casual.` | Running YTD `total_elevation_gain` in `neondb` + landmark height table | `Pro` |
| **Dew-Point Misery Index** | `Dew point 22°C / humidity 86% — technically swimming through air, not running.` | Open-Meteo `dew_point_2m`, `relative_humidity_2m` | `Pro` |
| **Route Personality Judge** | `Route verdict: strict out-and-back. Bold move trusting your future self to return.` | `distance`, `start_latlng` vs `end_latlng` (Haversine delta; no raw coords printed) | `Free` |

### E. Viral & Social Hooks (5)

| Name | One-Line Sample Strava Output | Data Source Needed | Tier |
| :--- | :--- | :--- | :--- |
| **Spotify "Song of the Suffering"** | `Song of the suffering: "Run Boy Run" — Woodkid (played right as the hill hit).` | Spotify OAuth (`user-read-recently-played`) matched to `[start_date, end_date]` | `Pro` |
| **Group Ride Roll Call** | `Squad: 4 deep with @maya, @dev, @toms (drafting allegations remain unconfirmed).` | Strava activity `athlete_count` + `related` / matched club activity timestamps | `Pro` |
| **Public Share Card URL** | `Receipt & vibes → wittymiles.com/r/k9x2m (poster-ready, mom-approved).` | WittyMiles DB snapshot + OG image generator (public activities only!) | `Free` (branded) / `Pro` (clean) |
| **Club Weekly Trash-Talk Digest** | `Club desk: #2 in elevation this week — 118 m behind @alex, who apparently owns no couch.` | Strava Club activities endpoint (cached weekly rollup in `neondb`) | `Pro` |
| **PR & First-Time Route Flex** | `New personal best on 5K effort (+ first time surviving Riverside Trail without walking).` | Activity `pr_count`, `achievement_count`, summary polyline hash history | `Free` |

---

## 3. Free vs. Pro Monetization Matrix

**Pricing:**
- **Free:** `$0` forever — no credit card required (7 core spruces)
- **Pro Monthly:** `$2 / month`
- **Pro Annual:** `$8 / year` *(default simple annual plan — ~$0.67/mo)*
- **Trial:** **`4-week (28-day) free trial, no credit card required`** (full Pro access to all 15 live modules, graceful downgrade to Free spruces + bottom watermark on expiry—never deletes settings or breaks descriptions)

| Feature | Free ($0) | Pro ($8/year) |
| :--- | :---: | :---: |
| Live shipped spruce catalog | ✅ (**7 Free modules**) | ✅ (**All 15 modules**) |
| 75+ animal speed roast library (aardvark, tortoise, cheetah & more) | ✅ | ✅ |
| Daily Active Goal, Yearly Goal & YTD Counter | ✅ | ✅ |
| Extended roadmap catalog (comedy, daily ritual, stat & weather spruces) | ✅ (17+ modules) | ✅ (All 28+ modules) |
| Active spruces per activity | Up to **3** | **Unlimited** |
| Bottom watermark linking to `wittymiles.com` | Always on (rotatable witty variants) | **Removed** |
| Open custom sign-off line | ❌ | ✅ |
| AI Gateway persona titles (e.g., *Tired Detective*, *Dramatic Poet*, *Grumpy Coach*) | ❌ | ✅ (rate-capped fair use) |
| Power-user spruces (HR Drama, Shoe Graveyard, Streak, Throwback, Segment Excuse, Elevation Milestones, Dew-Point) | ❌ | ✅ |
| Spotify "Song of the Suffering" | ❌ | ✅ |
| Group Ride Roll Call & Club Trash-Talk Digest | ❌ | ✅ |
| Per-sport spruce profiles (`Run` vs `Ride` vs `Trail` vs `Commute`) | 1 global profile | Unlimited profiles |
| Public Share Card (`wittymiles.com/r/:id`) | Branded footer | Clean, themeable card |
| Tone slider (`Dry`, `Roasted`, `Wholesome`, `Unhinged`) | `Roasted` + `Wholesome` | All 4 + custom voice prompt |
| Re-spruce past activities (manual backfill) | Last 3 | Last 100 |

### Why the Free Tier Is Worth Sharing
1. **Immediate ego + laugh payoff:** Speed Reality Check, Headwind Alibi, Coffee Stop Detector, and Daily Bible Verse make a friend stop scrolling and ask *"how is your Strava writing this?"*
2. **Zero crippling:** Three stacked spruces already look complete, intentional, and funny—not like a hostage demo.
3. **Built-in habit:** Daily rituals (Bible Verse, Stoic, Dad Joke, Annual Goal Bar) give users a reason to care on *every* workout, not just race day.

### High-Intent Conversion Triggers
- **4th Spruce Friction:** User toggles a locked Pro module or wants `Run` ≠ `Ride` rules → inline unlock modal with **4-week (28-day) free trial, no credit card required**.
- **Title Fatigue:** After 5 activities, show a subtle in-app preview: *"AI persona title suggestion for this morning's run: 'Negotiating With Gravity (I Lost)' — Try Pro."*
- **Gear Milestone Alert:** When a shoe crosses 500 km, show the locked Shoe Graveyard preview on the dashboard.
- **Watermark Removal:** Clean one-click *"Drop the footer + add your own sign-off for $8/year."*
- **Spotify Prompt:** Surface right after an indoor/tempo run where heart rate spikes.

> **Unit-economics note:** At $8/yr (~$0.67/mo), Neon Postgres + Cloudflare static assets + Open-Meteo (free tier / light cache) cost pennies per active user per year. Cap Pro AI Gateway title generations (e.g., 100/month, cheap fast model) so margins stay >80%.

---

## 4. Watermark Viral Growth Strategy

A watermark dies the moment it smells like an ad. It wins when it reads like the final punchline of the post and *happens* to include `wittymiles.com`.

### 5 Tasteful, High-CTR Bottom Watermark Variants

All URLs include minimal UTM params so Cloudflare/API analytics attribute signups accurately without ugly query bloat in the visible text (Strava renders URLs cleanly; keep the display string short or use clean redirect paths like `wittymiles.com`).

| ID | Copy Variant | Vibe | Best Paired With |
| :--- | :--- | :--- | :--- |
| `wm_roast` | `roast certified by wittymiles.com` | Cheeky / badge | Speed Reality Check, HR Drama, Coffee Stop |
| `wm_alibi` | `alibi drafted by wittymiles.com` | Insider / conspiratorial | Headwind Alibi, Segment Excuse, Gravity Tax |
| `wm_ghost` | `my excuses have a ghostwriter → wittymiles.com` | Self-deprecating / high curiosity | Comedy-heavy stacks |
| `wm_vibe` | `words via wittymiles.com (legs sold separately)` | Playful / minimal | Mixed humor + stats stacks |
| `wm_clean` | `spruced with wittymiles.com` | Calm / respectful | Daily Bible Verse, Stoic, Gratitude stacks |

**Formatting Rules**
- Strictly **1 line**, lowercase, separated by a thin divider (`───`).
- **No** exclamation marks, **no** emojis, **no** ALL CAPS, **no** *"Check out!"* or *"Try free now!"*.
- Auto-route faith/wisdom-only stacks to `wm_clean` so a Bible verse never ends with a jarring punchline.

### A/B Testing Notes
- **Assignment unit:** Hash `user_id` (`hash(user_id) % 5`), **not** `activity_id`. That keeps a user's feed consistent and avoids making their friends suspect spammy randomization.
- **Primary metrics:**
  1. Landing visits per active Free user per 30 days (proxy for feed impressions → clicks).
  2. Visitor → Strava OAuth signup conversion rate by variant (`utm_campaign` / short path `/w/:variant`).
- **Guardrail metrics:**
  - Strava disconnect rate (must stay `< +2%` vs baseline).
  - Manual footer deletion rate on updated activities (if users keep erasing a variant, kill it).
  - Pro upgrade rate (ensure `wm_clean` doesn't suppress upgrade desire vs punchier variants).
- **Cadence:** Run each wave until ≥ 300 clicks or 14 days per variant, keep the top 2, introduce 1 challenger each month.

---

## 5. Strava API & Webhook Engineering Checklist

### Rate Limits
Strava's default app limits are **200 overall requests / 15 min & 2,000 overall requests / day** (with a tighter **100 read requests / 15 min & 1,000 read requests / day** subset for read endpoints).

- [ ] **Webhook-first architecture:** Never poll `/athlete/activities` on a cron. Only react to push events (`create`, `update`, `delete`).
- [ ] **Parse rate-limit headers on every response:** Track `X-RateLimit-Limit` and `X-RateLimit-Usage` (`15min,daily`) and `X-ReadRateLimit-*` in `neondb` (or in-memory sliding counter with DB sync).
- [ ] **Circuit breaker at 80% budget:** Pause non-urgent background work (backfills, club digests, gear refreshes) when 15-min or daily usage hits 80%. Keep headroom for live `create` webhook updates.
- [ ] **Cache semi-static data in `neondb`:** Athlete profile, gear mileage (refresh max once/day or on `gear_id` change), historical YTD totals, and Open-Meteo responses keyed by `(rounded_lat, rounded_lng, hour_iso)`.
- [ ] **Plan quota bump early:** Submit Strava's API rate-limit increase form with screenshots/metrics before hitting ~150 active daily athletes.

### Mandatory 2-Second Webhook ACK Pattern
Strava requires your webhook callback (`POST /webhooks/strava`) to respond with **`200 OK` within 2 seconds**. Slow responses trigger retries (up to 3×) and eventual subscription failure.

- [ ] **Validation handshake (`GET /webhooks/strava`):** Verify `hub.mode === "subscribe"` and `hub.verify_token` matches env secret; respond `200` with `{ "hub.challenge": challenge }` only.
- [ ] **Ingestion path (`POST /webhooks/strava`):**
  1. Verify `subscription_id` matches the stored Strava subscription ID.
  2. Insert raw event into `webhook_events` table in colocated Neon Postgres with unique dedupe key `(object_id, aspect_type, event_time)` (`ON CONFLICT DO NOTHING`).
  3. Immediately return `200 OK` (target `< 150 ms` p95).
- [ ] **Async processing on Neon Functions:**
  - Because **Hono.js on Neon Functions** runs as long-running compute colocated with `neondb`, we don't fight 10 ms edge CPU walls or multi-cloud queue hops. Drain `webhook_events` asynchronously after ACK using a Postgres-backed job worker (`SELECT ... FOR UPDATE SKIP LOCKED` with retry count + exponential backoff + dead-letter status).
  - Run Open-Meteo, Spotify, AI Gateway, and Strava `GET`/`PUT` calls strictly inside the async worker—never inside the `POST` handler.
- [ ] **Handle `aspect_type: "delete"` & `object_type: "athlete"`:**
  - Delete local cached activity rows on `delete`.
  - On `athlete` with `updates.authorized === "false"`, immediately revoke tokens, cancel queued jobs, and purge/soft-delete user data per retention policy.

### OAuth Token Refresh Handling
- [ ] **Proactive refresh buffer:** Refresh when `expires_at <= now + 300s` (5-minute buffer).
- [ ] **Serialize refreshes per athlete:** Strava may rotate `refresh_token` on refresh. Acquire a Postgres advisory lock or row-level lock (`SELECT ... FROM strava_tokens WHERE athlete_id = $1 FOR UPDATE`) before calling `/oauth/token` so concurrent webhooks for the same athlete don't race and invalidate each other's token.
- [ ] **Persist new `access_token`, `refresh_token`, and `expires_at` atomically** before releasing the lock.
- [ ] **Handle revoked/401 cleanly:** On `401` after one refresh attempt or `invalid_grant`, mark connection `needs_reauth = true`, stop retrying, and surface a reconnect banner in the web app.
- [ ] **Encrypt tokens at rest** in `neondb` (envelope/AES-GCM key from env, never logged).

### Idempotency Markers (Never Double-Spruce!)
Users edit titles, add photos, or fix typos—which fires `update` webhooks. Strava strips HTML comments, so idempotency must combine **database state + visible clean-delimiter parsing**.

- [ ] **Never trigger on our own `PUT`:** Record `last_written_hash` and `last_written_at` in `spruced_activities (activity_id PRIMARY KEY, athlete_id, spruce_version, original_description, last_written_description, last_written_hash, updated_at)`. When an `update` webhook arrives and `sha256(current_description) === last_written_hash`, **skip immediately**.
- [ ] **Preserve user prose above the divider:** Split `description` on the WittyMiles divider (`\n\n───\n`). Treat everything above as sacred user text. Only replace the managed block below—never duplicate it.
- [ ] **Opt-out detection:** If a user manually deletes the WittyMiles block from an activity that already has a `spruced_activities` row, **respect it** and do not re-inject on subsequent edits unless the user clicks "Re-spruce" in the dashboard.
- [ ] **Track `spruce_version`:** Lets us safely run opt-in template migrations without mutating old activities unexpectedly.
- [ ] **Ignore stale activities on initial connect:** Do not auto-edit historical Strava activities on OAuth connect; only spruce new activities going forward (plus explicit user-triggered backfill).

### Privacy Zone & Visibility Respect
- [ ] **No raw coordinates in descriptions or share cards:** Never print `start_latlng`, `end_latlng`, street names, or exact home/work addresses.
- [ ] **Round coordinates for Open-Meteo:** Truncate `start_latlng` to **2 decimal places** (~1.1 km grid) before making outbound weather requests.
- [ ] **Honor Strava visibility:** Check `visibility` (`everyone`, `followers_only`, `only_me`) and `private` flag.
  - Only generate publicly accessible `wittymiles.com/r/:id` Share Cards when `visibility === "everyone"` (or explicit user opt-in with anonymized route geometry).
  - Never include `only_me` activities in Club Weekly Trash-Talk Digests or Group Ride Roll Calls.
- [ ] **Redact sensitive map polylines:** Do not store or expose full uncropped `streams.latlng` for public share cards; rely on `summary_polyline` only if public, or omit the map entirely on private activities.

---

## 6. 90-Day Roadmap

### Phase 1 (Days 1–30): MVP Launch + Strava OAuth
*Goal: Ship a rock-solid, genuinely funny core loop to the first 100 real athletes.*

- [ ] Strava OAuth flow (`read,activity:read_all,activity:write`), encrypted token storage + locked refresh in `neondb`.
- [ ] Webhook `GET`/`POST` endpoint on Hono.js / Neon Functions with `< 150 ms` DB-backed ACK + async worker drain.
- [ ] Idempotent description engine (`───` divider + hash guard + opt-out respect).
- [ ] Launch **12 Free spruces**: Speed Reality Check, Gravity Tax, Coffee Stop Detector, Kudos Begging, Daily Bible Verse, Daily Stoic Check-in, Dad Joke of the Day, Gratitude Line, Miles-to-the-Day Bank, Calorie-to-Snack, Annual Goal Bar, Distance Equivalence.
- [ ] React + ReactBits Pro onboarding, live Strava-style activity preview, drag-to-order spruce stack (max 3 on Free).
- [ ] Bottom watermark A/B test v1 (5 variants live, UTM attribution into `neondb`).
- **Exit Criteria:** 100 connected athletes, ≥ 99% webhook ACK < 2 s, 0 double-spruce bugs, ≥ 1 winner watermark variant identified.

### Phase 2 (Days 31–60): Weather + AI Persona Titles + Pro Monetization
*Goal: Turn viral curiosity into recurring $8/yr Pro subscriptions.*

- [ ] Open-Meteo integration with 2-decimal coord rounding + hourly caching in `neondb` (Headwind & Weather Alibi, Daylight/Golden-Hour Check, Dew-Point Misery Index).
- [ ] **AI Gateway persona titles** hosted/routed via Neon: 4–6 selectable personas (*Grumpy Coach*, *Tired Detective*, *Dramatic Poet*, *Dry British Commentator*) with strict token cap, timeout fallback, and bad-word/slop guardrails.
- [ ] Stripe billing (`$8/year` default, **`4-week (28-day) free trial, no credit card required`**, customer portal, graceful downgrade on cancel).
- [ ] Unlock Pro features: watermark removal, open custom sign-offs, unlimited stacked spruces, per-sport profiles, plus **Gear Mileage / Shoe Graveyard**, **Active Streak & Rest-Day Callout**, **Heart-Rate Drama Queen**, **On-This-Day Throwback**, **Peak Milestones**, **Segment Excuse Generator**.
- [ ] Submit Strava API rate-limit increase request before passing 150 active daily users.
- **Exit Criteria:** First 25 paying Pro subscribers, AI title p95 latency < 2.5 s inside async worker, trial → paid conversion ≥ 15%.

### Phase 3 (Days 61–90): Share Cards + Spotify + Strava Clubs
*Goal: Multiply external sharing beyond Strava feeds and deepen retention inside groups.*

- [ ] Public Share Cards at `wittymiles.com/r/:id` with crisp dynamic OG images (poster-ready stat + roast card, privacy-gated to public activities, watermark toggle for Pro).
- [ ] Spotify OAuth (`user-read-recently-played`) + timestamp matching for **Song of the Suffering**.
- [ ] **Group Ride Roll Call** + **Club Weekly Trash-Talk Digest** (weekly scheduled Neon job, rate-limit-budgeted).
- [ ] Dashboard analytics snippet ("Your spruces drove X smiles / Y kudos delta / annual pace chart") + referral perk (invite 3 friends → 1 free month of Pro).
- **Exit Criteria:** 500+ connected athletes, 100+ paying Pro subscribers, ≥ 15% of new signups arriving via watermarks + share cards.
