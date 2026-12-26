import { useEffect, useState } from 'react';
import Avatar from './Avatar';
import Card from './Card';
import ErrorNote from './ErrorNote';
import Icon from './Icon';
import Spinner from './Spinner';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';
import { uploadImage, removeImages } from '../lib/storage';

const moods = ['😀 happy', '😍 loved', '🎉 excited', '😌 relaxed', '🤔 thoughtful', '😴 tired', '😢 sad'];

export default function Composer({ onPost }) {
  const { userId, profile } = useApp();
  const [content, setContent] = useState('');
  const [photos, setPhotos] = useState([]);
  const [tagged, setTagged] = useState([]);
  const [location, setLocation] = useState('');
  const [mood, setMood] = useState('');
  const [panel, setPanel] = useState('');
  const [people, setPeople] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (panel !== 'people') return;
    supabase.from('profiles').select('id, name').neq('id', userId).order('name').limit(100)
      .then(({ data }) => setPeople(data || []));
  }, [panel, userId]);

  async function addPhotos(event) {
    const input = event.target;
    const files = [...input.files];
    input.value = ''; // lets the same file be chosen again
    setError('');
    setBusy(true);
    for (const file of files) {
      try {
        const url = await uploadImage('photos', userId, file);
        setPhotos((current) => [...current, url]);
      } catch (e) {
        setError(e.message);
      }
    }
    setBusy(false);
  }

  function removePhoto(url) {
    setPhotos((current) => current.filter((p) => p !== url));
    removeImages('photos', [url]);
  }

  async function share(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const { error } = await supabase.from('posts').insert({
      author: userId, content: content.trim(), photos, tagged, location: location.trim() || null, mood: mood || null,
    });
    setBusy(false);
    if (error) return setError(`Could not share your post: ${error.message}`);
    setContent(''); setPhotos([]); setTagged([]); setLocation(''); setMood(''); setPanel('');
    onPost?.();
  }

  const tool = (name, icon, label) => (
    <button type="button" aria-label={label} onClick={() => setPanel(panel === name ? '' : name)}
      className={`flex items-center gap-1 rounded-md px-2 py-1 hover:bg-blue-100 ${panel === name ? 'text-socialBlue' : ''}`}>
      <Icon name={icon} /><span className="hidden text-sm sm:block">{label}</span>
    </button>
  );
  const names = tagged.map((id) => people.find((p) => p.id === id)?.name).filter(Boolean);

  return (
    <Card>
      <form onSubmit={share}>
        <div className="flex gap-2">
          <Avatar profile={profile} />
          <textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={5000} rows={2}
            aria-label="Post text" placeholder={`What's on your mind, ${profile?.name || 'friend'}?`} className="field resize-y" />
        </div>
        {(names.length > 0 || location || mood) && (
          <p className="mt-2 text-sm text-gray-500">
            {mood && <span className="mr-3">Feeling {mood}</span>}
            {location && <span className="mr-3">at {location}</span>}
            {names.length > 0 && <span>with {names.join(', ')}</span>}
          </p>
        )}
        {panel === 'people' && (
          <div className="mt-2 max-h-40 overflow-auto rounded-md border border-gray-200 p-2">
            {people.length === 0 && <p className="text-sm text-gray-400">No other people yet.</p>}
            {people.map((p) => (
              <label key={p.id} className="flex items-center gap-2 py-1 text-sm">
                <input type="checkbox" checked={tagged.includes(p.id)}
                  onChange={() => setTagged((t) => (t.includes(p.id) ? t.filter((x) => x !== p.id) : [...t, p.id]))} />
                {p.name}
              </label>
            ))}
          </div>
        )}
        {panel === 'location' && (
          <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} autoFocus
            aria-label="Location" placeholder="Where are you?" className="field mt-2" />
        )}
        {panel === 'mood' && (
          <div className="mt-2 flex flex-wrap gap-2">
            {moods.map((m) => (
              <button type="button" key={m} onClick={() => setMood(mood === m ? '' : m)} className={`btn ${mood === m ? 'btn-primary' : ''}`}>{m}</button>
            ))}
          </div>
        )}
        {photos.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {photos.map((url) => (
              <div key={url} className="relative">
                <img src={url} alt="Attachment preview" className="h-24 rounded-md" />
                <button type="button" onClick={() => removePhoto(url)} aria-label="Remove photo"
                  className="absolute right-1 top-1 rounded-full bg-white p-0.5 shadow"><Icon name="close" className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
        {busy && <Spinner />}
        <ErrorNote>{error}</ErrorNote>
        <div className="mt-2 flex items-center gap-1 sm:gap-3">
          <label className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 hover:bg-blue-100">
            <input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} aria-label="Add photos" />
            <Icon name="photo" /><span className="hidden text-sm sm:block">Photos</span>
          </label>
          {tool('people', 'users', 'People')}
          {tool('location', 'pin', 'Check in')}
          {tool('mood', 'mood', 'Mood')}
          <div className="grow text-right">
            <button className="btn btn-primary px-6" disabled={busy || (!content.trim() && !photos.length)}>Share</button>
          </div>
        </div>
      </form>
    </Card>
  );
}
