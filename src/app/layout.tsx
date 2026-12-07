import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Secret Gift Exchange",
  description: "Year-end party gift exchange: draw a name, keep it secret, bring a gift.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
