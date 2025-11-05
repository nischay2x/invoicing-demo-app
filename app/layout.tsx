import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import AuthProvider from "@/components/AuthProvider";
import NextToploader from "nextjs-toploader";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Not QuickBooks | Simple Invoicing App",
  description:
    "Not QuickBooks is a fast, modern invoicing app for freelancers and small businesses. Create, send, and track invoices with ease.",
  keywords: [
    "invoicing",
    "invoice app",
    "Not QuickBooks",
    "freelancer",
    "small business",
    "payments",
    "billing",
    "finance",
    "client management",
  ],
  metadataBase: new URL("https://notquickbooks.com"),
  authors: [{ name: "Not QuickBooks Team" }],
  creator: "Not QuickBooks Team",
  openGraph: {
    title: "Not QuickBooks | Simple Invoicing App",
    description:
      "Not QuickBooks is a fast, modern invoicing app for freelancers and small businesses. Create, send, and track invoices with ease.",
    url: "https://notquickbooks.com",
    siteName: "Not QuickBooks",
    images: [
      {
        url: "/logo.png",
        width: 400,
        height: 400,
        alt: "Not QuickBooks Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Not QuickBooks | Simple Invoicing App",
    description:
      "Not QuickBooks is a fast, modern invoicing app for freelancers and small businesses. Create, send, and track invoices with ease.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AuthProvider>
          <NextToploader color="#a83256" />
          {children}
        </AuthProvider>
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
