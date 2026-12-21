# Learn In Winter Wonderland 2026

Digital participant registration, QR check-in, organizer dashboard and synchronized phone-screen lighting.

## Files
- `server.js` — Express API and Socket.IO live broadcasts.
- `public/` — registration page, admin dashboard and audience light-show page.
- `schema.sql` — Supabase database setup.
- `.env.example` — required server environment variables.

## Setup
1. Create a Supabase project.
2. Open **SQL Editor**, paste all of `schema.sql`, and run it.
3. Copy the Supabase Project URL and the `service_role` key from Project Settings → API. Keep the service-role key private.
4. Deploy this repository as a **Web Service** on Render. Build command: `npm install`. Start command: `npm start`.
5. Add these Render environment variables:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD` (use a long unique password, at least 12 characters)
   - `MAX_PARTICIPANTS=300`
   - `EVENT_NAME=Learn In Winter Wonderland 2026`
6. Open the deployed URL to register participants.
7. Open `/admin` to sign in and manage check-in/lighting.
8. Open `/screen` on participant phones for the synchronized light show.

## Important
- Never put the Supabase service-role key in frontend code or commit `.env`.
- The admin password is used to protect organizer API routes. Use a strong unique password and keep `/admin` private.
- Camera QR scanning requires HTTPS and browser camera permission.
- Keep the light-show page open on each phone; enable screen brightness and prevent devices from sleeping.
- This is an initial MVP. Before the event, test registration, duplicate phone rejection, QR check-in, multiple organizer devices and synchronized screens on real phones. For 300 concurrent devices, conduct a load test before relying on it for the live event.
- This version does not send SMS/email confirmations automatically.
