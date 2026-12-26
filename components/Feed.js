import { useCallback, useEffect, useState } from 'react';
import Card from './Card';
import ErrorNote from './ErrorNote';
import PostCard from './PostCard';
import Spinner from './Spinner';

// `load` must be memoised by the caller. `version` forces a reload.
export default function Feed({ load, empty, version, onChange }) {
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setPosts(await load());
      setError('');
    } catch (e) {
      setError(e.message);
      setPosts([]);
    }
  }, [load]);

  useEffect(() => { refresh(); }, [refresh, version]);

  if (!posts) return <Spinner />;
  return (
    <>
      <ErrorNote>{error}</ErrorNote>
      {!error && posts.length === 0 && <Card><p className="text-sm text-gray-500">{empty}</p></Card>}
      {posts.map((post) => (
        <PostCard key={post.id} post={post} onChange={(reason) => { if (reason !== 'saved' || onChange) { refresh(); onChange?.(); } }} />
      ))}
    </>
  );
}
