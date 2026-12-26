-- 保存コーデ用テーブル（Supabase SQL Editorで実行してください）
create table if not exists public.outfits (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    name text not null check (char_length(name) between 1 and 40),
    items jsonb not null,
    created_at timestamptz not null default now(),
    constraint outfits_items_array check (jsonb_typeof(items) = 'array')
);

alter table public.outfits enable row level security;

grant select, insert, update, delete on public.outfits to authenticated;

drop policy if exists "本人のコーデだけ参照" on public.outfits;
drop policy if exists "本人のコーデだけ追加" on public.outfits;
drop policy if exists "本人のコーデだけ更新" on public.outfits;
drop policy if exists "本人のコーデだけ削除" on public.outfits;

create policy "本人のコーデだけ参照"
    on public.outfits for select
    to authenticated
    using (auth.uid() = user_id);

create policy "本人のコーデだけ追加"
    on public.outfits for insert
    to authenticated
    with check (auth.uid() = user_id);

create policy "本人のコーデだけ更新"
    on public.outfits for update
    to authenticated
    using (auth.uid() = user_id)
    with check (auth.uid() = user_id);

create policy "本人のコーデだけ削除"
    on public.outfits for delete
    to authenticated
    using (auth.uid() = user_id);
