# Learn In Winter Wonderland 2026

A Cloudflare Worker + static site version of the Learn IN event registration and QR check-in application.

## What is included
- Beige/nude event landing page with the supplied white Learn IN logo.
- Participant registration with one registration per phone number.
- Personal QR pass generation in the browser.
- Organizer login, participant list, QR check-in, and lighting controls.
- Worker API endpoints backed by Supabase REST; service-role credentials remain server-side.

## Free deployment
1. Create a Supabase project on the Free plan.
2. In Supabase **SQL Editor**, run the complete `schema.sql` file.
3. In Cloudflare, open this Worker and go to **Settings → Variables and Secrets**.
4. Add these as encrypted secrets:
   - `SUPABASE_URL` — the Project URL from Supabase.
   - `SUPABASE_SERVICE_ROLE_KEY` — the service-role/secret key. Never place this in browser code or GitHub.
   - `ADMIN_PASSWORD` — a unique password of at least 16 characters.
5. Push the repository changes to GitHub. Cloudflare Workers Builds should redeploy using `wrangler.jsonc` and `worker.js`.
6. Test `/health`, then make one test registration and check that the participant appears in Supabase.

## Important operational notes
- The app is not ready for real participants until the three Cloudflare secrets are configured and a real test registration succeeds.
- Supabase Free may pause inactive projects; open and test the project before event day.
- Cloudflare and Supabase free plans have usage limits and may change. No paid upgrade is required by this code, but uninterrupted availability cannot be guaranteed by a free service.
- QR camera scanning requires HTTPS and camera permission.
- Admin access is at `/admin`; the audience screen is at `/screen`.
- The service-role key must remain an encrypted Cloudflare secret and must never be committed to the repository.
