import type { Metadata } from "next";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: APP_NAME,
  description:
    "Automatische Generierung von Laufstrecken in der Stadt und Region Bern",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de-CH">
      <body className="antialiased">{children}</body>
    </html>
  );
}
