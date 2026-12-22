# Deploying to Render

The app is one Next.js service plus a Postgres database. Render hosts the service. The database can be Supabase (what the live site uses), Neon, or Render Postgres.

Nothing secret goes in the repo. Keys and passcodes are typed into the Render dashboard.

## Before you start

- The code must be on GitHub (it is: anuranjan410/kill-the-quote-spreadsheet, branch main).
- Have an Anthropic API key ready. It is the same one in your local `.env`.
- Decide two passcodes and write them down:
  - `DEMO_PASSCODE`: needed for anything that writes data or calls Claude. Reviewers will type it once. Put it on the Links page of the submission.
  - `APPROVER_PASSCODE`: the extra PIN for finance actions. Required for finance actions on the live site. Without it, approving a rate or an award is refused.

Reading the comparison needs no passcode. The data is synthetic.

## 1. Database

Supabase: create a project, then Connect, Direct connection, choose Session pooler and copy the string (port 5432, host ends in `pooler.supabase.com`). Render's free tier has no IPv6, so the direct connection fails there. Put the database password in place of `[YOUR-PASSWORD]`, URL encoded.

Neon: create a project, copy the connection string that starts with `postgres://` and ends with `sslmode=require`.

Render Postgres: create a database, copy the External Database URL. The app requires an SSL connection, so use the external URL.

The app creates its own tables on first use.

## 2. Copy the saved AI readings into the database

This makes "Process all" on the live site read every document from saved results in a few seconds, with no Claude cost. Run it once from your machine, in the project folder:

```bash
DATABASE_URL="postgres://..." npx tsx scripts/seed-live-cache.mts
```

On Windows PowerShell:

```powershell
$env:DATABASE_URL = "postgres://..."; npx tsx scripts/seed-live-cache.mts
```

It prints each key it copies and ends with a count. Expected: 12 cached extractions in the live store.

## 3. Create the service

1. In Render choose New, then Blueprint, and select this repo. Render reads `render.yaml`.
2. Fill in the four blank values: `ANTHROPIC_API_KEY`, `DATABASE_URL`, `DEMO_PASSCODE`, `APPROVER_PASSCODE`.
3. Apply. The first build takes about five minutes.
4. Auto-deploy is off on a service created by hand. After a push, use Manual Deploy, Deploy latest commit.

When you edit variables in the Render form, saved values are hidden behind "Show secret". Click it before you paste a new value, or the new value is lost.

The free plan sleeps after 15 minutes without traffic and takes up to a minute to wake. Open the site yourself a few minutes before anyone else is due to, or switch the plan to Starter for the review days.

## 4. Check it

Open the live address. Press "Process all" on the Inbox and type the demo passcode when asked. The 10 documents that are in the inbox at the start should read in a few seconds. The Zenith revision and certificate stay in "received" until the demo step that delivers them. Then open Comparison, an evidence panel, the Award page and the analyst chips to confirm they work. The existing browser tests assume no passcode, so run them against a local copy, not the live site.

## Costs and limits to know about

- Anyone with the passcode can run the analyst and the copilot, which call Claude on your key. Share the passcode only in the submission.
- Without `DATABASE_URL` the app writes to the server's disk, which Render erases on every restart. Always set it.
- To clear decisions made during a review, use Reset on the Inbox (it needs the passcode). Saved readings are kept.
