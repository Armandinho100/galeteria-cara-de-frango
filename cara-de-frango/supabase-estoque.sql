alter table public.assados add column if not exists fechado boolean not null default false;
alter table public.fechamentos add column if not exists estoque jsonb;
