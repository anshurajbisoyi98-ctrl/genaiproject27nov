import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { TextChunk, splitPageIntoChunks } from '@/lib/rag';

export const runtime = 'nodejs';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const MAX_FILES = 4;
const MAX_PAGES = 500;
const MAX_CHUNKS = 500;
const MAX_REQUEST_BYTES = MAX_TOTAL_BYTES + 512 * 1024;

function cleanPageText(text: string): string {
  return text
    .replace(/(\p{L})-\s*\n\s*(\p{L})/gu, '$1$2')
    .replace(/^[ \t]*(?:page\s+)?\d+(?:\s+of\s+\d+)?[ \t]*$/gim, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function removeRepeatedLines(pages: string[]): string[] {
  if (pages.length < 2) return pages;

  const counts = new Map<string, number>();
  for (const page of pages) {
    for (const line of new Set(page.split('\n').map(value => value.trim()).filter(Boolean))) {
      counts.set(line, (counts.get(line) ?? 0) + 1);
    }
  }

  const repeated = new Set(
    [...counts.entries()]
      .filter(([line, count]) => line.length <= 160 && count / pages.length >= 0.6)
      .map(([line]) => line),
  );

  return pages.map(page =>
    page
      .split('\n')
      .filter(line => !repeated.has(line.trim()))
      .join('\n')
      .trim(),
  );
}

async function extractPdfPages(bytes: Uint8Array): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjs.getDocument({ data: bytes, useSystemFonts: true });
  const document = await loadingTask.promise;

  try {
    if (document.numPages > MAX_PAGES) {
      throw new Error(`PDFs may contain up to ${MAX_PAGES} pages.`);
    }

    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map(item => {
          if (!('str' in item) || typeof item.str !== 'string') return '';
          return `${item.str}${item.hasEOL ? '\n' : ' '}`;
        })
        .join('');
      pages.push(cleanPageText(text));
    }
    return removeRepeatedLines(pages);
  } finally {
    await loadingTask.destroy();
  }
}

function safeFilename(filename: string): string {
  return filename
    .replace(/[\u0000-\u001f\u007f/\\]/g, '_')
    .trim()
    .slice(0, 160) || 'document.pdf';
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: 'The upload request is too large.' }, { status: 413 });
    }

    const formData = await request.formData();
    const files = formData.getAll('files').filter((value): value is File => value instanceof File);

    if (files.length === 0) {
      return NextResponse.json({ error: 'Choose at least one PDF to upload.' }, { status: 400 });
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json({ error: `Upload up to ${MAX_FILES} PDFs at a time.` }, { status: 400 });
    }

    const totalBytes = files.reduce((total, file) => total + file.size, 0);
    if (totalBytes > MAX_TOTAL_BYTES) {
      return NextResponse.json({ error: 'The combined PDF size must be 20 MB or less.' }, { status: 413 });
    }

    const chunks: TextChunk[] = [];
    let totalPages = 0;

    for (const file of files) {
      if (file.size === 0 || file.size > MAX_FILE_BYTES) {
        return NextResponse.json({ error: `${file.name} must be smaller than 10 MB.` }, { status: 413 });
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
        return NextResponse.json({ error: `${file.name} is not a valid PDF file.` }, { status: 415 });
      }

      const source = safeFilename(file.name);
      let pages: string[];
      try {
        pages = await extractPdfPages(bytes);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'PDF parsing failed.';
        return NextResponse.json({ error: `Could not read ${source}: ${message}` }, { status: 422 });
      }

      totalPages += pages.length;
      if (totalPages > MAX_PAGES) {
        return NextResponse.json({ error: `Upload PDFs with ${MAX_PAGES} pages or fewer in total.` }, { status: 413 });
      }

      pages.forEach((text, index) => {
        const page = index + 1;
        const pageChunks = splitPageIntoChunks(text);
        pageChunks.forEach((chunkText, chunkIndex) => {
          const id = createHash('sha256')
            .update(`${source}\n${page}\n${chunkIndex}\n${chunkText}`)
            .digest('hex')
            .slice(0, 20);
          chunks.push({ id, source, page, text: chunkText });
        });
      });

      if (chunks.length > MAX_CHUNKS) {
        return NextResponse.json({ error: `This upload creates more than ${MAX_CHUNKS} chunks. Try fewer or shorter PDFs.` }, { status: 413 });
      }
    }

    if (chunks.length === 0) {
      return NextResponse.json({
        error: 'No selectable text was found. Scanned PDFs need OCR before they can be searched.',
      }, { status: 422 });
    }

    return NextResponse.json({ chunks, pageCount: totalPages });
  } catch (error) {
    console.error('PDF ingestion error:', error);
    return NextResponse.json({ error: 'Could not process the uploaded PDFs.' }, { status: 400 });
  }
}
