
export default function Home() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-linear-to-br from-blue-50 to-blue-100 dark:from-gray-900 dark:to-gray-800 font-sans">
      <main className="flex flex-col items-center justify-center w-full max-w-2xl py-24 px-6 bg-white dark:bg-gray-900 rounded-xl shadow-lg">
        <div className="mb-8 flex flex-col items-center">
          <span className="text-5xl font-extrabold text-blue-700 dark:text-blue-400 mb-2">Not QuickBooks</span>
          <span className="text-lg text-gray-600 dark:text-gray-300">Simple, fast, and modern invoicing for freelancers & small businesses</span>
        </div>
        <div className="flex flex-col items-center gap-8 w-full">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
            <div className="flex flex-col items-center">
              <span className="text-3xl font-bold text-blue-600 dark:text-blue-300">⚡</span>
              <span className="mt-2 text-base text-gray-700 dark:text-gray-200 text-center">Instant invoice creation</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-3xl font-bold text-blue-600 dark:text-blue-300">🔒</span>
              <span className="mt-2 text-base text-gray-700 dark:text-gray-200 text-center">Secure & private data</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-3xl font-bold text-blue-600 dark:text-blue-300">💸</span>
              <span className="mt-2 text-base text-gray-700 dark:text-gray-200 text-center">Track payments easily</span>
            </div>
          </div>
          <a
            href="/signup"
            className="mt-8 px-8 py-3 rounded-full bg-blue-700 text-white text-lg font-semibold shadow hover:bg-blue-800 transition-colors"
          >
            Get Started Free
          </a>
        </div>
        <div className="mt-12 text-center text-sm text-gray-400">
          &copy; {new Date().getFullYear()} Not QuickBooks. All rights reserved.
        </div>
      </main>
    </div>
  );
}
