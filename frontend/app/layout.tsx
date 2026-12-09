import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Fonte — André Paulo Dantas de Araújo",
  description:
    "Chatbot com recuperação de documentos locais, histórico da conversa e modo offline.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt">
      <body className="font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
