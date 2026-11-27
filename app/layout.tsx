import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AIBot — Personalized Gifts and PDF Answers',
  description: 'Get personalized gift ideas or ask questions grounded in your own PDFs.',
  keywords: 'AIBot, personalized gifts, AI gift ideas, PDF question answering, RAG',
  openGraph: {
    title: 'AIBot — Personalized Gifts and PDF Answers',
    description: 'Personalized gift ideas and page-cited answers from your PDFs.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
