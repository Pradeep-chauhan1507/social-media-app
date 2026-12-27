import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Avatar from '../../components/Avatar';
import Card from '../../components/Card';
import ErrorNote from '../../components/ErrorNote';
import Icon from '../../components/Icon';
import Spinner from '../../components/Spinner';
import { useApp } from '../../lib/app';
import { supabase } from '../../lib/supabase';
import { loadFriends } from '../../lib/friends';
import { timeAgo } from '../../lib/time';

const REFRESH_MS = 3000;

function Inbox() {
  const { userId } = useApp();
  const [friends, setFriends] = useState(null);
  const [recent, setRecent] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [list, result] = await Promise.all([
          loadFriends(userId),
          supabase.from('messages').select('id, sender, recipient, content, is_post, read, created_at')
            .order('id', { ascending: false }).limit(200),
        ]);
        if (result.error) throw new Error(result.error.message);
        if (active) { setFriends(list); setRecent(result.data); setError(''); }
      } catch (e) {
        if (active) { setError(e.message); setFriends((f) => f || []); }
      }
    };
    load();
    const timer = setInterval(load, REFRESH_MS * 2);
    return () => { active = false; clearInterval(timer); };
  }, [userId]);

  if (!friends) return <Spinner />;
  const rows = friends
    .filter((f) => (f.name || '').toLowerCase().includes(search.toLowerCase()))
    .map((f) => ({
      ...f,
      last: recent.find((m) => m.sender === f.id || m.recipient === f.id),
      unread: recent.filter((m) => m.sender === f.id && !m.read).length,
    }))
    .sort((a, b) => (b.last?.id || 0) - (a.last?.id || 0));

  return (
    <>
      <h1 className="page-title">Messages</h1>
      <Card>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search friends" aria-label="Search friends" className="field mb-2" />
        <ErrorNote>{error}</ErrorNote>
        {friends.length === 0 && (
          <p className="text-sm text-gray-500">You can chat once you have friends. <Link href="/friends" className="text-socialBlue underline">Find people</Link></p>
        )}
        {rows.map((f) => (
          <Link key={f.id} href={`/messages/${f.id}`} className="flex items-center gap-3 border-b border-gray-100 py-3 last:border-0 hover:bg-blue-50">
            <Avatar profile={f} />
            <span className="min-w-0 grow">
              <span className="block truncate font-bold">{f.name}</span>
              <span className="block truncate text-sm text-gray-500">
                {f.last ? `${f.last.sender === userId ? 'You: ' : ''}${f.last.content || 'Sent a post'}` : 'Say hello'}
              </span>
            </span>
            {f.unread > 0 && <span className="rounded-full bg-red-500 px-2 text-xs text-white">{f.unread}</span>}
          </Link>
        ))}
      </Card>
    </>
  );
}

function SharedPost({ message }) {
  const post = message.post;
  if (!post) return <p className="text-sm italic opacity-70">This post is no longer available.</p>;
  return (
    <Link href={`/post/${post.id}`} className="mb-1 block rounded-md bg-white p-2 text-gray-800 shadow-sm">
      <span className="block text-xs font-semibold">Post by {post.profile.name}</span>
      {post.photos?.[0] && <img src={post.photos[0]} alt="Shared post" className="my-1 max-h-40 rounded" />}
      <span className="block max-w-xs truncate text-sm">{post.content || 'Open post'}</span>
    </Link>
  );
}

function Chat({ otherId }) {
  const { userId, refreshUnread } = useApp();
  const [other, setOther] = useState(undefined);
  const [isFriend, setIsFriend] = useState(true);
  const [messages, setMessages] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bottom = useRef(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('messages')
      .select('id, sender, content, is_post, read, created_at, post:posts(id, content, photos, profile:profiles!posts_author_fkey(name))')
      .or(`and(sender.eq.${userId},recipient.eq.${otherId}),and(sender.eq.${otherId},recipient.eq.${userId})`)
      .order('id', { ascending: false }).limit(100);
    if (error) return setError(error.message);
    setMessages([...data].reverse());
    if (data.some((m) => m.sender === otherId && !m.read)) {
      await supabase.from('messages').update({ read: true }).eq('sender', otherId).eq('recipient', userId).eq('read', false);
      refreshUnread();
    }
  }, [userId, otherId, refreshUnread]);

  useEffect(() => {
    supabase.from('profiles').select('id, name, avatar').eq('id', otherId).maybeSingle().then(({ data }) => setOther(data));
    loadFriends(userId).then((list) => setIsFriend(list.some((f) => f.id === otherId))).catch(() => {});
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [userId, otherId, load]);

  const lastId = messages?.at(-1)?.id;
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'nearest' }); }, [lastId]);

  async function send(event) {
    event.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    setBusy(true); setError('');
    const { error } = await supabase.from('messages').insert({ sender: userId, recipient: otherId, content });
    if (error) setError(`Message not sent: ${error.message}`);
    else { setText(''); await load(); }
    setBusy(false);
  }

  async function remove(id) {
    if (!window.confirm('Delete this message for both of you?')) return;
    const { error } = await supabase.from('messages').delete().eq('id', id);
    if (error) setError(error.message);
    else load();
  }

  if (other === undefined || !messages) return <Spinner />;
  if (!other) return <Card>This person does not exist.</Card>;

  return (
    <Card noPadding className="flex h-[calc(100dvh-7rem)] flex-col md:h-[80vh]">
      <div className="flex items-center gap-3 border-b border-gray-100 p-3">
        <Link href="/messages" aria-label="Back to messages" className="text-2xl text-gray-400">‹</Link>
        <Link href={`/profile/${other.id}`}><Avatar profile={other} size="sm" /></Link>
        <Link href={`/profile/${other.id}`} className="truncate font-bold hover:underline">{other.name}</Link>
      </div>
      <div className="grow space-y-2 overflow-y-auto p-3">
        {messages.length === 0 && <p className="text-center text-sm text-gray-400">No messages yet.</p>}
        {messages.map((m) => {
          const mine = m.sender === userId;
          return (
            <div key={m.id} className={`group flex items-center gap-1 ${mine ? 'justify-end' : ''}`}>
              {mine && (
                <button onClick={() => remove(m.id)} aria-label="Delete message" className="text-gray-300 hover:text-red-500">
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              )}
              <div className={`max-w-[75%] rounded-2xl px-3 py-2 ${mine ? 'bg-socialBlue text-white' : 'bg-gray-100'}`}>
                {m.is_post && <SharedPost message={m} />}
                {m.content && <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>}
                <p className="text-right text-[10px] opacity-60">{timeAgo(m.created_at)}{mine && m.read ? ' · Seen' : ''}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      <div className="border-t border-gray-100 p-3">
        <ErrorNote>{error}</ErrorNote>
        {isFriend ? (
          <form onSubmit={send} className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label="Message" placeholder="Type a message" className="field !rounded-full" />
            <button aria-label="Send message" disabled={busy || !text.trim()} className="text-socialBlue disabled:text-gray-300"><Icon name="send" /></button>
          </form>
        ) : <p className="text-center text-sm text-gray-500">You can only message friends.</p>}
      </div>
    </Card>
  );
}

export default function Messages() {
  const { query, isReady } = useRouter();
  if (!isReady) return <Spinner />;
  const otherId = query.id?.[0];
  if (!otherId) return <Inbox />;
  if (!/^[0-9a-f-]{36}$/i.test(otherId)) return <Card>This person does not exist.</Card>;
  return <Chat key={otherId} otherId={otherId} />;
}