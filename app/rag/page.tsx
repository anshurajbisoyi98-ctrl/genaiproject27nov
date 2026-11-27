import type { Metadata } from 'next';
import RagWorkbench from '@/components/RagWorkbench';

export const metadata: Metadata = {
  title: 'Ask your PDFs — AIBot',
  description: 'Upload your PDFs and get answers grounded in page-cited passages with multi-query hybrid search.',
};

export default function PdfRagPage() {
  return <RagWorkbench />;
}
