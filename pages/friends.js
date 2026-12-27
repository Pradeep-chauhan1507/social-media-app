import { useEffect, useState } from 'react';
import Card from '../components/Card';
import { PeopleList, useFriendships } from '../components/People';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';

export default function Friends() {
  const { userId } = useApp();
  const friends = useFriendships();
  const [people, setPeople] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    supabase.from('profiles').select('id, name, avatar').neq('id', userId).order('name').limit(500)
      .then(({ data }) => setPeople(data || []));
  }, [userId]);

  const requests = people.filter((p) => { const r = friends.find(p.id); return r?.status === 'pending' && r.addressee === userId; });
  const mine = people.filter((p) => friends.find(p.id)?.status === 'accepted');
  const others = people.filter((p) => !requests.includes(p) && !mine.includes(p));
  const term = search.trim().toLowerCase();
  const matches = people.filter((p) => (p.name || '').toLowerCase().includes(term));
  const section = (title, list, empty) => (
    <Card>
      <h2 className="mb-2 text-xl font-bold">{title}</h2>
      <PeopleList people={list} friends={friends} empty={empty} />
    </Card>
  );

  return (
    <>
      <h1 className="page-title">Friends</h1>
      <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people by name"
        aria-label="Search people" className="field mb-4 shadow-md shadow-gray-300" />
      {term ? section('Search results', matches, 'Nobody found. People appear here after they have logged in once.') : (
        <>
          {requests.length > 0 && section('Friend requests', requests, '')}
          {section('Your friends', mine, 'No friends yet.')}
          {section('Find people', others, 'Nobody else to add. People appear here after they have logged in once.')}
        </>
      )}
    </>
  );
}