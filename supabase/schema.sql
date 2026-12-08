-- ============================================================================
-- Bunkr — Supabase PostgreSQL Schema, RPC Functions, RLS & Realtime
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

create table if not exists public.flats (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  invite_code text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  avatar_url text,
  flat_id uuid references public.flats(id) on delete set null,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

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

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  flat_id uuid not null references public.flats(id) on delete cascade,
  template_id uuid references public.task_templates(id) on delete set null,
  assignee_id uuid references public.profiles(id) on delete set null,
  title text not null,
  description text,
  points integer not null default 3 check (points between 1 and 50),
  week_start date not null,
  recurrence text not null default 'weekly' check (recurrence in ('once', 'weekly', 'monthly')),
  completed boolean not null default false,
  completed_at timestamptz,
  skipped boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  flat_id uuid not null references public.flats(id) on delete cascade,
  title text not null,
  quantity text,
  bought boolean not null default false,
  added_by uuid references public.profiles(id) on delete set null,
  bought_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  flat_id uuid not null references public.flats(id) on delete cascade,
  paid_by uuid not null references public.profiles(id) on delete cascade,
  description text not null,
  amount numeric(10, 2) not null check (amount > 0),
  expense_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.expense_shares (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses(id) on delete cascade,
  debtor_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  flat_id uuid not null references public.flats(id) on delete cascade,
  from_user_id uuid not null references public.profiles(id) on delete cascade,
  to_user_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  status text not null default 'confirmed' check (status in ('pending', 'confirmed')),
  created_at timestamptz not null default now()
);

create table if not exists public.rules (
  id uuid primary key default gen_random_uuid(),
  flat_id uuid not null references public.flats(id) on delete cascade,
  content text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_flat_id on public.profiles(flat_id);
create index if not exists idx_task_templates_flat_active on public.task_templates(flat_id, active);
create index if not exists idx_tasks_flat_week on public.tasks(flat_id, week_start);
create unique index if not exists idx_tasks_template_week_unique
  on public.tasks(template_id, week_start)
  where template_id is not null;
create index if not exists idx_shopping_flat on public.shopping_items(flat_id, bought);
create index if not exists idx_expenses_flat on public.expenses(flat_id, expense_date desc);
create index if not exists idx_expense_shares_expense on public.expense_shares(expense_id);
create index if not exists idx_payments_flat on public.payments(flat_id, created_at desc);
create index if not exists idx_rules_flat on public.rules(flat_id, created_at);

-- ----------------------------------------------------------------------------
-- 2. Auth User -> Profile Trigger
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. RLS Helpers & RPC Functions
-- ----------------------------------------------------------------------------

create or replace function public.current_user_flat_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select flat_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_current_user_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and flat_id is not null
      and role = 'owner'
  );
$$;

create or replace function public.generate_invite_code()
returns text
language plpgsql
as $$
declare
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(chars, floor(random() * length(chars) + 1)::int, 1);
    end loop;
    exit when not exists (select 1 from public.flats where invite_code = code);
  end loop;
  return code;
end;
$$;

create or replace function public.create_flat(p_name text, p_address text default null)
returns public.flats
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_flat public.flats;
begin
  if v_user_id is null then
    raise exception 'Nejste přihlášeni.';
  end if;

  if trim(coalesce(p_name, '')) = '' then
    raise exception 'Název bytu nesmí být prázdný.';
  end if;

  insert into public.flats (name, address, invite_code)
  values (trim(p_name), nullif(trim(coalesce(p_address, '')), ''), public.generate_invite_code())
  returning * into v_flat;

  update public.profiles
  set flat_id = v_flat.id,
      role = 'owner',
      joined_at = now()
  where id = v_user_id;

  return v_flat;
end;
$$;

create or replace function public.join_flat_by_code(p_code text)
returns public.flats
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_flat public.flats;
begin
  if v_user_id is null then
    raise exception 'Nejste přihlášeni.';
  end if;

  select * into v_flat
  from public.flats
  where upper(invite_code) = upper(trim(coalesce(p_code, '')));

  if v_flat.id is null then
    raise exception 'Byt s tímto kódem neexistuje.';
  end if;

  update public.profiles
  set flat_id = v_flat.id,
      role = case when flat_id = v_flat.id then role else 'member' end,
      joined_at = case when flat_id = v_flat.id then joined_at else now() end
  where id = v_user_id;

  return v_flat;
end;
$$;

create or replace function public.kick_member(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_flat_id uuid := public.current_user_flat_id();
begin
  if not public.is_current_user_owner() then
    raise exception 'Pouze vlastník bytu může odebírat členy.';
  end if;

  if p_member_id = auth.uid() then
    raise exception 'Vlastník nemůže odebrat sám sebe.';
  end if;

  update public.profiles
  set flat_id = null,
      role = 'member'
  where id = p_member_id
    and flat_id = v_flat_id;
end;
$$;

create or replace function public.leave_flat()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_current_user_owner() then
    raise exception 'Vlastník nemůže byt opustit.';
  end if;

  update public.profiles
  set flat_id = null,
      role = 'member'
  where id = auth.uid();
end;
$$;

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

-- ----------------------------------------------------------------------------
-- 4. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.flats enable row level security;
alter table public.profiles enable row level security;
alter table public.task_templates enable row level security;
alter table public.tasks enable row level security;
alter table public.shopping_items enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.payments enable row level security;
alter table public.rules enable row level security;

drop policy if exists "Členové vidí svůj byt" on public.flats;
create policy "Členové vidí svůj byt"
  on public.flats for select
  using (id = public.current_user_flat_id());

drop policy if exists "Vlastník může upravit byt" on public.flats;
create policy "Vlastník může upravit byt"
  on public.flats for update
  using (id = public.current_user_flat_id() and public.is_current_user_owner());

drop policy if exists "Uživatel vidí sebe a spolubydlící" on public.profiles;
create policy "Uživatel vidí sebe a spolubydlící"
  on public.profiles for select
  using (
    id = auth.uid()
    or (flat_id is not null and flat_id = public.current_user_flat_id())
  );

drop policy if exists "Uživatel upravuje vlastní profil" on public.profiles;
create policy "Uživatel upravuje vlastní profil"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "Členové spravují šablony úkolů bytu" on public.task_templates;
create policy "Členové spravují šablony úkolů bytu"
  on public.task_templates for all
  using (flat_id = public.current_user_flat_id())
  with check (flat_id = public.current_user_flat_id());

drop policy if exists "Členové spravují úkoly bytu" on public.tasks;
create policy "Členové spravují úkoly bytu"
  on public.tasks for all
  using (flat_id = public.current_user_flat_id())
  with check (flat_id = public.current_user_flat_id());

drop policy if exists "Členové spravují nákupy bytu" on public.shopping_items;
create policy "Členové spravují nákupy bytu"
  on public.shopping_items for all
  using (flat_id = public.current_user_flat_id())
  with check (flat_id = public.current_user_flat_id());

drop policy if exists "Členové čtou výdaje bytu" on public.expenses;
create policy "Členové čtou výdaje bytu"
  on public.expenses for select
  using (flat_id = public.current_user_flat_id());

drop policy if exists "Členové přidávají výdaje bytu" on public.expenses;
create policy "Členové přidávají výdaje bytu"
  on public.expenses for insert
  with check (flat_id = public.current_user_flat_id());

drop policy if exists "Autor nebo vlastník upravuje výdaj" on public.expenses;
create policy "Autor nebo vlastník upravuje výdaj"
  on public.expenses for update
  using (
    flat_id = public.current_user_flat_id()
    and (paid_by = auth.uid() or public.is_current_user_owner())
  )
  with check (flat_id = public.current_user_flat_id());

drop policy if exists "Autor nebo vlastník maže výdaj" on public.expenses;
create policy "Autor nebo vlastník maže výdaj"
  on public.expenses for delete
  using (
    flat_id = public.current_user_flat_id()
    and (paid_by = auth.uid() or public.is_current_user_owner())
  );

drop policy if exists "Členové čtou podíly výdajů bytu" on public.expense_shares;
create policy "Členové čtou podíly výdajů bytu"
  on public.expense_shares for select
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_shares.expense_id
        and e.flat_id = public.current_user_flat_id()
    )
  );

