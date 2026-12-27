import { useEffect, useState } from 'react';
import Avatar from './Avatar';
import ErrorNote from './ErrorNote';
import Spinner from './Spinner';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { loadFriends } from '../lib/friends';

export default function SendToFriend({ postId, onClose }) {
  const { userId } = useApp();
  const [friends, setFriends] = useState(null);
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [sent, setSent] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    loadFriends(userId).then(setFriends).catch((e) => { setError(e.message); setFriends([]); });
  }, [userId]);

  async function send(friend) {
    setError('');
    setSent((s) => [...s, friend.id]);
    const { error } = await supabase.from('messages')
      .insert({ sender: userId, recipient: friend.id, post_id: postId, is_post: true, content: note.trim() });
    if (error) {
      setError(error.message);
      setSent((s) => s.filter((id) => id !== friend.id));
    }
  }

  const shown = (friends || []).filter((f) => (f.name || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div role="dialog" aria-label="Send to a friend" className="mt-3 rounded-md border border-gray-200 p-3">
      <div className="mb-2 flex justify-between">
        <h3 className="font-semibold">Send to a friend</h3>
        <button onClick={onClose} className="text-sm text-gray-500 hover:underline">Close</button>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Add a message (optional)" aria-label="Message with post" className="field mb-2" />
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search friends" aria-label="Search friends" className="field mb-2" />
      <ErrorNote>{error}</ErrorNote>
      {!friends && <Spinner />}
      {friends?.length === 0 && <p className="text-sm text-gray-500">Add friends first, then you can send posts to them.</p>}
      <div className="max-h-52 overflow-auto">
        {shown.map((f) => (
          <div key={f.id} className="flex items-center gap-2 py-1">
            <Avatar profile={f} size="sm" />
            <span className="min-w-0 grow truncate text-sm">{f.name}</span>
            <button className="btn btn-primary" disabled={sent.includes(f.id)} onClick={() => send(f)}>{sent.includes(f.id) ? 'Sent' : 'Send'}</button>
          </div>
        ))}
      </div>
    </div>
  );
}