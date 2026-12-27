import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Avatar from './Avatar';
import Card from './Card';
import ErrorNote from './ErrorNote';
import Icon from './Icon';
import SendToFriend from './SendToFriend';
import Spinner from './Spinner';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { POST_FIELDS, check } from '../lib/posts';
import { uploadImage, removeImages } from '../lib/storage';
import { timeAgo } from '../lib/time';

function Photos({ urls }) {
  if (!urls?.length) return null;
  return (
    <div className={`mt-2 grid gap-2 ${urls.length > 1 ? 'grid-cols-2' : ''}`}>
      {urls.map((url) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img src={url} alt="Post attachment" className="max-h-96 w-full rounded-md object-cover" />
        </a>
      ))}
    </div>
  );
}

function Author({ profile }) {
  return <Link href={`/profile/${profile.id}`} className="mr-1 font-semibold hover:underline">{profile.name}</Link>;
}

export default function PostCard({ post, onChange }) {
  const { userId, profile: me } = useApp();
  const [likes, setLikes] = useState([]);
  const [comments, setComments] = useState([]);
  const [shares, setShares] = useState(0);
  const [saved, setSaved] = useState(false);
  const [notify, setNotify] = useState(false);
  const [original, setOriginal] = useState(undefined);
  const [tagged, setTagged] = useState([]);
  const [menu, setMenu] = useState('');
  const [text, setText] = useState('');
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const menuRef = useRef(null);
  const shareRef = useRef(null);
  const commentRef = useRef(null);
  const mine = post.author === userId;
  const id = post.id;

  const refresh = useCallback(async () => {
    try {
      const [l, c, s, sv, n] = await Promise.all([
        supabase.from('likes').select('user_id').eq('post_id', id),
        supabase.from('posts').select(POST_FIELDS).eq('parent', id).order('created_at'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('shared_post_id', id),
        supabase.from('saved_posts').select('id').eq('post_id', id).eq('user_id', userId),
        supabase.from('post_subscriptions').select('id').eq('post_id', id).eq('user_id', userId),
      ]);
      setLikes(check(l));
      setComments(check(c));
      setShares(s.count || 0);
      setSaved(check(sv).length > 0);
      setNotify(check(n).length > 0);
    } catch (e) {
      setError(e.message);
    }
  }, [id, userId]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    if (!post.is_share) return;
    if (!post.shared_post_id) return setOriginal(null);
    supabase.from('posts').select(POST_FIELDS).eq('id', post.shared_post_id).maybeSingle()
      .then(({ data }) => setOriginal(data));
  }, [post.is_share, post.shared_post_id]);

  useEffect(() => {
    if (!post.tagged?.length) return;
    supabase.from('profiles').select('id, name').in('id', post.tagged).then(({ data }) => setTagged(data || []));
  }, [post.tagged]);

  useEffect(() => {
    if (!menu) return;
    const close = (e) => { if (!menuRef.current?.contains(e.target) && !shareRef.current?.contains(e.target)) setMenu(''); };
    const escape = (e) => { if (e.key === 'Escape') setMenu(''); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, [menu]);

  // Runs a database action, shows any error, then reloads this card.
  async function run(action, message) {
    setError(''); setNotice(''); setMenu('');
    try {
      check(await action);
      if (message) setNotice(message);
      await refresh();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }

  const liked = likes.some((l) => l.user_id === userId);
  const row = { post_id: id, user_id: userId };
  const toggle = (table, on, message) =>
    run(on ? supabase.from(table).delete().match(row) : supabase.from(table).insert(row), message);

  async function deletePost(target) {
    if (!window.confirm(target.parent ? 'Delete this comment?' : 'Delete this post?')) return;
    if (!(await run(supabase.from('posts').delete().eq('id', target.id)))) return;
    await removeImages('photos', target.photos || []);
    if (!target.parent) onChange?.();
  }

  async function hide() {
    if (await run(supabase.from('hidden_posts').insert(row))) onChange?.();
  }

  function report() {
    const reason = window.prompt('Why are you reporting this post?');
    if (!reason?.trim()) return setMenu('');
    run(supabase.from('reports').insert({ ...row, reason: reason.trim().slice(0, 500) }), 'Thanks, your report was saved.');
  }

  async function repost() {
    // Sharing a share points at the original post.
    const target = post.is_share ? post.shared_post_id : id;
    if (!target) return setError('The original post is no longer available.');
    if (await run(supabase.from('posts').insert({ author: userId, content: '', is_share: true, shared_post_id: target }), 'Shared to your feed.')) {
      onChange?.();
    }
  }

  async function shareLink() {
    setMenu('');
    const url = `${window.location.origin}/post/${id}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setNotice('Link copied.');
      }
    } catch (e) {
      if (e.name !== 'AbortError') window.prompt('Copy this link:', url);
    }
  }

  async function attach(event) {
    const input = event.target;
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    setError(''); setBusy(true);
    try {
      setImage(await uploadImage('photos', userId, file));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function comment(event) {
    event.preventDefault();
    if (busy || (!text.trim() && !image)) return;
    setBusy(true);
    const ok = await run(supabase.from('posts').insert({ author: userId, parent: id, content: text.trim(), photos: image ? [image] : [] }));
    if (ok) { setText(''); setImage(''); }
    setBusy(false);
  }

  const action = 'flex items-center gap-2 rounded-md px-2 py-1 hover:bg-blue-100';

  return (
    <Card>
      <article>
        <div className="flex gap-3">
          <Link href={`/profile/${post.profile.id}`}><Avatar profile={post.profile} /></Link>
          <div className="min-w-0 grow">
            <p>
              <Author profile={post.profile} />
              {post.is_share ? 'shared a post again' : 'shared a post'}
              {post.mood && <span> · feeling {post.mood}</span>}
              {post.location && <span> · at {post.location}</span>}
              {tagged.length > 0 && <span> · with {tagged.map((p) => <Author key={p.id} profile={p} />)}</span>}
            </p>
            <Link href={`/post/${id}`} className="text-sm text-gray-500 hover:underline">{timeAgo(post.created_at)}</Link>
          </div>
          <div className="relative" ref={menuRef}>
            <button onClick={() => setMenu(menu === 'post' ? '' : 'post')} aria-label="Post options" className="text-gray-400"><Icon name="dots" /></button>
            {menu === 'post' && (
              <div className="absolute right-0 z-20 w-56 rounded-md border border-gray-100 bg-white p-2 shadow-lg">
                <button className="menu-item" onClick={() => toggle('saved_posts', saved).then(() => onChange?.('saved'))}>
                  <Icon name="bookmark" />{saved ? 'Remove from saved' : 'Save post'}
                </button>
                <button className="menu-item" onClick={() => toggle('post_subscriptions', notify, notify ? 'Notifications off.' : 'You will be told about new comments.')}>
                  <Icon name="bell" />{notify ? 'Turn off notifications' : 'Turn on notifications'}
                </button>
                {!mine && <button className="menu-item" onClick={hide}><Icon name="close" />Hide post</button>}
                {mine && <button className="menu-item" onClick={() => deletePost(post)}><Icon name="trash" />Delete</button>}
                {!mine && <button className="menu-item" onClick={report}><Icon name="flag" />Report</button>}
              </div>
            )}
          </div>
        </div>

        {post.content && <p className="my-3 whitespace-pre-wrap break-words text-sm">{post.content}</p>}
        <Photos urls={post.photos} />
        {post.is_share && (
          <div className="mt-3 rounded-md border border-gray-200 p-3">
            {original === undefined && <Spinner />}
            {original === null && <p className="text-sm text-gray-400">The original post is no longer available.</p>}
            {original && (
              <>
                <div className="flex items-center gap-2 text-sm">
                  <Avatar profile={original.profile} size="sm" /><Author profile={original.profile} />
                  <span className="text-gray-400">{timeAgo(original.created_at)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">{original.content}</p>
                <Photos urls={original.photos} />
              </>
            )}
          </div>
        )}

        <div className="mt-4 flex gap-4">
          <button className={action} onClick={() => toggle('likes', liked)} aria-label="Like" aria-pressed={liked}>
            <Icon name="heart" className={`h-6 w-6 ${liked ? 'fill-red-500 text-red-500' : ''}`} />{likes.length}
          </button>
          <button className={action} onClick={() => commentRef.current?.focus()} aria-label="Comment">
            <Icon name="comment" />{comments.length}
          </button>
          <div className="relative" ref={shareRef}>
            <button className={action} onClick={() => setMenu(menu === 'share' ? '' : 'share')} aria-label="Share post">
              <Icon name="share" />{shares}
            </button>
            {menu === 'share' && (
              <div className="absolute left-0 z-20 w-52 rounded-md border border-gray-100 bg-white p-2 shadow-lg">
                <button className="menu-item" onClick={repost}>Share to your feed</button>
                <button className="menu-item" onClick={() => { setMenu(''); setSending(true); }}>Send to a friend</button>
                <button className="menu-item" onClick={shareLink}>Share or copy link</button>
              </div>
            )}
          </div>
        </div>
        {notice && <p role="status" className="mt-2 text-sm text-green-700">{notice}</p>}
        <ErrorNote>{error}</ErrorNote>
        {sending && <SendToFriend postId={post.is_share && post.shared_post_id ? post.shared_post_id : id} onClose={() => setSending(false)} />}

        <form onSubmit={comment} className="mt-3 flex items-center gap-2">
          <Avatar profile={me} size="sm" />
          <input ref={commentRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
            aria-label="Leave a comment" placeholder="Leave a comment" className="field min-w-0 !rounded-full" />
          <label className="cursor-pointer text-gray-400 hover:text-socialBlue">
            <input type="file" accept="image/*" className="sr-only" onChange={attach} aria-label="Add photo to comment" />
            <Icon name="photo" />
          </label>
          <button aria-label="Send comment" disabled={busy || (!text.trim() && !image)} className="text-socialBlue disabled:text-gray-300"><Icon name="send" /></button>
        </form>
        {busy && <Spinner />}
        {image && (
          <div className="relative ml-10 mt-2 inline-block">
            <img src={image} alt="Comment attachment preview" className="h-20 rounded-md" />
            <button onClick={() => { removeImages('photos', [image]); setImage(''); }} aria-label="Remove photo"
              className="absolute right-1 top-1 rounded-full bg-white p-0.5 shadow"><Icon name="close" className="h-4 w-4" /></button>
          </div>
        )}

        {comments.map((c) => (
          <div key={c.id} className="mt-3 flex items-start gap-2">
            <Avatar profile={c.profile} size="sm" />
            <div className="min-w-0 rounded-2xl bg-gray-100 px-4 py-2">
              <Author profile={c.profile} /><span className="text-xs text-gray-400">{timeAgo(c.created_at)}</span>
              <p className="whitespace-pre-wrap break-words text-sm">{c.content}</p>
              <Photos urls={c.photos} />
            </div>
            {(c.author === userId || mine) && (
              <button onClick={() => deletePost(c)} aria-label="Delete comment" className="mt-2 text-gray-300 hover:text-red-500"><Icon name="trash" className="h-4 w-4" /></button>
            )}
          </div>
        ))}
      </article>
    </Card>
  );
}
