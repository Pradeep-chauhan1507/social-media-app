import { useCallback } from 'react';
import Feed from '../components/Feed';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { check, loadPosts, POST_FIELDS } from '../lib/posts';

export default function Saved() {
  const { userId } = useApp();
  const load = useCallback(async () => {
    const saved = check(await supabase.from('saved_posts').select('post_id').eq('user_id', userId));
    if (!saved.length) return [];
    return loadPosts(userId, (q) => q.in('id', saved.map((s) => s.post_id)));
  }, [userId]);
  return (
    <>
      <h1 className="page-title">Saved posts</h1>
      {/* passing onChange makes unsaved posts leave the list at once */}
      <Feed load={load} onChange={() => {}} empty="Nothing saved yet. Use the menu on a post to save it." />
    </>
  );
}
