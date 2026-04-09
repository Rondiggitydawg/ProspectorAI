import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prospector",
  description: "Find businesses that need your services",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
