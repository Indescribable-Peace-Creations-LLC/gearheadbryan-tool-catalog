import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gearheadbryan tool links",
  description:
    "Interactive preview built for Gearheadbryan — sample tap counts shown, not live Linktree analytics.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
