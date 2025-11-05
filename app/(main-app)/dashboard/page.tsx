// src/app/(dashboard)/clients/page.tsx


import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const metadata = {
  title: "Dashboard | Not QuickBooks",
  description: "Your invoicing dashboard",
};

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const userName = session?.user?.name || "User";
  return (
    <div className="container mx-auto">
      <h1 className="text-3xl font-bold mb-2">Welcome, {userName.split(" ")[0]}!</h1>
      <p className="text-gray-600 mb-8">Here's a quick overview of your invoicing activity. <b>(Demo Page)</b></p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white rounded shadow p-6 flex flex-col items-center">
          <span className="text-2xl font-bold text-blue-700 mb-2">12</span>
          <span className="text-gray-700">Clients</span>
        </div>
        <div className="bg-white rounded shadow p-6 flex flex-col items-center">
          <span className="text-2xl font-bold text-blue-700 mb-2">34</span>
          <span className="text-gray-700">Invoices</span>
        </div>
        <div className="bg-white rounded shadow p-6 flex flex-col items-center">
          <span className="text-2xl font-bold text-blue-700 mb-2">₹1,20,000</span>
          <span className="text-gray-700">Total Revenue</span>
        </div>
      </div>
      <div className="mt-12 text-center text-gray-400 text-sm">&copy; {new Date().getFullYear()} Not QuickBooks</div>
    </div>
  );
}