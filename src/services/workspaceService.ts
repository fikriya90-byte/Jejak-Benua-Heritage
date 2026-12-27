import { isSupabaseConfigured, requireSupabase } from '../lib/supabase';
import { DonationRecord } from '../types/strata';
import { base64ToBlob, DOCX_MIME } from './wordTemplateService';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/gmail.send',
] as const;

// Token disimpan HANYA di memori (tidak pernah di localStorage/sessionStorage)
let cachedWorkspaceToken: string | null = null;
let cachedWorkspaceEmail: string | null = null;

export function getCachedWorkspaceToken(): string | null {
  return cachedWorkspaceToken;
}

export function getCachedWorkspaceEmail(): string | null {
  return cachedWorkspaceEmail;
}

export function setWorkspaceTokenFromSession(
  accessToken: string | null | undefined,
  email?: string | null
): void {
  if (accessToken && accessToken.trim()) {
    cachedWorkspaceToken = accessToken.trim();
    if (email) cachedWorkspaceEmail = email;
  }
}

export function clearWorkspaceToken(): void {
  cachedWorkspaceToken = null;
  cachedWorkspaceEmail = null;
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleAccountsOauth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: string;
    hint?: string;
    callback: (resp: GoogleTokenResponse) => void;
    error_callback?: (err: { type?: string; message?: string }) => void;
  }) => {
    requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
  };
}

function getGoogleOauth2(): GoogleAccountsOauth2 | undefined {
  const win = window as unknown as {
    google?: { accounts?: { oauth2?: GoogleAccountsOauth2 } };
  };
  return win.google?.accounts?.oauth2;
}

async function loadGisScript(): Promise<void> {
  if (getGoogleOauth2()) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Google Identity Services.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat Google Identity Services.'));
    document.head.appendChild(script);
  });
}

async function requestTokenViaGis(clientId: string, loginHint?: string): Promise<string> {
  await loadGisScript();
  const oauth2 = getGoogleOauth2();
  if (!oauth2) {
    throw new Error('Google Identity Services tidak tersedia di peramban ini.');
  }
  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: WORKSPACE_SCOPES.join(' '),
      prompt: 'consent',
      ...(loginHint ? { hint: loginHint } : {}),
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error_description ||
                resp.error ||
                'Token akses Google Drive & Gmail tidak diterima.'
            )
          );
          return;
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err.message || 'Jendela izin Google ditutup sebelum selesai.'));
      },
    });
    client.requestAccessToken({ prompt: 'consent', ...(loginHint ? { hint: loginHint } : {}) });
  });
}

export async function connectGoogleWorkspace(
  loginHint?: string
): Promise<{ email: string | null; accessToken: string | null; redirected?: boolean }> {
  const gisClientId = (import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID ?? '').trim();

  if (gisClientId) {
    const accessToken = await requestTokenViaGis(gisClientId, loginHint);
    cachedWorkspaceToken = accessToken;
    cachedWorkspaceEmail = loginHint ?? null;
    return { email: cachedWorkspaceEmail, accessToken };
  }

  if (!isSupabaseConfigured) {
    throw new Error(
      'Hubungkan Supabase (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) atau tambahkan VITE_GOOGLE_OAUTH_CLIENT_ID terlebih dahulu.'
    );
  }

  const client = requireSupabase();
  const redirectTo = `${window.location.origin}${window.location.pathname}#/admin`;
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes: WORKSPACE_SCOPES.join(' '),
      redirectTo,
      queryParams: {
        prompt: 'consent',
        access_type: 'online',
        ...(loginHint ? { login_hint: loginHint } : {}),
      },
    },
  });
  if (error) {
    throw new Error(error.message);
  }
  return { email: loginHint ?? null, accessToken: null, redirected: true };
}

export function extractDriveFolderId(input: string): string {
  const raw = (input || '').trim();
  if (!raw) return '';

  const folderMatch = raw.match(/\/folders\/([a-zA-Z0-9_-]{8,128})/);
  if (folderMatch?.[1]) return folderMatch[1];

  const idParamMatch = raw.match(/[?&]id=([a-zA-Z0-9_-]{8,128})/);
  if (idParamMatch?.[1]) return idParamMatch[1];

  if (/^[a-zA-Z0-9_-]{8,128}$/.test(raw)) return raw;
  return '';
}

export async function verifyDriveFolderAccess(
  accessToken: string,
  folderId: string
): Promise<{ id: string; name: string }> {
  const cleanId = extractDriveFolderId(folderId);
  if (!cleanId) {
    throw new Error('ID atau tautan folder Google Drive tidak valid.');
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cleanId)}?fields=id,name,mimeType`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 401) {
      clearWorkspaceToken();
      throw new Error('Sesi Google Drive berakhir. Hubungkan ulang Google Workspace.');
    }
    throw new Error(`Folder Google Drive tidak ditemukan atau belum dibagikan (${res.status}). ${errText.slice(0, 120)}`);
  }
  const data = (await res.json()) as { id: string; name: string; mimeType?: string };
  if (data.mimeType && data.mimeType !== 'application/vnd.google-apps.folder') {
    throw new Error('Tautan tersebut mengarah ke berkas, bukan folder Google Drive.');
  }
  return { id: data.id, name: data.name };
}

export async function createDriveArchiveFolder(
  accessToken: string,
  folderName = 'Jejak Benua - Kontribusi Arsip'
): Promise<{ id: string; name: string; url: string }> {
  const res = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );
  if (!res.ok) {
    if (res.status === 401) clearWorkspaceToken();
    throw new Error(`Gagal membuat folder Drive (${res.status}).`);
  }
  const data = (await res.json()) as { id: string; name: string; webViewLink?: string };
  return {
    id: data.id,
    name: data.name,
    url: data.webViewLink || `https://drive.google.com/drive/folders/${data.id}`,
  };
}

