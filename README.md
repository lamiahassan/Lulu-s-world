# Lulu’s World — عالم لولو

A responsive Arabic/English storefront prototype for a personalized 20-page coloring book.

## Current prototype
- Navy + turquoise visual identity
- A4 20-page custom coloring book concept
- Price: 300 EGP; fixed shipping: 85 EGP; total: 385 EGP
- InstaPay manual payment is planned, with admin verification
- Front-end form is currently a visual prototype only. It does not create orders, upload images, verify phone numbers, accept payment proofs, or generate PDFs.

## Deploy
1. Create a separate GitHub repository named `lulus-world`.
2. Upload the contents of this folder to the repository root (so `index.html` is at the root).
3. Import that repository into Vercel and deploy with the default static settings.

## Before accepting real orders
Create a separate Supabase project. Implement authenticated server-side endpoints, private storage buckets, row-level security, verified WhatsApp OTP, admin authentication, payment-proof review, secure image processing, PDF generation and notification delivery. Never put service-role keys, OpenAI keys, or WhatsApp API tokens in browser code.
