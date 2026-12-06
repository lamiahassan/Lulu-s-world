# Lulu’s World — عالم لولو

Arabic/English storefront for a personalized 20-page coloring book.

## Current order flow
- Creates a preliminary order through Vercel serverless functions.
- Uploads the customer's image to the private `customer-uploads` Supabase bucket using a short-lived signed upload URL.
- Saves the private storage path in `public.orders`.
- Price: EGP 300 + fixed shipping EGP 85 = EGP 385.

This is an initial order-intake stage only. It does **not** yet verify WhatsApp ownership, accept payment proofs, send email/WhatsApp notifications, provide an admin dashboard, or generate the 20-page PDF. Do not advertise those functions as active until implemented and tested.

## Vercel environment variables
Set these in Vercel → Project → Settings → Environment Variables, for Production (and Preview if desired):
- `SUPABASE_URL` = the project URL, e.g. `https://YOUR_PROJECT_REF.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY` = Supabase secret/service-role key. Add it only in Vercel's server environment; never in browser code, GitHub, or chat.

Redeploy after adding variables.

## Supabase requirements
- Table: `public.orders` with columns from `supabase/schema.sql`.
- Private storage bucket: `customer-uploads`.
- RLS enabled on `public.orders`; only server-side service role performs inserts/updates.

## Deployment
Upload the contents of this folder to the root of the separate `lulus-world` GitHub repository, replacing existing files, then wait for Vercel to redeploy.
