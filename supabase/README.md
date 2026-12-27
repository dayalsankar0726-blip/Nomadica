# Content admin setup (one time, for the developer)

1. Create a project at supabase.com (free tier is enough; region: Mumbai `ap-south-1`).
2. **SQL editor:** paste and run `migrations/0001_content.sql`, then `migrations/0002_owner_deletes.sql`
   (only owners may delete sections and videos). Both are safe to run again.
3. **Authentication > Sign In / Providers:** keep Email enabled; turn **off** "Allow new users to
   sign up" (staff are added from /admin > People).
4. **Authentication > URL configuration:** set Site URL to the live site and add
   `https://<site>/admin/auth/callback` and `http://localhost:3000/admin/auth/callback` to Redirect URLs.
5. **Authentication > Users > Add user:** create the owner's login (email + password, auto-confirm).
6. **Project Settings > API:** copy the values into Vercel (Settings > Environment Variables)
   and into `.env.local` for local work:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon public key>
   SUPABASE_SERVICE_ROLE_KEY=<service_role key>   # server only, never NEXT_PUBLIC
   ADMIN_EMAILS=<owner email>                       # becomes an owner on first sign-in
   ```

7. Redeploy. Sign in at `/admin`, then click **Copy the current layout** once.

The website itself only needs the address and the public key, and published builds have both
built in (`lib/content/supabase-public.ts`), so any deployment shows what is saved in the
dashboard within about a minute. `/admin` also needs `SUPABASE_SERVICE_ROLE_KEY`; without it the
login page explains that the dashboard isn't switched on at that address.
