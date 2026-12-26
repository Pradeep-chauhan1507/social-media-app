import { useCallback } from 'react';
import { useRouter } from 'next/router';
import Feed from '../../components/Feed';
import Spinner from '../../components/Spinner';
import { supabase } from '../../lib/supabase';
import { check, POST_FIELDS } from '../../lib/posts';

function SinglePost({ id }) {
  const load = useCallback(async () => {
    if (!/^\d+$/.test(id)) return [];
    return check(await supabase.from('posts').select(POST_FIELDS).eq('id', id).is('parent', null));
  }, [id]);
  return <Feed load={load} empty="This post is not available." />;
}

export default function PostPage() {
  const { query } = useRouter();
  return query.id ? <SinglePost id={query.id} /> : <Spinner />;
}
