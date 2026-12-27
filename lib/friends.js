import { supabase } from './supabase';
import { check } from './posts';

export async function loadFriends(userId) {
  const rows = check(await supabase.from('friendships').select('requester, addressee')
    .eq('status', 'accepted').or(`requester.eq.${userId},addressee.eq.${userId}`));
  const ids = rows.map((r) => (r.requester === userId ? r.addressee : r.requester));
  if (!ids.length) return [];
  return check(await supabase.from('profiles').select('id, name, avatar').in('id', ids).order('name'));
}