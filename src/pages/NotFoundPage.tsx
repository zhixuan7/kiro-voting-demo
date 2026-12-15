import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-page px-2 py-8 text-center md:px-3">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-1 text-muted">The page you requested does not exist.</p>
      <Link to="/" className="mt-3 inline-block rounded-md bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-strong">
        Back to Home
      </Link>
    </section>
  );
}
