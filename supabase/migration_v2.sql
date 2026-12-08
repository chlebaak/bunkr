-- ============================================================================
-- Bunkr — Migration v2
--   1. Automatic recurring tasks (task_templates + tasks.template_id/skipped + ensure_week_tasks RPC)
--   2. Payment confirmation workflow (payments.status: pending | confirmed)
--   3. Strict RLS for expenses, expense_shares, and payments
--   4. Realtime publications for expenses, payments, and task_templates
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Task Templates & Automatic Recurrence
-- ----------------------------------------------------------------------------

create table if not exists public.task_templates (
  id uuid primary key default gen_random_uuid(),
  flat_id uuid not null references public.flats(id) on delete cascade,
  title text not null,
  description text,
  points integer not null default 3 check (points between 1 and 50),
  recurrence text not null check (recurrence in ('weekly', 'monthly')),
  start_week date not null,
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_task_templates_flat_active
  on public.task_templates(flat_id, active);

alter table public.tasks
  add column if not exists template_id uuid references public.task_templates(id) on delete set null,
  add column if not exists skipped boolean not null default false;

create unique index if not exists idx_tasks_template_week_unique
  on public.tasks(template_id, week_start)
  where template_id is not null;

-- Backfill existing recurring tasks into task_templates (idempotent)
do $$
declare
  r record;
  v_tpl_id uuid;
begin
  for r in
    select *
    from public.tasks
    where recurrence in ('weekly', 'monthly')
      and template_id is null
      and skipped = false
    order by week_start asc, created_at asc
  loop
    select id into v_tpl_id
    from public.task_templates
    where flat_id = r.flat_id
      and title = r.title
      and recurrence = r.recurrence
      and active = true
    limit 1;

    if v_tpl_id is null then
      insert into public.task_templates (
        flat_id, title, description, points, recurrence, start_week, created_by
      )
      values (
        r.flat_id, r.title, r.description, r.points, r.recurrence, r.week_start, r.created_by
      )
      returning id into v_tpl_id;
    end if;

    if not exists (
      select 1 from public.tasks
      where template_id = v_tpl_id and week_start = r.week_start
    ) then
      update public.tasks
      set template_id = v_tpl_id
      where id = r.id;
    end if;
  end loop;
end $$;

-- Materialize recurring tasks for a target week (Monday YYYY-MM-DD)
create or replace function public.ensure_week_tasks(p_week_start date)
returns setof public.tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  v_flat_id uuid := public.current_user_flat_id();
begin
  if v_flat_id is null then
    return;
  end if;

  return query
  insert into public.tasks (
    flat_id,
    template_id,
    title,
    description,
    points,
    week_start,
    recurrence,
    assignee_id,
    completed,
    skipped,
    created_by
  )
  select
    t.flat_id,
    t.id,
    t.title,
    t.description,
    t.points,
    p_week_start,
    t.recurrence,
    null,
    false,
    false,
    t.created_by
  from public.task_templates t
  where t.flat_id = v_flat_id
    and t.active = true
    and t.start_week <= p_week_start
    and (
      t.recurrence = 'weekly'
      or (
        t.recurrence = 'monthly'
        and mod(((p_week_start - t.start_week) / 7)::int, 4) = 0
      )
    )
    and not exists (
      select 1 from public.tasks existing
      where existing.template_id = t.id
        and existing.week_start = p_week_start
    )
  on conflict (template_id, week_start) where template_id is not null do nothing
  returning *;
end;
$$;

alter table public.task_templates enable row level security;

drop policy if exists "Členové spravují šablony úkolů bytu" on public.task_templates;
create policy "Členové spravují šablony úkolů bytu"
  on public.task_templates for all
  using (flat_id = public.current_user_flat_id())
  with check (flat_id = public.current_user_flat_id());

-- ----------------------------------------------------------------------------
-- 2. Payment Confirmation Status & Strict Finance RLS
-- ----------------------------------------------------------------------------

alter table public.payments
  add column if not exists status text not null default 'confirmed';

alter table public.payments
  drop constraint if exists payments_status_check;

alter table public.payments
  add constraint payments_status_check
  check (status in ('pending', 'confirmed'));

-- Expenses: everyone in flat can read & create; only payer or flat owner can update/delete
drop policy if exists "Členové spravují výdaje bytu" on public.expenses;
drop policy if exists "Členové čtou výdaje bytu" on public.expenses;
drop policy if exists "Členové přidávají výdaje bytu" on public.expenses;
drop policy if exists "Autor nebo vlastník upravuje výdaj" on public.expenses;
drop policy if exists "Autor nebo vlastník maže výdaj" on public.expenses;

create policy "Členové čtou výdaje bytu"
  on public.expenses for select
  using (flat_id = public.current_user_flat_id());

create policy "Členové přidávají výdaje bytu"
  on public.expenses for insert
  with check (flat_id = public.current_user_flat_id());

create policy "Autor nebo vlastník upravuje výdaj"
  on public.expenses for update
  using (
    flat_id = public.current_user_flat_id()
    and (paid_by = auth.uid() or public.is_current_user_owner())
  )
  with check (flat_id = public.current_user_flat_id());

create policy "Autor nebo vlastník maže výdaj"
  on public.expenses for delete
  using (
    flat_id = public.current_user_flat_id()
    and (paid_by = auth.uid() or public.is_current_user_owner())
  );

-- Expense shares: mirror parent expense permissions
drop policy if exists "Členové spravují podíly výdajů bytu" on public.expense_shares;
drop policy if exists "Členové čtou podíly výdajů bytu" on public.expense_shares;
drop policy if exists "Členové přidávají podíly výdajů bytu" on public.expense_shares;
drop policy if exists "Autor nebo vlastník upravuje podíly výdaje" on public.expense_shares;
drop policy if exists "Autor nebo vlastník maže podíly výdaje" on public.expense_shares;

create policy "Členové čtou podíly výdajů bytu"
  on public.expense_shares for select
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_shares.expense_id
        and e.flat_id = public.current_user_flat_id()
    )
  );

