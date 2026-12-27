import '../styles/globals.css';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import Layout from '../components/Layout';
import Login from '../components/Login';
import Spinner from '../components/Spinner';
import { AppContext } from '../lib/app';
import { supabase } from '../lib/supabase';

function Shell({ Component, pageProps }) {
  const router = useRouter();
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [unread, setUnread] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const userId = session?.user?.id;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!userId) return setProfile(null);
    const { data } = await supabase.from('profiles').select().eq('id', userId).maybeSingle();
    setProfile(data);
  }, [userId]);

  const refreshUnread = useCallback(async () => {
    if (!userId) return;
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('read', false);
    setUnread(count || 0);
    const messages = await supabase.from('messages').select('id', { count: 'exact', head: true })
    .eq('recipient', userId).eq('read', false);
    setUnreadMessages(messages.count || 0);
  }, [userId]);

  useEffect(() => { refreshProfile(); }, [refreshProfile]);
  useEffect(() => {
    refreshUnread();
    const timer = setInterval(refreshUnread, 10000);
    return () => clearInterval(timer);
  }, [refreshUnread, router.asPath]);

  if (router.pathname === '/privacy') return <Component {...pageProps} />;
  if (session === undefined) return <Spinner />;
  if (!session) return <Login />;
  return (
    <AppContext.Provider value={{ userId, profile, refreshProfile, unread, unreadMessages, refreshUnread }}>
      <Layout>
        {/* the key resets page state when moving between profiles or posts */}
        <Component key={router.query.id || router.pathname} {...pageProps} />
      </Layout>
    </AppContext.Provider>
  );
}

export default function App(props) {
  return (
    <>
      <Head>
        <title>Social Media</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      {supabase ? <Shell {...props} /> : (
        <p className="mx-auto mt-20 max-w-md rounded-md bg-white p-6 shadow">
          Supabase is not configured. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to
          a file named <code>.env.local</code>, then restart the app.
        </p>
      )}
    </>
  );
}
