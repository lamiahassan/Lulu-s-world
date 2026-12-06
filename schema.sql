-- Starter schema only. Enable RLS and add reviewed policies before production use.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  customer_name text not null,
  email text not null,
  phone text not null,
  address text not null,
  illustration_style text not null default 'cute',
  original_image_path text,
  payment_proof_path text,
  finished_pdf_path text,
  payment_status text not null default 'pending' check (payment_status in ('pending','under_review','paid','rejected')),
  order_status text not null default 'new' check (order_status in ('new','processing','ready','shipped','completed')),
  created_at timestamptz not null default now()
);
insert into storage.buckets (id,name,public) values
 ('customer-uploads','customer-uploads',false),
 ('payment-proofs','payment-proofs',false),
 ('finished-books','finished-books',false)
on conflict (id) do nothing;
