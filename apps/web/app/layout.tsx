import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { cn } from "@/lib/utils";
import { getServerSession } from "@/lib/auth/session";
import { Providers } from "./providers";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: {
    default: "MarketSense",
    template: "%s · MarketSense",
  },
  description: "MarketSense analytics platform.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getServerSession();

  return (
    <html
      lang="es"
      className={cn(geistSans.variable, geistMono.variable, "font-sans")}
    >
      <body>
        <Providers initialSession={{ user }}>{children}</Providers>
      </body>
    </html>
  );
}
