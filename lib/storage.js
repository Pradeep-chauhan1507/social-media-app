import { supabase } from './supabase';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' };

// Uploads into a folder named after the user, with a generated (always safe) file name.
export async function uploadImage(bucket, userId, file) {
  if (!TYPES[file.type]) throw new Error(`${file.name}: only JPG, PNG, GIF or WEBP images can be uploaded.`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name}: images must be 5 MB or smaller.`);
  const path = `${userId}/${crypto.randomUUID()}.${TYPES[file.type]}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function removeImages(bucket, urls = []) {
  const marker = `/object/public/${bucket}/`;
  const paths = urls.filter((u) => u.includes(marker)).map((u) => decodeURIComponent(u.split(marker)[1]));
  if (paths.length) await supabase.storage.from(bucket).remove(paths);
}
