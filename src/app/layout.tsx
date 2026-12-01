import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ULC Engine", template: "%s · ULC Engine" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
