# Supabase Auth integration — Papoi District Court

The Supabase project is `voflbqmhrputhvmbmzvw`. Its `public.papoi_profiles` table is already deployed with Row Level Security.

## Current deployment blocker
The GitHub repository contains a Node.js HTTP server with a legacy Judge/Faculty/Character password system, but its `public/` frontend folder is missing from GitHub. Do not deploy it as a complete application or switch off the existing sign-in until the frontend is committed and at least one Judge account is provisioned in Supabase.

## Authentication design
- Use Supabase Auth (email/password or approved Microsoft OAuth) for Judge and Faculty accounts, and optionally for named character accounts.
- Keep mock-trial character codes functional during the transition only if explicitly desired.
- Never derive Judge or Faculty role from user-editable Supabase `user_metadata`.
- Assign role by a trusted administrator to `public.papoi_profiles` linked to `auth.users.id`.
- On requests, validate the JWT server-side with Supabase Auth/JWKS, then look up the caller's role and character ID in `papoi_profiles`.
- Respond `401` when unauthenticated and `403` when signed in without the requested role. Protect each API handler, not only the client-side route. Keep original Judge-only and Faculty-read-only rules.
- Never use the service role key in browser code, GitHub, or the client bundle.
- Keep existing `public.papoi_files` denied by default until a safe ownership/role-based authorization model is designed. Do not add an `authenticated USING (true)` policy to it.

## Required application work
1. Commit the missing `public/` frontend assets and verify `npm start` locally.
2. Implement and test the Supabase sign-in and password reset experience, logout, and session restoration.
3. Bridge the authenticated Supabase user to the existing server role checks while retaining all current features.
4. Replace the local-only JSON persistence with a durable storage layer before putting the app on Render. Render's default service filesystem is ephemeral.
5. Provision the initial Judge account through a trusted Supabase admin workflow; assign the role server-side, not with public signup data.
6. Configure allowed callback/redirect URLs in Supabase Auth for the final Render HTTPS domain.
7. Configure the Render service to listen on `0.0.0.0` and use its provided `PORT`, and define production Supabase URL and publishable key as environment variables.
8. Verify anonymous requests, character requests, faculty requests, Judge requests, expired sessions, and unauthorized cross-character access.

## Existing database security
`papoi_profiles` currently allows each signed-in user to SELECT only their own profile. There are no client-facing insert/update/delete permissions or policies. `papoi_files` remains inaccessible to client roles by default.

Supabase dashboard: https://supabase.com/dashboard/project/voflbqmhrputhvmbmzvw
