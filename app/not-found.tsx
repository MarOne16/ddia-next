import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="mb-2 text-sm font-semibold text-accent">404</p>
        <h1 className="mb-3 text-2xl font-bold">Page not found</h1>
        <Link href="/" className="text-sm font-medium text-accent hover:text-accent-hover">
          ← Back home
        </Link>
      </div>
    </main>
  );
}
