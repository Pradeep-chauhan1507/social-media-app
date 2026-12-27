import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Avatar from '../../../components/Avatar';
import Card from '../../../components/Card';
import ErrorNote from '../../../components/ErrorNote';
import Feed from '../../../components/Feed';
import Icon from '../../../components/Icon';
import Spinner from '../../../components/Spinner';
import { FriendButton, PeopleList, useFriendships } from '../../../components/People';
import { useApp } from '../../../lib/app';
import { supabase } from '../../../lib/supabase';
import { loadPosts } from '../../../lib/posts';
import { uploadImage, removeImages } from '../../../lib/storage';

const tabs = [['posts', 'Posts', 'comment'], ['about', 'About', 'user'], ['friends', 'Friends', 'users'], ['photos', 'Photos', 'photo']];

function FriendsTab({ profileId, friends }) {
  const [people, setPeople] = useState(null);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('friendships').select('requester, addressee')
        .eq('status', 'accepted').or(`requester.eq.${profileId},addressee.eq.${profileId}`);
      const ids = (data || []).map((r) => (r.requester === profileId ? r.addressee : r.requester));
      if (!ids.length) return setPeople([]);
      const result = await supabase.from('profiles').select('id, name, avatar').in('id', ids).order('name');
      setPeople(result.data || []);
    })();
  }, [profileId, friends.rows]);
  return (
    <Card>
      <h2 className="mb-2 text-2xl">Friends</h2>
      {people ? <PeopleList people={people} friends={friends} empty="No friends yet." /> : <Spinner />}
    </Card>
  );
}

