begin;

create table public.task_payment_intents (
  id uuid primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  razorpay_order_id text not null unique,
  amount_paise integer not null default 10000 check (amount_paise = 10000),
  task_draft jsonb not null,
  task_details jsonb not null,
  razorpay_payment_id text unique,
  completed_task_id uuid unique references public.tasks (id),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint completed_payment_has_task check (
    (razorpay_payment_id is null and completed_task_id is null and completed_at is null) or
    (razorpay_payment_id is not null and completed_task_id is not null and completed_at is not null)
  )
);

create index task_payment_intents_owner_id_idx on public.task_payment_intents (owner_id, created_at desc);
alter table public.task_payment_intents enable row level security;

alter table public.tasks drop constraint tasks_payment_mode_check;
alter table public.tasks add constraint tasks_payment_mode_check
  check (payment_mode in ('demo', 'razorpay_test', 'razorpay_live'));

alter table public.task_payments drop constraint task_payments_mode_check;
alter table public.task_payments add constraint task_payments_mode_check
  check (mode in ('demo', 'razorpay_test', 'razorpay_live'));
alter table public.task_payments
  add column razorpay_order_id text unique,
  add column razorpay_payment_id text unique;
alter table public.task_payments add constraint razorpay_payment_references check (
  (mode = 'demo' and razorpay_order_id is null and razorpay_payment_id is null) or
  (mode in ('razorpay_test', 'razorpay_live') and razorpay_order_id is not null and razorpay_payment_id is not null)
);

drop function if exists public.create_demo_paid_task(text, bigint, text, date, date, date, text);
drop function if exists public.create_demo_paid_task_v3(text, bigint, text, text, text, text, text, date, date, date, text);

commit;
