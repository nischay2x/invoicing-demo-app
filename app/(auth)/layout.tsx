import { Suspense } from "react";

export default function AuthLayout({
  children,
}: {
    children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Section - Visible on large screens */}
      <div className="hidden lg:flex w-full lg:w-1/2 bg-linear-to-tr from-blue-600 to-purple-600 justify-center items-center p-10">
        <div className="text-center text-white">
          <h1 className="text-4xl font-bold mb-4">Welcome to Our App</h1>
          <p className="text-lg">Join us and explore the features!</p>
        </div>
      </div>
      {/* Right Section */}
      <div className="flex-1 p-10">
        <Suspense>
          {children}
        </Suspense>
      </div>
    </div>
  );
}