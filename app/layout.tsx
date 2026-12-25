import type { Metadata } from "next";

import "./globals.css";
import "./auth.css";

export const metadata: Metadata = {
  title: "LocalLift AI — From slow days to sold-out days.",
  description:
    "Plan campaigns, create posters and reels, and track results for your local business.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
