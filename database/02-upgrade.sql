-- Run after 01-setup.sql (SQL Editor > New query > paste > Run). Safe to run again.

alter table public.profiles add column if not exists bio text;
alter table public.posts add column if not exists location text;
alter table public.posts add column if not exists mood text;
alter table public.posts add column if not exists tagged uuid[] not null default '{}';
alter table public.posts add column if not exists is_share boolean not null default false;
alter table public.posts add column if not exists shared_post_id bigint references public.posts (id) on delete set null;

-- Profiles for anyone who signed in before 01-setup.sql was run.
insert into public.profiles (id, name, avatar)
select id, coalesce(raw_user_meta_data ->> 'name', email), raw_user_meta_data ->> 'avatar_url'
from auth.users
on conflict (id) do nothing;

create table if not exists public.hidden_posts (
  id      bigint generated always as identity primary key,
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid   not null references public.profiles (id) on delete cascade,
  unique (post_id, user_id)
);
create table if not exists public.post_subscriptions (
  id      bigint generated always as identity primary key,
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid   not null references public.profiles (id) on delete cascade,
  unique (post_id, user_id)
);
create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  post_id    bigint not null references public.posts (id) on delete cascade,
  user_id    uuid   not null references public.profiles (id) on delete cascade,
  reason     text   not null,
  created_at timestamptz not null default now()
);
create table if not exists public.friendships (
  id         bigint generated always as identity primary key,
  requester  uuid not null references public.profiles (id) on delete cascade,
  addressee  uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index if not exists friendships_pair
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create table if not exists public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  actor      uuid not null references public.profiles (id) on delete cascade,
  type       text not null,
  post_id    bigint references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  read       boolean not null default false
);

-- Notifications are created only by the database, never directly by the app.
create or replace function public.notify(to_user uuid, from_user uuid, kind text, post bigint)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, actor, type, post_id)
  select to_user, from_user, kind, post
  where to_user <> from_user and exists (select 1 from public.profiles where id = to_user);
$$;
revoke execute on function public.notify(uuid, uuid, text, bigint) from public, anon, authenticated;

create or replace function public.on_like() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- liking, unliking and liking again notifies only once
  if not exists (select 1 from public.notifications where actor = new.user_id and post_id = new.post_id and type = 'like') then
    perform public.notify((select author from public.posts where id = new.post_id), new.user_id, 'like', new.post_id);
  end if;
  return new;
end; $$;

create or replace function public.on_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; person uuid;
begin
  if new.parent is not null then
    select author into owner from public.posts where id = new.parent;
    perform public.notify(owner, new.author, 'comment', new.parent);
    for person in select user_id from public.post_subscriptions where post_id = new.parent and user_id <> owner loop
      perform public.notify(person, new.author, 'follow_comment', new.parent);
    end loop;
  elsif new.shared_post_id is not null then
    perform public.notify((select author from public.posts where id = new.shared_post_id), new.author, 'share', new.id);
  end if;
  if new.parent is null then
    for person in select distinct unnest(new.tagged) loop
      perform public.notify(person, new.author, 'tag', new.id);
    end loop;
  end if;
  return new;
end; $$;

create or replace function public.on_friendship() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(new.addressee, new.requester, 'friend_request', null);
  elsif new.status = 'accepted' and old.status <> 'accepted' then
    perform public.notify(new.requester, new.addressee, 'friend_accept', null);
  end if;
  return new;
end; $$;

drop trigger if exists likes_notify on public.likes;
create trigger likes_notify after insert on public.likes for each row execute function public.on_like();
drop trigger if exists posts_notify on public.posts;
create trigger posts_notify after insert on public.posts for each row execute function public.on_post();
drop trigger if exists friendships_notify on public.friendships;
create trigger friendships_notify after insert or update on public.friendships for each row execute function public.on_friendship();

-- Access rules
grant select, insert, delete on public.hidden_posts, public.post_subscriptions, public.reports, public.friendships to authenticated;
revoke update on public.friendships, public.notifications from anon, authenticated;
revoke insert on public.notifications from anon, authenticated;
grant update (status) on public.friendships to authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read) on public.notifications to authenticated;

alter table public.hidden_posts       enable row level security;
alter table public.post_subscriptions enable row level security;
alter table public.reports            enable row level security;
alter table public.friendships        enable row level security;
alter table public.notifications      enable row level security;

drop policy if exists "own hidden" on public.hidden_posts;
create policy "own hidden" on public.hidden_posts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own subscriptions" on public.post_subscriptions;
create policy "own subscriptions" on public.post_subscriptions for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own reports" on public.reports;
create policy "own reports" on public.reports for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "read friendships" on public.friendships;
create policy "read friendships" on public.friendships for select to authenticated
  using (status = 'accepted' or auth.uid() in (requester, addressee));
drop policy if exists "send request" on public.friendships;
create policy "send request" on public.friendships for insert to authenticated
  with check (auth.uid() = requester and status = 'pending');
drop policy if exists "accept request" on public.friendships;
create policy "accept request" on public.friendships for update to authenticated
  using (auth.uid() = addressee) with check (auth.uid() = addressee);
drop policy if exists "remove friendship" on public.friendships;
create policy "remove friendship" on public.friendships for delete to authenticated
  using (auth.uid() in (requester, addressee));

drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Delete your own posts and comments, and comments on your posts.
create or replace function public.post_author(post bigint) returns uuid
language sql stable security definer set search_path = '' as $$
  select author from public.posts where id = post;
$$;
drop policy if exists "delete posts" on public.posts;
create policy "delete posts" on public.posts for delete to authenticated
  using (auth.uid() = author or auth.uid() = public.post_author(parent));

-- Images: each user can only add and remove files inside their own folder.
drop policy if exists "upload images" on storage.objects;
create policy "upload images" on storage.objects for insert to authenticated
  with check (bucket_id in ('photos', 'avatars', 'covers') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "see own images" on storage.objects;
create policy "see own images" on storage.objects for select to authenticated
  using (bucket_id in ('photos', 'avatars', 'covers') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "delete own images" on storage.objects;
create policy "delete own images" on storage.objects for delete to authenticated
  using (bucket_id in ('photos', 'avatars', 'covers') and (storage.foldername(name))[1] = auth.uid()::text);

update storage.buckets
set file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/gif', 'image/webp']
where id in ('photos', 'avatars', 'covers');

notify pgrst, 'reload schema';
