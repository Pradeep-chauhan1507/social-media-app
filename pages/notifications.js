import { useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from '../components/Avatar';
import Card from '../components/Card';
import ErrorNote from '../components/ErrorNote';
import Spinner from '../components/Spinner';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { timeAgo } from '../lib/time';

const text = {
  like: 'liked your post',
  comment: 'commented on your post',
  follow_comment: 'commented on a post you follow',
  share: 'shared your post',
  tag: 'tagged you in a post',
  friend_request: 'sent you a friend request',
  friend_accept: 'accepted your friend request',
};

export default function Notifications() {
  const { userId, refreshUnread } = useApp();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('notifications')
      .select('id, type, post_id, read, created_at, actor:profiles!notifications_actor_fkey(id, name, avatar)')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(50)
      .then(async ({ data, error }) => {
        if (error) setError(error.message);
        setItems(data || []);
        await supabase.from('notifications').update({ read: true }).eq('user_id', userId).eq('read', false);
        refreshUnread();
      });
  }, [userId, refreshUnread]);

  return (
    <>
      <h1 className="page-title">Notifications</h1>
      <ErrorNote>{error}</ErrorNote>
      {!items ? <Spinner /> : (
        <Card noPadding>
          {items.length === 0 && <p className="p-4 text-sm text-gray-500">No notifications yet.</p>}
          {items.map((n) => (
            <div key={n.id} className={`flex items-center gap-3 border-b border-gray-100 p-4 ${n.read ? '' : 'bg-blue-50'}`}>
              <Link href={`/profile/${n.actor.id}`}><Avatar profile={n.actor} /></Link>
              <div>
                <Link href={`/profile/${n.actor.id}`} className="mr-1 font-semibold hover:underline">{n.actor.name}</Link>
                <Link href={n.post_id ? `/post/${n.post_id}` : '/friends'} className="text-socialBlue hover:underline">{text[n.type]}</Link>
                <p className="text-xs text-gray-400">{timeAgo(n.created_at)}</p>
              </div>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