export async function uploadContributionToDrive(
  accessToken: string,
  folderId: string,
  record: DonationRecord
): Promise<{ fileId: string; webViewLink: string }> {
  const safeBaseName = (record.wordFileName || `${record.id}.docx`).replace(/[^\w.\- ()]/g, '_');
  const metadata: Record<string, unknown> = {
    name: `${record.createdAt.slice(0, 10)}_${safeBaseName}`,
    description: `Kontribusi: ${record.judulInformasi} | Jenis: ${record.jenisKontribusi} | Oleh: ${record.namaDonatur}`,
  };
  const cleanFolder = extractDriveFolderId(folderId);
  if (cleanFolder) {
    metadata.parents = [cleanFolder];
  }

  let fileBlob: Blob;
  if (record.wordFileBase64) {
    fileBlob = base64ToBlob(record.wordFileBase64, record.wordFileMime || DOCX_MIME);
  } else {
    const summaryText = [
      `Judul: ${record.judulInformasi}`,
      `Jenis: ${record.jenisKontribusi}`,
      `Kab/Kota: ${record.kabKota || '-'}`,
      `Objek Terkait: ${record.objekTerkait || '-'}`,
      `Sumber: ${record.sumberReferensi || '-'}`,
      `Pengirim: ${record.isAnonim ? 'Anonim' : record.namaDonatur}`,
      `Tanggal: ${record.createdAt}`,
      '',
      record.pesan,
    ].join('\n');
    fileBlob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    metadata.name = `${record.createdAt.slice(0, 10)}_${record.id}.txt`;
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', fileBlob);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );

  if (!res.ok) {
    if (res.status === 401) clearWorkspaceToken();
    const errText = await res.text().catch(() => '');
    throw new Error(`Upload Google Drive gagal (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await res.json()) as { id: string; webViewLink?: string };
  return {
    fileId: data.id,
    webViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
  };
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function toBase64Url(str: string): string {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function wrapBase64Lines(b64: string): string {
  return b64.replace(/(.{76})/g, '$1\r\n');
}

export async function sendContributionEmailToAdmin(
  accessToken: string,
  adminEmail: string,
  record: DonationRecord,
  driveLink?: string
): Promise<void> {
  const cleanEmail = adminEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Alamat email admin tidak valid.');
  }

  const boundary = `jb_boundary_${Date.now().toString(36)}`;
  const rawSubject = `[Jejak Benua] Kontribusi: ${record.judulInformasi}`.slice(0, 140);
  const encodedSubject = `=?UTF-8?B?${utf8ToBase64(rawSubject)}?=`;

  const bodyLines = [
    'Kontribusi Informasi & Catatan Baru — Jejak Benua Heritage',
    '==========================================================',
    `Judul         : ${record.judulInformasi}`,
    `Jenis         : ${record.jenisKontribusi}`,
    `Wilayah       : ${record.kabKota || 'Umum Kalimantan Timur'}`,
    `Objek Terkait : ${record.objekTerkait || '-'}`,
    `Sumber        : ${record.sumberReferensi || '-'}`,
    `Pengirim      : ${record.isAnonim ? 'Anonim' : record.namaDonatur}`,
    `Waktu         : ${record.createdAt}`,
    driveLink ? `Link Google Drive : ${driveLink}` : '',
    '',
    'Uraian / Ringkasan:',
    record.pesan,
  ]
    .filter((l) => l !== undefined)
    .join('\r\n');

  const mimeParts: string[] = [
    `To: ${cleanEmail}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase64Lines(utf8ToBase64(bodyLines)),
  ];

  if (record.wordFileBase64 && record.wordFileName) {
    const safeFileName = record.wordFileName.replace(/["\r\n]/g, '');
    mimeParts.push(
      `--${boundary}`,
      `Content-Type: ${record.wordFileMime || DOCX_MIME}; name="${safeFileName}"`,
      `Content-Disposition: attachment; filename="${safeFileName}"`,
      'Content-Transfer-Encoding: base64',
      '',
      wrapBase64Lines(record.wordFileBase64)
    );
  }

  mimeParts.push(`--${boundary}--`, '');
  const rawMime = mimeParts.join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: toBase64Url(rawMime) }),
  });

  if (!res.ok) {
    if (res.status === 401) clearWorkspaceToken();
    const errText = await res.text().catch(() => '');
    throw new Error(`Pengiriman Gmail gagal (${res.status}): ${errText.slice(0, 140)}`);
  }
}
