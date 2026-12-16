import type { Metadata } from "next";
import { Inter, Libre_Caslon_Text } from "next/font/google";
import "./globals.css";

// Polices de la maquette, auto-hébergées par Next (pas d'appel à Google côté navigateur).
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-inter",
});
const caslon = Libre_Caslon_Text({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-caslon",
});

export const metadata: Metadata = {
  title: "Accueil – Carte gastronomique de 1929",
  description: "Chatbot autour de la gastronomie française",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${inter.variable} ${caslon.variable}`}>
      <body>{children}</body>
    </html>
  );
}
