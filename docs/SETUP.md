# Setup for milestone 2.0

About 30–40 minutes of clicking. Do the parts in order: each one gives you a value the next one needs. Anything marked **send to Claude** goes back into the chat. Nothing here is a secret except where it says so.

## Part A: Supabase (database), about 10 min

I recommend a **new Supabase project** just for this dashboard, kept separate from the project status tracker.

1. Go to supabase.com → **New project**.
   - Name: `flagship-sales-dashboard`
   - Database password: click **Generate**, then save it in your password manager. **Secret: don't paste it in chat.**
   - Region: **East US (Ohio)**, the closest region to Central time.
2. When the project is ready, open **SQL Editor** in the left sidebar → **New query**.
3. Open `supabase/migrations/20261216000001_init.sql` in this project, copy all of it, paste it into the editor and click **Run**. It should say "Success. No rows returned."
4. Do the same with each of the other files in that folder, in number order: `…0002_settings.sql`, `…0003_team_emails.sql`, `…0004_grants.sql`. Run each one only once.
5. Check: open **Table Editor** in the left sidebar. You should see 15 tables, and `task_templates` should have 23 rows.
6. Go to **Project Settings** → **API Keys** and copy the **Publishable key** (it starts with `sb_publishable_`). Then go to **Project Settings** → **Data API** and copy the **Project URL**. **Send both to Claude.** These two values are meant to be public. They only work together with the access rules in the database.

## Part B: Google sign-in key, about 15 min

1. Go to console.cloud.google.com, signed in with your **flagship.agency** Google account.
2. Use the project picker at the top → **New project** → name it `Flagship Sales Dashboard` → **Create**, then select it.
3. Left menu → **APIs & Services** → **OAuth consent screen** (it may be called **Google Auth Platform**) → **Get started**.
   - App name: `Flagship Sales Dashboard`. Support email: yours.
   - Audience: **Internal**. This means only flagship.agency accounts can ever use it.
   - Contact email: yours → agree → **Create**.
4. Left menu → **Clients** → **Create client**.
   - Application type: **Web application**. Name: `Sales Dashboard`.
   - Under **Authorized redirect URIs**, click **Add URI** and paste the callback URL from Supabase. To find it, go to Supabase → **Authentication** → **Sign In / Providers** → **Google**, where it's shown as "Callback URL (for OAuth)". It looks like `https://abcdefgh.supabase.co/auth/v1/callback`.
   - **Create**. Google then shows a **Client ID** and a **Client secret**.
5. Back in Supabase → **Authentication** → **Sign In / Providers** → **Google**: switch it **on**, paste the Client ID and Client secret, then **Save**. **The Client secret is secret: paste it only into Supabase, not into chat.**
6. On the same **Sign In / Providers** page, open **Email** and switch it **off**, then **Save**. Google is the only way in.

## Part C: GitHub and Vercel, about 10 min

1. GitHub → **New repository**.
   - Name: `flagship-sales-dashboard`. Visibility: **Private**.
   - Leave "Add a README" and the other options unticked.
   - **Create**, then **send the repository's address to Claude**. I'll upload the code to it.
2. Wait for Claude to confirm the code is uploaded. Then in Vercel: upgrade to **Pro** (top-right avatar → **Upgrade**). Then **Add New** → **Project** → find `flagship-sales-dashboard` → **Import**.
3. Before clicking Deploy, open **Environment Variables** and add these two:
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL from Part A
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the Publishable key from Part A
4. **Deploy**. When it finishes, copy the web address (something like `flagship-sales-dashboard.vercel.app`) and **send it to Claude**.
5. In Supabase → **Authentication** → **URL Configuration**:
   - Site URL: your Vercel address, e.g. `https://flagship-sales-dashboard.vercel.app`
   - Redirect URLs: add `https://flagship-sales-dashboard.vercel.app/**` and `http://localhost:3000/**`

## Check it works

1. Open your Vercel address. You should land on the sign-in page.
2. Sign in with meredith@flagship.agency. You should see "You're signed in" with your name at the top right.
3. In a private browser window, try a personal Gmail account. Google itself should refuse it, because the app is Internal to flagship.agency.

## Still needed from you

- Nothing else: Fady's and Morgan's emails are in `…0003_team_emails.sql`.
