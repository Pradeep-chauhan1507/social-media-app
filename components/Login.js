import { useEffect, useState } from 'react';
import Card from './Card';
import ErrorNote from './ErrorNote';
import { supabase, supabaseUrl, supabaseKey } from '../lib/supabase';

const providers = [
  { label: 'Google', ids: ['google'] },
  { label: 'X (Twitter)', ids: ['x', 'twitter'] },
  { label: 'GitHub', ids: ['github'] },
];

export default function Login() {
  const [enabled, setEnabled] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('error_description');
    if (fromUrl) setError(fromUrl);
    fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseKey } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((s) => setEnabled(s.external || {}))
      .catch(() => setError('Could not reach Supabase. Check the URL and key in .env.local.'));
  }, []);

  async function login({ label, ids }) {
    setError('');
    const provider = ids.find((id) => enabled?.[id]);
    if (!provider) {
      setError(`${label} login is not switched on. Enable it in Supabase under Authentication > Sign In / Providers.`);
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } });
    if (error) setError(error.message);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-xs flex-col justify-center px-3">
      <h1 className="mb-4 text-center text-6xl text-gray-300">Login</h1>
      <Card noPadding className="overflow-hidden">
        {providers.map((p) => (
          <button key={p.label} onClick={() => login(p)} disabled={!enabled}
            className="block w-full border-b border-gray-100 p-4 hover:bg-socialBlue hover:text-white disabled:opacity-50">
            Login with {p.label}
          </button>
        ))}
      </Card>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
