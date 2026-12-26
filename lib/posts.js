import { supabase } from './supabase';

export const PROFILE_FIELDS = 'id, name, avatar';
export const POST_FIELDS =
  `id, author, content, photos, parent, created_at, location, mood, tagged, is_share, shared_post_id,
   profile:profiles!posts_author_fkey(${PROFILE_FIELDS})`;

export function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Top-level posts (not comments), newest first. `build` narrows the query.
export async function loadPosts(userId, build = (q) => q) {
  const hidden = check(await supabase.from('hidden_posts').select('post_id').eq('user_id', userId));
  const query = supabase.from('posts').select(POST_FIELDS).is('parent', null)
    .order('created_at', { ascending: false }).limit(50);
  const posts = check(await build(query));
  const hiddenIds = new Set(hidden.map((h) => h.post_id));
  return posts.filter((p) => !hiddenIds.has(p.id));
}
