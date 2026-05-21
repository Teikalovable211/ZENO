# ZENO

Ride-sharing and vehicle hiring for **Honiara, Solomon Islands**. Built with **Expo (React Native)** and **Supabase**.

## Phase 1 — Phone OTP authentication

- Sign in with mobile number (`+677` default for Solomon Islands)
- SMS one-time password via Supabase Auth
- Google Sign-In (OAuth)
- Session persisted with AsyncStorage

## Phase 2 — Onboarding (Chapter 26)

- **Welcome screen** — Sign Up / Log In (first launch)
- **Role selection** — Passenger or Service Provider
- **Passenger registration** — Name, emergency contact, GPS consent, Terms
- **Service type** — ZenoRide (driver) or ZenoJourney (owner)
- **ZenoRide registration** — License & rego uploads, vehicle type, owner link, emergency contact
- **ZenoJourney registration** — Vehicle details, M-Selen phone, insurance upload, daily pricing
- **Pending verification** — Service providers await admin approval
- **Role dashboards** — Passenger / Driver / Owner placeholders
- **Returning users** — Skip onboarding; route straight to dashboard

## Project structure

```
Zeno/
├── app/                    # Expo Router screens
│   ├── (auth)/             # Phone + OTP verify
│   ├── (app)/              # Authenticated area
│   └── index.tsx           # Auth redirect
├── src/
│   ├── components/         # UI + auth components
│   ├── constants/          # Theme
│   ├── lib/                # Supabase client
│   ├── providers/          # AuthProvider
│   ├── types/
│   └── utils/              # Phone E.164 helpers
├── assets/                 # App icons & splash
├── .env                    # Supabase keys (not committed)
└── app.json
```

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ (includes npm)
- [Expo Go](https://expo.dev/go) on your device, or Android Studio / Xcode for simulators

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Environment variables**

   Copy `.env.example` to `.env` if needed. The project is preconfigured with your Supabase URL and anon key:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://tftjlkqhaxtserwpigwd.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

3. **Add app icons** (if missing)

   Place `icon.png`, `splash-icon.png`, `adaptive-icon.png`, and `favicon.png` in `assets/`, or run:

   ```bash
   npx expo prebuild --clean
   ```

4. **Run database migration** (required for onboarding)

   In Supabase SQL Editor, run:

   `supabase/migrations/001_onboarding_profiles.sql`

   Also create a Storage bucket named `registrations` (private) and apply the storage policies noted in that file.

5. **Configure Supabase SMS** (required for OTP)

   In [Supabase Dashboard](https://supabase.com/dashboard) → your project:

   1. **Authentication → Providers → Phone** — enable Phone sign-in.
   2. **Authentication → Providers → Phone → SMS** — configure an SMS provider:
      - **Twilio** (common for Solomon Islands / international)
      - **MessageBird**, **Vonage**, or **Supabase test OTP** for development only
   3. Add your app’s redirect URLs if using deep links later (`zeno://` scheme is set in `app.json`).

   For local testing without real SMS, Supabase can use a fixed test OTP when configured in project settings (see Supabase docs: *Phone Auth testing*).

6. **Enable Google OAuth** (optional)

   Supabase Dashboard → Authentication → Providers → Google. Add redirect URL: `zeno://`

7. **Start the app**

   ```bash
   npx expo start
   ```

   Scan the QR code with Expo Go, or press `a` / `i` for Android / iOS simulator.

## Auth flow

1. User enters local number (e.g. `7123456`) → normalized to E.164 `+6777123456`
2. `signInWithOtp({ phone })` sends SMS
3. User enters 6-digit code → `verifyOtp({ phone, token, type: 'sms' })`
4. Session stored; user lands on `/(app)/home`

## Phase 6 — Safety & Emergency (Chapter 11)

- **Panic button** — GPS log, SMS to emergency contacts, dispatch desk alert
- **SOS escalation** — 60s no voice contact → nearby driver proximity alerts
- **Dispatch desk** — `/dispatch/desk` — acknowledge, voice log, escalate, police, resolve
- **Automatic triggers** — Route deviation, prolonged stop (GPS pings every 15s)
- **SMS outbox** — Emergency contact notifications (pilot marks sent; wire Twilio for production)

Run `supabase/migrations/005_safety_emergency.sql` after migrations 001–004.

## Phase 5 — Payments & reconciliation (Chapter 28)

- **Centralized M-Selen collection** — All digital fares go to official ZENO number (`7420001`)
- **Trip reference codes** — `ZN-#####` linked to passenger, driver, fare, landmarks
- **Passenger payment screen** — Amount, receiver, reference, 15-minute window, **I Have Paid**
- **Reconciliation engine** — Reference + amount + phone + timing; fallback with confidence scores
- **Admin review queue** — Medium/low confidence and third-party payments
- **Cash operations** — Driver marks cash; commission deducted from prepaid wallet on complete
- **Settlement ledger** — Immutable `settlement_logs` + `incoming_payments` for audit

Run `supabase/migrations/004_payments_reconciliation.sql` after migrations 001–003.

**Pilot test:** Passenger pays → tap **Simulate ZENO received payment** or ops calls `record_incoming_payment`.

## Phase 4 — Driver dashboard (Chapters 5 & 7)

- **Online/offline toggle** — Requires spendable wallet ≥ SBD 20 (`set_driver_online` RPC)
- **Prepaid wallet** — Available, prepaid, pending, frozen balances + sandbox top-up
- **Earnings summary** — M-Selen vs cash collections, today’s total, pending settlements
- **Trip requests** — Realtime cards with 30s countdown + new-request alerts
- **Active trip navigation** — Map route pickup → dropoff, start trip, complete with settlement

Run `supabase/migrations/003_driver_wallet.sql` after migration 002.

## Phase 3 — Passenger map & dispatch

- **Passenger dashboard** — Map-centered Honiara home, landmark search, vehicle ranks, fare estimate, Request Ride
- **Realtime dispatch** — Trip requests broadcast to online drivers via Supabase Realtime
- **30s countdown** — Each request card shows time left; expired trips re-broadcast automatically
- **Trip locking** — `accept_trip` RPC assigns driver atomically; other drivers lose the offer instantly
- **Trip history** — Completed trips stored in `trips` with `trip_history` view for Admin Report Builder (Chapter 25)

Run `supabase/migrations/002_trips_landmarks_dispatch.sql` and enable **Realtime** on the `trips` table in the Supabase Dashboard.

## Onboarding flow

```
Welcome → Auth (SMS / Google) → Role → [Passenger reg | Service type → ZenoRide / ZenoJourney reg]
→ Dashboard (or Pending verification for providers)
```

## Next phases (planned)

- MapLibre passenger home & landmark search
- Ride requests & driver matching
- M-Selen payment reconciliation

## License

Private — ZENO
