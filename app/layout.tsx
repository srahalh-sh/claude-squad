import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
import { AppLayout } from "@/components/layout/app-layout";
import { AppInitializer } from "@/components/app-initializer";

export const metadata: Metadata = {
  title: "Claude Squad",
  description: "AI-powered development team dashboard with autonomous agents",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <Providers>
          <AppInitializer />
          <AppLayout>{children}</AppLayout>
        </Providers>
      </body>
    </html>
  );
}
