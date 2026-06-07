import type { Metadata } from "next";
import "./globals.css";

export const runtime = "edge";

export const metadata: Metadata = {
  title: "DropPoint",
  description: "Pin emotional moments in music. Build your sonic fingerprint.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full bg-sp-black">{children}</body>
    </html>
  );
}
