import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import JSZip from 'jszip';

export const MAX_WORD_FILE_BYTES = 600 * 1024; // 600 KB agar aman di dalam batas dokumen Firestore 1 MiB
export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function makeCell(text: string, bold = false, shaded = false): TableCell {
  return new TableCell({
    width: { size: bold ? 34 : 66, type: WidthType.PERCENTAGE },
    shading: shaded ? { fill: 'F3EFE6' } : undefined,
    margins: { top: 120, bottom: 120, left: 160, right: 160 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'C8BFA8' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'C8BFA8' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'C8BFA8' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'C8BFA8' },
    },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold,
            size: 21,
            font: 'Calibri',
            color: bold ? '1F3A2E' : '2A2A2A',
          }),
        ],
      }),
    ],
  });
}

export async function downloadWordContributionTemplate(
  siteName = 'Jejak Benua Heritage'
): Promise<void> {
  const rows: [string, string][] = [
    ['Judul / Topik Informasi *', '[Isi judul singkat informasi atau catatan Anda di sini]'],
    [
      'Jenis Kontribusi *',
      '[Pilih salah satu: Informasi Terbaru / Catatan & Sejarah Lokal / Foto atau Dokumen Arsip / Koreksi Data / Lainnya]',
    ],
    [
      'Kabupaten / Kota (Kalimantan Timur)',
      '[Contoh: Kab. Kutai Kartanegara / Kota Samarinda / Lainnya]',
    ],
    ['Nama Objek / Situs Terkait', '[Contoh: Museum Mulawarman / Situs Gunung Selendang]'],
    ['Sumber / Referensi Informasi', '[Contoh: Wawancara tokoh lokal, arsip keluarga, observasi 2026]'],
    ['Nama Penyumbang (atau tulis Anonim)', '[Tulis nama Anda untuk kredit arsip, atau tulis Anonim]'],
  ];

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: `FORMULIR KONTRIBUSI INFORMASI & CATATAN — ${siteName.toUpperCase()}`,
                bold: true,
                size: 28,
                color: '1F3A2E',
              }),
            ],
            spacing: { after: 120 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Petunjuk: Lengkapi tabel dan bagian uraian di bawah ini, simpan sebagai berkas Word (.docx) maksimal 600 KB, lalu unggah pada halaman Kontribusi agar otomatis tercatat dan diteruskan ke pengelola arsip.',
                italics: true,
                size: 20,
                color: '555555',
              }),
            ],
            spacing: { after: 240 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: rows.map(
              ([label, placeholder]) =>
                new TableRow({
                  children: [makeCell(label, true, true), makeCell(placeholder, false, false)],
                })
            ),
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            children: [
              new TextRun({
                text: 'Uraian Informasi Terbaru / Catatan Lengkap *',
                bold: true,
                size: 24,
                color: '1F3A2E',
              }),
            ],
            spacing: { before: 320, after: 120 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: '[Tuliskan informasi terbaru, kronologi sejarah lokal, kondisi fisik situs, atau koreksi data secara rinci di bagian ini. Anda juga dapat menempelkan foto berukuran ringan bila diperlukan.]',
                size: 21,
                color: '333333',
              }),
            ],
            spacing: { after: 240 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: 'Catatan: Informasi yang dikirimkan akan ditinjau oleh kurator sebelum dicatat ke katalog publik.',
                size: 18,
                color: '666666',
              }),
            ],
            spacing: { before: 240 },
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Template-Kontribusi-Jejak-Benua.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export interface ParsedWordUpload {
  fileName: string;
  fileSize: number;
  fileMime: string;
  base64: string;
  extractedPreview: string;
}

export async function parseUploadedWordFile(file: File): Promise<ParsedWordUpload> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.docx')) {
    throw new Error('Format berkas wajib menggunakan Microsoft Word (.docx).');
  }
  if (file.size === 0) {
    throw new Error('Berkas Word kosong.');
  }
  if (file.size > MAX_WORD_FILE_BYTES) {
    throw new Error(
      `Ukuran berkas (${Math.round(file.size / 1024)} KB) melebihi batas 600 KB. Perkecil gambar di dalam dokumen atau simpan sebagai teks ringkas.`
    );
  }

  const buffer = await file.arrayBuffer();
  let extractedPreview = '';

  try {
    const zip = await JSZip.loadAsync(buffer);
    const docXml = zip.file('word/document.xml');
    if (!docXml) {
      throw new Error('Struktur berkas .docx tidak valid.');
    }
    const xmlStr = await docXml.async('string');
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const paragraphNodes = Array.from(xmlDoc.getElementsByTagName('w:p'));
    const lines = paragraphNodes
      .map((p) => {
        const textNodes = Array.from(p.getElementsByTagName('w:t'));
        return textNodes.map((t) => t.textContent ?? '').join('');
      })
      .map((line) => line.trim())
      .filter(Boolean);
    extractedPreview = lines.join('\n').slice(0, 2600);
  } catch (err) {
    if (err instanceof Error && err.message.includes('Struktur berkas')) {
      throw err;
    }
    throw new Error('Berkas .docx tidak dapat dibaca. Pastikan tersimpan sebagai dokumen Word (.docx) yang valid.');
  }

  return {
    fileName: file.name.slice(0, 200),
    fileSize: file.size,
    fileMime: file.type || DOCX_MIME,
    base64: arrayBufferToBase64(buffer),
    extractedPreview,
  };
}

export function base64ToBlob(base64: string, mime = DOCX_MIME): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function downloadBase64WordFile(base64: string, fileName: string, mime = DOCX_MIME): void {
  const blob = base64ToBlob(base64, mime);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'kontribusi-jejak-benua.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
