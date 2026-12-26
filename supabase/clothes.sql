-- clothesテーブルに服の詳細を保存するための列を追加
alter table public.clothes
  add column if not exists name text,
  add column if not exists color text,
  add column if not exists seasons text[],
  add column if not exists memo text;

-- 空配列を既存行の既定値にする
update public.clothes
set seasons = '{}'::text[]
where seasons is null;

alter table public.clothes
  alter column seasons set default '{}'::text[];
