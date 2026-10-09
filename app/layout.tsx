import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GiftMuse — AI Personalized Gift Idea Generator',
  description: 'Tell us about them. We\'ll uncover what makes them unique and turn it into a gift idea they\'ll actually remember.',
  keywords: 'personalized gifts, AI gift ideas, unique gifts, gift generator, gift recommendations India',
  openGraph: {
    title: 'GiftMuse — AI Personalized Gift Ideas',
    description: 'Don\'t just give a gift. Give them something that feels like it was made for them.',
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
