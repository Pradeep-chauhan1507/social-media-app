export default function Card({ children, noPadding, className = '' }) {
  return <div className={`mb-5 rounded-md bg-white shadow-md shadow-gray-300 ${noPadding ? '' : 'p-4'} ${className}`}>{children}</div>;
}
