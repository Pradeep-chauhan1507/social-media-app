import { useCallback, useState } from 'react';
import Composer from '../components/Composer';
import Feed from '../components/Feed';
import { useApp } from '../lib/app';
import { loadPosts } from '../lib/posts';

export default function Home() {
  const { userId } = useApp();
  const [version, setVersion] = useState(0);
  const load = useCallback(() => loadPosts(userId), [userId]);
  return (
    <>
      <Composer onPost={() => setVersion((v) => v + 1)} />
      <Feed load={load} version={version} empty="No posts yet. Share the first one!" />
    </>
  );
}
