import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Pixsol — 1024×768 collaborative pixel NFT canvas",
  description:
    "Each pixel of the 1024×768 canvas is an ERC-721 NFT. Hold one, paint it.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