function PhotosTab({ profileId }) {
  const [photos, setPhotos] = useState(null);
  useEffect(() => {
    supabase.from('posts').select('photos').eq('author', profileId).is('parent', null)
      .order('created_at', { ascending: false })
      .then(({ data }) => setPhotos((data || []).flatMap((p) => p.photos || [])));
  }, [profileId]);
  if (!photos) return <Spinner />;
  return (
    <Card>
      {photos.length === 0 && <p className="text-sm text-gray-500">No photos yet.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {photos.map((url) => (
          <a key={url} href={url} target="_blank" rel="noreferrer">
            <img src={url} alt="Shared photo" className="h-40 w-full rounded-md object-cover shadow-md" />
          </a>
        ))}
      </div>
    </Card>
  );
}

function Profile({ profileId, tab }) {
  const { userId, refreshProfile } = useApp();
  const friends = useFriendships();
  const [profile, setProfile] = useState(undefined);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const mine = profileId === userId;

  const fetchProfile = useCallback(async () => {
    const { data } = await supabase.from('profiles').select().eq('id', profileId).maybeSingle();
    setProfile(data);
  }, [profileId]);
  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const load = useCallback(() => loadPosts(userId, (q) => q.eq('author', profileId)), [userId, profileId]);

  async function changeImage(event, bucket, column) {
    const input = event.target;
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    setError(''); setBusy(column);
    try {
      const url = await uploadImage(bucket, userId, file);
      const { error } = await supabase.from('profiles').update({ [column]: url }).eq('id', userId);
      if (error) throw new Error(error.message);
      if (profile[column]) await removeImages(bucket, [profile[column]]);
      await Promise.all([fetchProfile(), refreshProfile()]);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(e.message);
    }
    setBusy('');
  }

  async function save(event) {
    event.preventDefault();
    const values = { name: form.name.trim(), place: form.place.trim(), bio: form.bio.trim() };
    if (!values.name) return setError('Your name cannot be empty.');
    setError('');
    const { error } = await supabase.from('profiles').update(values).eq('id', userId);
    if (error) return setError(error.message);
    setForm(null);
    await Promise.all([fetchProfile(), refreshProfile()]);
    setVersion((v) => v + 1);
  }

  if (profile === undefined) return <Spinner />;
  if (!profile) return <Card>This profile does not exist.</Card>;

  const edit = () => setForm({ name: profile.name || '', place: profile.place || '', bio: profile.bio || '' });
  const field = (key, label, max) => (
    <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} maxLength={max}
      aria-label={label} placeholder={label} className="field" />
  );

  return (
    <>
      <Card noPadding className="overflow-hidden">
        <div className="relative h-40 bg-gradient-to-r from-blue-200 to-indigo-200">
          {profile.cover && <img src={profile.cover} alt="Cover" className="h-full w-full object-cover" />}
          {mine && (
            <label className="btn absolute bottom-2 right-2 cursor-pointer">
              <input type="file" accept="image/*" className="sr-only" aria-label="Change cover image" onChange={(e) => changeImage(e, 'covers', 'cover')} />
              <Icon name="camera" className="h-5 w-5" />{busy === 'cover' ? 'Uploading…' : 'Change cover'}
            </label>
          )}
        </div>
        <div className="px-4">
          <div className="flex items-end justify-between gap-2">
            <div className="relative -mt-12 rounded-full ring-4 ring-white md:-mt-16">
              <Avatar profile={profile} size="lg" />
              {mine && (
                <label className="absolute bottom-0 right-0 cursor-pointer rounded-full bg-white p-2 shadow-md">
                  <input type="file" accept="image/*" className="sr-only" aria-label="Change profile photo" onChange={(e) => changeImage(e, 'avatars', 'avatar')} />
                  <Icon name="camera" className="h-5 w-5" />
                </label>
              )}
              {busy === 'avatar' && <div className="absolute inset-0 flex items-center rounded-full bg-white/70"><Spinner /></div>}
            </div>
            <div className="flex flex-wrap justify-end gap-2 pb-2">
              {mine ? !form && <button className="btn" onClick={edit}>Edit profile</button> : (
                <>
                  {friends.find(profileId)?.status === 'accepted' && <Link href={`/messages/${profileId}`} className="btn">Message</Link>}
                  <FriendButton otherId={profileId} friends={friends} />
                </>
              )}
            </div>
          </div>
          {form ? (
            <form onSubmit={save} className="mt-3 space-y-2">
              {field('name', 'Your name', 80)}
              {field('place', 'Your location', 100)}
              <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} maxLength={1000} rows={3}
                aria-label="About you" placeholder="About you" className="field" />
              <div className="flex gap-2">
                <button className="btn btn-primary">Save profile</button>
                <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button>
              </div>
            </form>
          ) : (
            <div className="mt-2">
              <h1 className="break-words text-3xl font-bold">{profile.name}</h1>
              <p className="text-gray-500">{profile.place || 'Internet'}</p>
            </div>
          )}
          <ErrorNote>{error || friends.error}</ErrorNote>
          <nav className="mt-4 flex">
            {tabs.map(([key, label, icon]) => (
              <Link key={key} href={`/profile/${profileId}/${key}`} aria-label={label}
                className={`flex items-center gap-1 border-b-4 px-3 py-1 sm:px-4 ${tab === key ? 'border-socialBlue font-bold text-socialBlue' : 'border-white'}`}>
                <Icon name={icon} /><span className="hidden sm:block">{label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </Card>
      {tab === 'posts' && <Feed load={load} version={version} empty="No posts yet." />}
      {tab === 'about' && (
        <Card>
          <h2 className="mb-2 text-2xl">About {mine ? 'me' : profile.name}</h2>
          <p className="whitespace-pre-wrap break-words text-sm">{profile.bio || 'Nothing here yet.'}</p>
          {mine && !form && <button className="btn mt-3" onClick={edit}>Edit</button>}
        </Card>
      )}
      {tab === 'friends' && <FriendsTab profileId={profileId} friends={friends} />}
      {tab === 'photos' && <PhotosTab profileId={profileId} />}
    </>
  );
}

export default function ProfilePage() {
  const { query } = useRouter();
  if (!query.id) return <Spinner />;
  const tab = tabs.some(([key]) => key === query.tab?.[0]) ? query.tab[0] : 'posts';
  return <Profile profileId={query.id} tab={tab} />;
}
