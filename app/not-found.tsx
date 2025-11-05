"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function NotFound() {
	const router = useRouter();
	return (
		<div className="flex min-h-screen items-center justify-center bg-gray-50">
			<div className="max-w-md w-full p-8 bg-white rounded shadow flex flex-col items-center">
				<h1 className="text-3xl font-bold text-red-600 mb-4">404 - Not Found</h1>
				<p className="text-gray-700 mb-8 text-center">
					Sorry, the page you are looking for does not exist.<br />
					It might have been moved or deleted.
				</p>
				<Button className="w-full" onClick={() => router.push("/")}>Go to Home</Button>
			</div>
		</div>
	);
}
