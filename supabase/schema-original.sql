-- Original schema from summer 2026, run once in the Supabase SQL Editor. Do not re-run; later changes are in changes.sql.

create table profiles (
  id uuid references auth.users on delete cascade,
  username text unique not null,
  full_name text,
  neighborhood text,
  zip_code text check (zip_code in ('94601','94602','94603','94604','94605','94606','94607','94608','94609','94610','94611','94612','94613','94614','94615','94617','94618','94619','94620','94621')),
  avatar_url text,
  created_at timestamp default now(),
  primary key (id)
);

create table posts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade,
  content text not null,
  category text check (category in ('general','safety','events','resources')),
  created_at timestamp default now()
);

create table events (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade,
  title text not null,
  description text,
  location text,
  event_date timestamp,
  created_at timestamp default now()
);

create table crime_reports (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  crime_type text check (crime_type in ('theft','assault','vandalism','burglary','other')),
  location text,
  latitude float,
  longitude float,
  reported_at timestamp default now(),
  source text check (source in ('official','community'))
);

create table notifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade,
  message text not null,
  type text check (type in ('crime','event','post')),
  read boolean default false,
  created_at timestamp default now()
);