create policy "Členové přidávají podíly výdajů bytu"
  on public.expense_shares for insert
  with check (
    exists (
      select 1 from public.expenses e
      where e.id = expense_shares.expense_id
        and e.flat_id = public.current_user_flat_id()
    )
  );

create policy "Autor nebo vlastník upravuje podíly výdaje"
  on public.expense_shares for update
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_shares.expense_id
        and e.flat_id = public.current_user_flat_id()
        and (e.paid_by = auth.uid() or public.is_current_user_owner())
    )
  );

create policy "Autor nebo vlastník maže podíly výdaje"
  on public.expense_shares for delete
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_shares.expense_id
        and e.flat_id = public.current_user_flat_id()
        and (e.paid_by = auth.uid() or public.is_current_user_owner())
    )
  );

-- Payments: debtor creates pending, creditor creates confirmed; creditor or owner confirms/deletes
drop policy if exists "Členové spravují platby bytu" on public.payments;
drop policy if exists "Členové čtou platby bytu" on public.payments;
drop policy if exists "Členové zakládají platby dle role" on public.payments;
drop policy if exists "Příjemce nebo vlastník potvrzuje platbu" on public.payments;
drop policy if exists "Oprávněný člen maže platbu" on public.payments;

create policy "Členové čtou platby bytu"
  on public.payments for select
  using (flat_id = public.current_user_flat_id());

create policy "Členové zakládají platby dle role"
  on public.payments for insert
  with check (
    flat_id = public.current_user_flat_id()
    and from_user_id <> to_user_id
    and (
      (from_user_id = auth.uid() and status = 'pending')
      or (to_user_id = auth.uid() and status = 'confirmed')
    )
  );

create policy "Příjemce nebo vlastník potvrzuje platbu"
  on public.payments for update
  using (
    flat_id = public.current_user_flat_id()
    and (to_user_id = auth.uid() or public.is_current_user_owner())
  )
  with check (flat_id = public.current_user_flat_id());

create policy "Oprávněný člen maže platbu"
  on public.payments for delete
  using (
    flat_id = public.current_user_flat_id()
    and (
      to_user_id = auth.uid()
      or public.is_current_user_owner()
      or (from_user_id = auth.uid() and status = 'pending')
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Realtime Publications
-- ----------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['shopping_items', 'tasks', 'task_templates', 'expenses', 'payments'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
