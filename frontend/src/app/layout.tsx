import type { Metadata } from "next";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://astrea-nft.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Astrea — On-chain NFT Marketplace",
    template: "%s · Astrea",
  },
  description:
    "Astrea is a decentralized NFT marketplace built on Ethereum. Mint, list, buy, and sell NFTs directly from your wallet — fully on-chain, no middlemen.",
  keywords: [
    "NFT",
    "marketplace",
    "Ethereum",
    "web3",
    "dApp",
    "ethers.js",
    "Next.js",
    "blockchain",
  ],
  authors: [{ name: "Astrea" }],
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Astrea",
    title: "Astrea — On-chain NFT Marketplace",
    description:
      "Mint, list, buy, and sell NFTs directly from your wallet. A fully on-chain Ethereum NFT marketplace built with Next.js & ethers.js.",
    images: [
      {
        url: "/ethereal_heart.png",
        width: 1200,
        height: 630,
        alt: "Astrea — On-chain NFT Marketplace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Astrea — On-chain NFT Marketplace",
    description:
      "Mint, list, buy, and sell NFTs directly from your wallet. A fully on-chain Ethereum NFT marketplace.",
    images: ["/ethereal_heart.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
