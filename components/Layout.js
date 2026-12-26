import Navigation from './Navigation';

export default function Layout({ children }) {
  return (
    <div className="mx-auto mb-24 mt-4 max-w-4xl gap-6 md:mb-4 md:flex md:px-4">
      <div className="fixed bottom-0 left-0 z-30 w-full md:static md:w-3/12">
        <Navigation />
      </div>
      <main className="mx-3 min-w-0 md:mx-0 md:w-9/12">{children}</main>
    </div>
  );
}
