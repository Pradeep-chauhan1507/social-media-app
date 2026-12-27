import Link from 'next/link';
import { useRouter } from 'next/router';
import Card from './Card';
import Icon from './Icon';
import { useApp } from '../lib/app';
import { supabase } from '../lib/supabase';

export default function Navigation() {
  const { asPath } = useRouter();
  // const { userId, unread } = useApp();
  const { userId, unread, unreadMessages } = useApp();
  const items = [
    { href: '/', label: 'Home', icon: 'home', active: asPath === '/' },
    { href: `/profile/${userId}`, label: 'My profile', icon: 'user', active: asPath.startsWith(`/profile/${userId}`) },
    { href: '/friends', label: 'Friends', icon: 'users', active: asPath === '/friends' },
    { href: '/messages', label: 'Messages', icon: 'comment', active: asPath.startsWith('/messages'), badge: unreadMessages },
    { href: '/saved', label: 'Saved posts', icon: 'bookmark', active: asPath === '/saved' },
    { href: '/notifications', label: 'Notifications', icon: 'bell', active: asPath === '/notifications', badge: unread },
  ];
  const item = 'relative flex items-center gap-3 rounded-md px-2 py-2 sm:px-3';
  return (
    <Card noPadding className="!mb-0 md:!mb-5">
      <nav className="flex justify-around p-2 md:block md:space-y-1 md:p-4">
        <h2 className="mb-3 hidden text-gray-400 md:block">Navigation</h2>
        {items.map((i) => (
          <Link key={i.label} href={i.href} title={i.label} aria-label={i.label}
            className={`${item} ${i.active ? 'bg-socialBlue text-white shadow-md shadow-gray-300' : 'hover:bg-blue-100'}`}>
            <Icon name={i.icon} />
            <span className="hidden md:block">{i.label}</span>
            {i.badge > 0 && (
              <span className="absolute right-0 top-0 rounded-full bg-red-500 px-1.5 text-xs text-white md:static md:ml-auto">{i.badge}</span>
            )}
          </Link>
        ))}
        <button onClick={() => supabase.auth.signOut()} title="Logout" aria-label="Logout" className={`${item} hover:bg-blue-100 md:w-full`}>
          <Icon name="logout" />
          <span className="hidden md:block">Logout</span>
        </button>
      </nav>
    </Card>
  );
}
