# HubSpot CRM Setup for Closedate

Follow these steps once the app is deployed to enable automatic CRM logging on every booking.

## Step 1 — Create a HubSpot Developer App

1. Go to [developers.hubspot.com](https://developers.hubspot.com) and log in.
2. Click **Manage apps** → **Create app**.
3. Give it a name (e.g. "Closedate").
4. Open the **Auth** tab → copy **Client ID** and **Client Secret**.

## Step 2 — Set the OAuth Redirect URI

In the HubSpot app Auth settings, add this redirect URI:

```
https://closedate.vercel.app/api/integrations/hubspot/callback
```

Replace `closedate.vercel.app` with your actual deploy URL if different.

## Step 3 — Set Required Scopes

Enable **Read** and **Write** access for:
- `crm.objects.contacts`
- `crm.objects.meetings` (if prompted)

## Step 4 — Add Environment Variables

In Vercel dashboard → Project → Settings → Environment Variables, add:

| Variable | Value |
|----------|-------|
| `HUBSPOT_CLIENT_ID` | The Client ID from step 1 |
| `HUBSPOT_CLIENT_SECRET` | The Client Secret from step 1 |

Redeploy after adding.

## Step 5 — Enable the App in Closedate

1. Log in as admin → **Settings** → **Apps** (or go to `/apps/hubspot`).
2. Click **Connect** and complete the OAuth flow.

## What happens after setup

Every booking automatically:
- Creates a **HubSpot Meeting** linked to the attendee's contact record.
- Updates the contact if it already exists (matched by email).
- Attaches the organizer info, meeting time, and custom form responses.

## No-show webhook (optional)

To enable the no-show follow-up email (Feature 3):

1. Sign up for [Resend](https://resend.com) (free: 100 emails/day).
2. Get an API key.
3. Add to Vercel env vars:

| Variable | Value |
|----------|-------|
| `RESEND_API_KEY` | Your Resend API key |
| `CAL_NO_SHOW_WEBHOOK_SECRET` | A random secret string (generate with `openssl rand -hex 32`) |

4. In Closedate → **Settings** → **Webhooks**, create a new webhook:
   - URL: `https://closedate.vercel.app/api/webhooks/no-show-email`
   - Trigger: `After guests' Cal Video no-show`
   - Time offset: 5 minutes after event start
   - Secret: the `CAL_NO_SHOW_WEBHOOK_SECRET` value from above

This sends a branded "missed our call" email within ~5 minutes of a no-show.
