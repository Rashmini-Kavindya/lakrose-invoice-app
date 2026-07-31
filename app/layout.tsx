import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css"; // CSS Load වෙන ප්‍රධාන පේලිය මේකයි!

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Lakrose Enterprises - PDF Generator",
  description: "Quotation & Invoice Generator",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}