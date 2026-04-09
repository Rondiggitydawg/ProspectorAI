-- Create searches table
create table public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  business_type text not null,
  location text not null,
  result_count int not null default 0,
  hot_count int not null default 0,
  prospects jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.searches enable row level security;

-- Users can only read their own rows
create policy "Users can view own searches"
  on public.searches
  for select
  using (auth.uid() = user_id);

-- Users can insert their own rows
create policy "Users can insert own searches"
  on public.searches
  for insert
  with check (auth.uid() = user_id);

-- Create index for rate limiting queries
create index idx_searches_user_created on public.searches (user_id, created_at);
