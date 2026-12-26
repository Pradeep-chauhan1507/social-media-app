-- Database setup for react-social-media-app.
-- Run once in a NEW Supabase project: SQL Editor > New query > paste > Run.

create table public.profiles (
  id     uuid primary key references auth.users (id) on delete cascade,
  name   text,
  avatar text,
  cover  text,
  place  text
);

create table public.posts (
  id         bigint generated always as identity primary key,
  author     uuid not null references public.profiles (id) on delete cascade,
  content    text,
  photos     text[],
  parent     bigint references public.posts (id) on delete cascade, -- set for comments
  created_at timestamptz not null default now()
);

-- likes and saved_posts use their own id as primary key on purpose: a
-- (post_id, user_id) primary key would make the app's posts->profiles query ambiguous.
create table public.likes (
  id      bigint generated always as identity primary key,
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid   not null references public.profiles (id) on delete cascade,
  unique (post_id, user_id)
);

create table public.saved_posts (
  id      bigint generated always as identity primary key,
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid   not null references public.profiles (id) on delete cascade,
  unique (post_id, user_id)
);

-- Create a profile automatically when someone signs in for the first time.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, avatar)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', new.email),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Table access
grant select, insert, update, delete on
  public.profiles, public.posts, public.likes, public.saved_posts to authenticated;

alter table public.profiles    enable row level security;
alter table public.posts       enable row level security;
alter table public.likes       enable row level security;
alter table public.saved_posts enable row level security;

create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "edit own profile" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

create policy "read posts" on public.posts for select to authenticated using (true);
create policy "write own posts" on public.posts for insert to authenticated
  with check (auth.uid() = author);

create policy "read likes" on public.likes for select to authenticated using (true);
create policy "add own likes" on public.likes for insert to authenticated
  with check (auth.uid() = user_id);
create policy "remove own likes" on public.likes for delete to authenticated
  using (auth.uid() = user_id);

create policy "own saved posts" on public.saved_posts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Image storage (public to view, signed-in users can upload)
insert into storage.buckets (id, name, public) values
  ('photos', 'photos', true),
  ('avatars', 'avatars', true),
  ('covers', 'covers', true);

create policy "upload images" on storage.objects for insert to authenticated
  with check (bucket_id in ('photos', 'avatars', 'covers'));
