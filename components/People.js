import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from './Avatar';
import ErrorNote from './ErrorNote';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { check } from '../lib/posts';

export function useFriendships() {
  const { userId } = useApp();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.from('friendships').select('id, requester, addressee, status')
      .or(`requester.eq.${userId},addressee.eq.${userId}`);
    if (error) setError(error.message);
    else setRows(data);
  }, [userId]);

  useEffect(() => { refresh(); }, [refresh]);

  async function run(query) {
    setError('');
    try { check(await query); } catch (e) { setError(e.message); }
    await refresh();
  }

  return {
    error,
    find: (other) => rows.find((r) => r.requester === other || r.addressee === other),
    rows,
    add: (other) => run(supabase.from('friendships').insert({ requester: userId, addressee: other })),
    accept: (row) => run(supabase.from('friendships').update({ status: 'accepted' }).eq('id', row.id)),
    remove: (row) => run(supabase.from('friendships').delete().eq('id', row.id)),
  };
}

export function FriendButton({ otherId, friends }) {
  const { userId } = useApp();
  if (otherId === userId) return null;
  const row = friends.find(otherId);
  if (!row) return <button className="btn btn-primary" onClick={() => friends.add(otherId)}>Add friend</button>;
  if (row.status === 'accepted') {
    return <button className="btn" onClick={() => window.confirm('Remove this friend?') && friends.remove(row)}>Unfriend</button>;
  }
  if (row.requester === userId) return <button className="btn" onClick={() => friends.remove(row)}>Cancel request</button>;
  return (
    <span className="flex gap-2">
      <button className="btn btn-primary" onClick={() => friends.accept(row)}>Accept</button>
      <button className="btn" onClick={() => friends.remove(row)}>Decline</button>
    </span>
  );
}

export function PeopleList({ people, friends, empty }) {
  return (
    <>
      <ErrorNote>{friends.error}</ErrorNote>
      {people.length === 0 && <p className="text-sm text-gray-500">{empty}</p>}
      {people.map((p) => (
        <div key={p.id} className="flex items-center gap-3 border-b border-gray-100 py-3 last:border-0">
          <Link href={`/profile/${p.id}`}><Avatar profile={p} /></Link>
          <Link href={`/profile/${p.id}`} className="min-w-0 grow truncate font-bold hover:underline">{p.name}</Link>
          {friends.find(p.id)?.status === 'accepted' && <Link href={`/messages/${p.id}`} className="btn">Message</Link>}
          <FriendButton otherId={p.id} friends={friends} />
        </div>
      ))}
    </>
  );
}
