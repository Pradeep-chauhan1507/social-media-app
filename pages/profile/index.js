import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Spinner from '../../components/Spinner';
import { useApp } from '../../lib/app';

export default function MyProfile() {
  const router = useRouter();
  const { userId } = useApp();
  useEffect(() => { router.replace(`/profile/${userId}`); }, [router, userId]);
  return <Spinner />;
}