drop policy if exists "Členové přidávají podíly výdajů bytu" on public.expense_shares;
create policy "Členové přidávají podíly výdajů bytu"
  on public.expense_shares for insert
  with check (
    exists (
      select 1 from public.expenses e
      where e.id = expense_shares.expense_id
        and e.flat_id = public.current_user_flat_id()
    )
  );

drop policy if exists "Autor nebo vlastník upravuje podíly výdaje" on public.expense_shares;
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

drop policy if exists "Autor nebo vlastník maže podíly výdaje" on public.expense_shares;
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

drop policy if exists "Členové čtou platby bytu" on public.payments;
create policy "Členové čtou platby bytu"
  on public.payments for select
  using (flat_id = public.current_user_flat_id());

drop policy if exists "Členové zakládají platby dle role" on public.payments;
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

drop policy if exists "Příjemce nebo vlastník potvrzuje platbu" on public.payments;
create policy "Příjemce nebo vlastník potvrzuje platbu"
  on public.payments for update
  using (
    flat_id = public.current_user_flat_id()
    and (to_user_id = auth.uid() or public.is_current_user_owner())
  )
  with check (flat_id = public.current_user_flat_id());

drop policy if exists "Oprávněný člen maže platbu" on public.payments;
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

drop policy if exists "Členové čtou pravidla bytu" on public.rules;
create policy "Členové čtou pravidla bytu"
  on public.rules for select
  using (flat_id = public.current_user_flat_id());

drop policy if exists "Vlastník spravuje pravidla bytu" on public.rules;
create policy "Vlastník spravuje pravidla bytu"
  on public.rules for insert
  with check (flat_id = public.current_user_flat_id() and public.is_current_user_owner());

drop policy if exists "Vlastník upravuje pravidla bytu" on public.rules;
create policy "Vlastník upravuje pravidla bytu"
  on public.rules for update
  using (flat_id = public.current_user_flat_id() and public.is_current_user_owner());

drop policy if exists "Vlastník maže pravidla bytu" on public.rules;
create policy "Vlastník maže pravidla bytu"
  on public.rules for delete
  using (flat_id = public.current_user_flat_id() and public.is_current_user_owner());

-- ----------------------------------------------------------------------------
-- 5. Realtime Publications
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
