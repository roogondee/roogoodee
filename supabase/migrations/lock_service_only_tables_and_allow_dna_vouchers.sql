-- Security fix (2026-12-25).
--
-- Nine tables carried a policy named "Service role full access" that was
-- written as `using (true) with check (true)` with no role, so it applied to
-- the public anon key as well: anyone holding the key from the site bundle
-- could read and write chat transcripts, sales notes and bot state.
-- The service-role client bypasses RLS, so these tables need no policy at
-- all; dropping the policies leaves them reachable by the server only.
-- qa_posts keeps its "Public read" policy (published rows only).

drop policy if exists "Service role full access" on public.bot_message_log;
drop policy if exists "Service role full access" on public.chat_sessions;
drop policy if exists "Service role full access" on public.lead_activities;
drop policy if exists "Service role full access" on public.lead_contact_log;
drop policy if exists "Service role full access" on public.lead_nurture_log;
drop policy if exists "Service role full access" on public.line_bot_pauses;
drop policy if exists "Service role full access" on public.processed_webhook_events;
drop policy if exists "content_plan_service" on public.content_plan;
drop policy if exists "Service role all" on public.qa_posts;

-- Leads are only ever inserted by the server (service role). This policy let
-- the anon key insert rows straight into the table, past every API check.
drop policy if exists "leads_insert" on public.leads;

-- The dna pillar shipped without widening this constraint, so every
-- RGD-DNA voucher insert was rejected.
alter table public.vouchers drop constraint if exists vouchers_service_check;
alter table public.vouchers add constraint vouchers_service_check
  check (service = any (array['glp1','ckd','std','foreign','mens','women','mind','dna']));
