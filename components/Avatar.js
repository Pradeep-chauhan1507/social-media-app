const sizes = { sm: 'h-8 w-8 text-sm', md: 'h-12 w-12 text-lg', lg: 'h-24 w-24 text-3xl md:h-36 md:w-36 md:text-5xl' };

export default function Avatar({ profile, size = 'md' }) {
  const base = `${sizes[size]} shrink-0 rounded-full`;
  if (profile?.avatar) {
    return <img src={profile.avatar} alt={profile.name || ''} referrerPolicy="no-referrer" className={`${base} bg-gray-100 object-cover`} />;
  }
  return (
    <span className={`${base} flex items-center justify-center bg-blue-100 font-semibold text-socialBlue`}>
      {(profile?.name || '?').charAt(0).toUpperCase()}
    </span>
  );
}
