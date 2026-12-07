# Bunkr

Mobile-first webová aplikace (PWA) pro správu společného bydlení: domácí úkoly s body, sdílený nákupní seznam s živou synchronizací, evidence výdajů a pravidla bytu.

## Technologie

- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS**
- **Supabase** (PostgreSQL, Auth, Row Level Security, Realtime)
- **Vercel** (hosting)

## Konfigurace a lokální spuštění

### 1. Databáze (Supabase)

Spusťte SQL skript [`supabase/schema.sql`](./supabase/schema.sql) v Supabase SQL Editoru. Skript vytvoří všechny tabulky, RPC funkce, RLS politiky i Realtime publikace pro tabulky `shopping_items` a `tasks`.

### 2. Proměnné prostředí

```bash
cp .env.local.example .env.local
```

Do `.env.local` doplňte hodnoty z nastavení Supabase projektu (**Project Settings → API**):

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

### 3. Spuštění vývojového serveru

```bash
npm install
npm run dev
```

Aplikace běží na `http://localhost:3000`.

## Nasazení

Repozitář lze nasadit přímo na Vercel po nastavení proměnných prostředí `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
