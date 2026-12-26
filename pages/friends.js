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
  const others = people.filter((p) => !requests.includes(p) && !mine.includes(p) && (p.name || '').toLowerCase().includes(search.toLowerCase()));
  const section = (title, list, empty, extra) => (
    <Card>
      <h2 className="mb-2 text-xl font-bold">{title}</h2>
      {extra}
      <PeopleList people={list} friends={friends} empty={empty} />
    </Card>
  );

  return (
    <>
      <h1 className="page-title">Friends</h1>
      {requests.length > 0 && section('Friend requests', requests, '')}
      {section('Your friends', mine, 'No friends yet.')}
      {section('Find people', others, 'Nobody found.',
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search people" className="field mb-2" />)}
    </>
  );
}
