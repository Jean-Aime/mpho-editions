import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { upload as uploadToBlob } from '@vercel/blob/client';
import { BrandLogo } from '../components/BrandMarks';

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Kind =
  | 'text'
  | 'area'
  | 'color'
  | 'number'
  | 'check'
  | 'select'
  | 'media'
  | 'socials'
  | 'chapters'
  | 'skills'
  | 'staySliders';
type MediaKind = 'image' | 'video';

interface SocialLink {
  label: string;
  url: string;
}

interface Field {
  path: string;
  /** second path edited by a media field (asset.kind) */
  kindPath?: string;
  label: string;
  kind: Kind;
  /** media field that only accepts a video (no image/video switch) */
  videoOnly?: boolean;
  hint?: string;
  step?: string;
  options?: { value: string; label: string }[];
}

interface UploadedMedia {
  src: string;
  kind: MediaKind;
}

interface Group {
  id: string;
  kicker: string;
  title: string;
  note?: string;
  fields: Field[];
}

interface Status {
  tone: 'idle' | 'busy' | 'ok' | 'error';
  text: string;
}

type Content = Record<string, any>;
type AdminAppProps = {
  getToken?: () => Promise<string | null>;
  onSignOut?: () => Promise<void>;
};

const paragraphHint =
  'Separate paragraphs with a blank line; they display as separate paragraphs in the sidebar.';

const drawerMediaHint =
  'Shown at the top of the left sidebar, above the text. Upload an image or a video, or use a public link.';

interface UploadFileFormat {
  mime: string;
  extension: string;
  kind: MediaKind;
}

const UPLOAD_FILE_FORMATS: Record<string, UploadFileFormat> = {
  'image/png': { mime: 'image/png', extension: 'png', kind: 'image' },
  'image/jpeg': { mime: 'image/jpeg', extension: 'jpg', kind: 'image' },
  'image/webp': { mime: 'image/webp', extension: 'webp', kind: 'image' },
  'image/avif': { mime: 'image/avif', extension: 'avif', kind: 'image' },
  'video/mp4': { mime: 'video/mp4', extension: 'mp4', kind: 'video' },
  'video/webm': { mime: 'video/webm', extension: 'webm', kind: 'video' },
};

const UPLOAD_EXTENSION_FORMATS: Record<string, UploadFileFormat> = {
  png: UPLOAD_FILE_FORMATS['image/png'],
  jpg: UPLOAD_FILE_FORMATS['image/jpeg'],
  jpeg: UPLOAD_FILE_FORMATS['image/jpeg'],
  webp: UPLOAD_FILE_FORMATS['image/webp'],
  avif: UPLOAD_FILE_FORMATS['image/avif'],
  mp4: UPLOAD_FILE_FORMATS['video/mp4'],
  webm: UPLOAD_FILE_FORMATS['video/webm'],
};

const MAX_BLOB_UPLOAD_BYTES = 5 * 1024 ** 4;

function detectFileFormat(file: File): UploadFileFormat | null {
  const byMime = UPLOAD_FILE_FORMATS[file.type.toLowerCase()];
  if (byMime) return byMime;
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return UPLOAD_EXTENSION_FORMATS[extension] ?? null;
}

function safeUploadName(name: string, extension: string, kind: MediaKind): string {
  const base =
    name
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .replace(/^[.-]+/, '')
      .slice(0, 80) || `${kind}-${Date.now()}`;
  return `${base}.${extension}`;
}

function uploadLocalFile(
  file: File,
  format: UploadFileFormat,
  onProgress: (percentage: number) => void,
): Promise<UploadedMedia> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');
    xhr.setRequestHeader('Content-Type', format.mime);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total === 0) return;
      onProgress(Math.min(99, Math.max(1, Math.round((event.loaded / event.total) * 100))));
    };
    xhr.onload = () => {
      let data: { src?: unknown; kind?: unknown; error?: unknown } = {};
      try {
        data = JSON.parse(xhr.responseText) as typeof data;
      } catch {
        data = {};
      }
      if (
        xhr.status >= 200 &&
        xhr.status < 300 &&
        typeof data.src === 'string' &&
        (data.kind === 'image' || data.kind === 'video')
      ) {
        resolve({ src: data.src, kind: data.kind });
        return;
      }
      reject(new Error(typeof data.error === 'string' ? data.error : 'Upload failed.'));
    };
    xhr.onerror = () =>
      reject(new Error('Upload failed. Check that the local server is running and try again.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.send(file);
  });
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

function getValue(source: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc === null || typeof acc !== 'object') return undefined;
    return (acc as Record<string, unknown>)[key];
  }, source);
}

function hasValue(source: unknown, path: string): boolean {
  const value = getValue(source, path);
  return value !== undefined && value !== null;
}

function setValue(source: unknown, path: string, value: unknown): void {
  const keys = path.split('.');
  let cursor = source as Record<string, unknown>;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const key = keys[i];
    const next = cursor[key];
    if (next === null || typeof next !== 'object') {
      if (next !== undefined && next !== null) return;
      cursor[key] = {};
    }
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[keys[keys.length - 1]] = value;
}

function normalizeMediaSource(value: string, kind: MediaKind): string {
  const source = value.trim();
  const label = kind === 'video' ? 'video' : 'image';
  const localPrefix = kind === 'video' ? '/videos/' : '/images/';

  if (source.startsWith(localPrefix) && !source.includes('..')) return source;
  if (source.startsWith('/')) {
    throw new Error(`Use a path beginning with ${localPrefix} or a public HTTPS ${label} URL.`);
  }

  let url: URL;
  try {
    url = new URL(source);
  } catch {
    throw new Error(`Use a public HTTPS ${label} URL or a path beginning with ${localPrefix}.`);
  }

  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
    throw new Error(
      `${kind === 'video' ? 'Video' : 'Image'} links must use HTTPS and must not contain login details.`,
    );
  }

  return url.href;
}

interface MediaFieldEditorProps {
  field: Field;
  kind: MediaKind;
  src: string;
  directUpload: boolean;
  videoOnly?: boolean;
  onKindChange: (kind: MediaKind) => void;
  onUpload: (file: File) => Promise<UploadedMedia | null>;
  onUseUrl: (src: string) => void;
}

interface LocalMediaPreview {
  objectUrl: string;
  uploadedSrc: string | null;
  kind: MediaKind;
}

function MediaFieldEditor({
  field,
  kind,
  src,
  directUpload,
  videoOnly = false,
  onKindChange,
  onUpload,
  onUseUrl,
}: MediaFieldEditorProps) {
  const [url, setUrl] = useState(src);
  const [urlError, setUrlError] = useState('');
  const [previewError, setPreviewError] = useState(false);
  const [resolution, setResolution] = useState('');
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState<LocalMediaPreview | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const isVideo = videoOnly || kind === 'video';
  const kindLabel = isVideo ? 'video' : 'image';
  const localPrefix = isVideo ? '/videos/' : '/images/';
  const accept = isVideo
    ? 'video/mp4,video/webm,.mp4,.webm'
    : 'image/png,image/jpeg,image/webp,image/avif';
  const previewSrc =
    localPreview && localPreview.kind === kind && (!localPreview.uploadedSrc || localPreview.uploadedSrc === src)
      ? localPreview.objectUrl
      : src;

  useEffect(() => {
    setUrl(src);
    setUrlError('');
    setPreviewError(false);
  }, [src, kind]);

  useEffect(() => {
    setResolution('');
  }, [previewSrc, kind]);

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!isVideo || !previewSrc || !video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    const tryPlay = () => {
      if (video.paused) void video.play().catch(() => {});
    };
    tryPlay();
    video.addEventListener('loadedmetadata', tryPlay);
    video.addEventListener('loadeddata', tryPlay);
    video.addEventListener('canplay', tryPlay);
    return () => {
      video.removeEventListener('loadedmetadata', tryPlay);
      video.removeEventListener('loadeddata', tryPlay);
      video.removeEventListener('canplay', tryPlay);
    };
  }, [isVideo, previewSrc]);

  useEffect(() => {
    const objectUrl = localPreview?.objectUrl;
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [localPreview?.objectUrl]);

  const handleUpload = async (file: File) => {
    if (uploading) return;
    const objectUrl = URL.createObjectURL(file);
    setLocalPreview({ objectUrl, uploadedSrc: null, kind });
    setPreviewError(false);
    setUrlError('');
    setUploading(true);
    try {
      const uploaded = await onUpload(file);
      setLocalPreview((current) => {
        if (current?.objectUrl !== objectUrl) return current;
        if (!uploaded) return null;
        return uploaded.kind === kind ? { ...current, uploadedSrc: uploaded.src } : null;
      });
    } finally {
      setUploading(false);
    }
  };

  const chooseKind = (next: MediaKind) => {
    if (next === kind || uploading) return;
    setLocalPreview(null);
    setPreviewError(false);
    setUrlError('');
    onKindChange(next);
  };

  const applyUrl = () => {
    try {
      const nextSrc = normalizeMediaSource(url, kind);
      setLocalPreview(null);
      onUseUrl(nextSrc);
      setUrl(nextSrc);
      setUrlError('');
    } catch (error) {
      setUrlError(
        error instanceof Error ? error.message : `Enter a valid public ${kindLabel} URL.`,
      );
    }
  };

  const inputId = `media-url-${field.path.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  return (
    <div className="field media-editor">
      <span className="field-label">{field.label}</span>
      <div className="media-field">
        <div className="media-preview">
          {previewSrc ? (
            isVideo ? (
              <video
                ref={previewVideoRef}
                key={previewSrc}
                src={previewSrc}
                muted
                loop
                autoPlay
                playsInline
                preload="auto"
                aria-hidden="true"
                onLoadedMetadata={(event) => {
                  const { videoWidth, videoHeight } = event.currentTarget;
                  setResolution(videoWidth && videoHeight ? `${videoWidth} × ${videoHeight}` : '');
                }}
                onLoadedData={() => setPreviewError(false)}
                onError={() => setPreviewError(true)}
              />
            ) : (
              <img
                src={previewSrc}
                alt=""
                onLoad={() => setPreviewError(false)}
                onError={() => setPreviewError(true)}
              />
            )
          ) : (
            <div className="media-empty">No {kindLabel} yet</div>
          )}
          {previewError && previewSrc ? (
            <span className="media-preview-error">Preview unavailable</span>
          ) : null}
        </div>
        <div className="media-meta">
          {videoOnly ? null : (
            <div className="media-kind-toggle" role="group" aria-label={`${field.label} type`}>
              <button
                type="button"
                className={kind === 'image' ? 'active' : ''}
                aria-pressed={kind === 'image'}
                disabled={uploading}
                onClick={() => chooseKind('image')}
              >
                Image
              </button>
              <button
                type="button"
                className={kind === 'video' ? 'active' : ''}
                aria-pressed={kind === 'video'}
                disabled={uploading}
                onClick={() => chooseKind('video')}
              >
                Video
              </button>
            </div>
          )}
          <p className="file">{src || `No ${kindLabel} selected yet`}</p>
          {isVideo && previewSrc && resolution ? (
            <p className="file">Original resolution: {resolution}</p>
          ) : null}
          <label className={`btn ghost upload ${uploading ? 'is-busy' : ''}`}>
            {uploading ? `Uploading ${kindLabel}…` : `Upload ${kindLabel}`}
            <input
              type="file"
              accept={accept}
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void handleUpload(file);
              }}
            />
          </label>
          <div className="media-url-controls">
            <label className="media-url-label" htmlFor={inputId}>
              Or use {isVideo ? 'a video' : 'an image'} URL
            </label>
            <div className="media-url-row">
              <input
                id={inputId}
                type="text"
                value={url}
                placeholder={isVideo ? 'https://… or /videos/…' : 'https://… or /images/…'}
                aria-label={`${isVideo ? 'Video' : 'Image'} URL for ${field.label}`}
                aria-invalid={Boolean(urlError)}
                disabled={uploading}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setUrlError('');
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    applyUrl();
                  }
                }}
              />
              <button type="button" className="btn ghost" onClick={applyUrl} disabled={uploading}>
                Use URL
              </button>
            </div>
            <p
              className={`hint ${urlError ? 'media-url-error' : ''}`}
              role={urlError ? 'alert' : undefined}
            >
              {urlError ||
                `Use a direct public HTTPS ${kindLabel} link (the host must allow embedding) or a path beginning with ${localPrefix}. Save changes to publish it.`}
            </p>
            {previewError ? (
              <p className="hint media-url-error">
                Check that the URL is public and points directly to {isVideo ? 'a video' : 'an image'} file.
              </p>
            ) : null}
          </div>
          <p className="hint">
            {field.hint ?? 'Its size and position stay as they are.'}{' '}
            {isVideo
              ? `${
                  import.meta.env.DEV
                    ? 'MP4 or WEBM, limited only by available disk space.'
                    : directUpload
                      ? 'MP4 or WEBM, up to 5 TB per file with Vercel Blob storage.'
                      : 'MP4 or WEBM, up to 2.5 MB without Vercel Blob storage.'
                } Keeps its original resolution and plays muted on a loop.`
              : `PNG, JPG, WEBP or AVIF${
                  import.meta.env.DEV
                    ? ', up to 12 MB.'
                    : directUpload
                      ? '.'
                      : ', up to 2.5 MB.'
                }`}
          </p>
        </div>
      </div>
    </div>
  );
}

interface SocialsEditorProps {
  label: string;
  hint?: string;
  socials: SocialLink[];
  onChange: (socials: SocialLink[]) => void;
}

function SocialsEditor({ label, hint, socials, onChange }: SocialsEditorProps) {
  const updateItem = (index: number, patch: Partial<SocialLink>) => {
    onChange(socials.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const normalizeUrl = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  };

  return (
    <div className="field social-editor">
      <span className="field-label">{label}</span>
      {socials.length === 0 ? (
        <p className="hint social-empty">No social links yet. The footer shows no social row.</p>
      ) : (
        <div className="social-list">
          {socials.map((social, index) => (
            <div className="social-row" key={index}>
              <input
                type="text"
                className="social-name"
                value={social.label}
                placeholder="Name (for example Instagram)"
                aria-label={`Social link ${index + 1} name`}
                onChange={(event) => updateItem(index, { label: event.target.value })}
              />
              <input
                type="text"
                className="social-url"
                value={social.url}
                placeholder="https://…"
                aria-label={`Social link ${index + 1} link`}
                onChange={(event) => updateItem(index, { url: event.target.value })}
                onBlur={(event) => {
                  const next = normalizeUrl(event.target.value);
                  if (next !== social.url) updateItem(index, { url: next });
                }}
              />
              <button
                type="button"
                className="btn ghost social-remove"
                onClick={() => onChange(socials.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        className="btn ghost social-add"
        onClick={() => onChange([...socials, { label: '', url: '' }])}
      >
        + Add social link
      </button>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

const text = (path: string, label: string, hint?: string): Field => ({ path, label, kind: 'text', hint });
const area = (path: string, label: string, hint?: string): Field => ({ path, label, kind: 'area', hint });
const media = (path: string, kindPath: string, label: string, hint?: string): Field => ({
  path,
  kindPath,
  label,
  kind: 'media',
  hint,
});
const numberField = (path: string, label: string, step = '1', hint?: string): Field => ({
  path,
  label,
  kind: 'number',
  step,
  hint,
});
const check = (path: string, label: string, hint?: string): Field => ({
  path,
  label,
  kind: 'check',
  hint,
});
const video = (path: string, kindPath: string, label: string, hint?: string): Field => ({
  path,
  kindPath,
  label,
  kind: 'media',
  videoOnly: true,
  hint,
});

/* -------------------------------------------------------------------------- */
/*  Panel schema                                                              */
/* -------------------------------------------------------------------------- */

type ModalEntry =
  | { kind: 'chapter'; index: number }
  | { kind: 'skill'; index: number }
  | { kind: 'staySlide'; index: number }
  | { kind: 'group'; id: string };

const STAY_ROLE_OPTIONS = [
  { value: 'nights', label: 'Nights — sets how many nights the stay lasts' },
  { value: 'guest-multiplier', label: 'Guests — multiplies the suite price, with no separate fee' },
  { value: 'per-night', label: 'Price per night — price × value × nights' },
  { value: 'suites', label: 'Suites — price per night, and counts for exclusivity' },
  { value: 'once', label: 'One-off fee — price × value' },
  { value: 'none', label: 'No price — only shows a number' },
];

const STAY_ROLE_LABELS: Record<string, string> = {
  nights: 'sets the nights',
  'guest-multiplier': 'multiplies suite price · no separate fee',
  'per-night': 'price per night',
  suites: 'price per night · counts for exclusivity',
  once: 'one-off fee',
  none: 'no price',
};

const STAY_PRESETS = [
  {
    key: 'nights',
    button: 'Nights',
    label: 'Number of nights',
    unit: 'nights',
    min: 1,
    max: 14,
    defaultValue: 4,
    role: 'nights',
    rate: '',
  },
  {
    key: 'guests',
    button: 'Guests',
    label: 'Number of guests',
    unit: 'guests',
    min: 1,
    max: 8,
    defaultValue: 2,
    role: 'guest-multiplier',
    rate: '',
  },
  {
    key: 'suites',
    button: 'Suites',
    label: 'Private suites required',
    unit: 'suites',
    min: 1,
    max: 4,
    defaultValue: 1,
    role: 'suites',
    rate: 'suiteNightly',
  },
  {
    key: 'permits',
    button: 'Permits',
    label: 'Gorilla trekking permits',
    unit: 'permits',
    min: 0,
    max: 8,
    defaultValue: 2,
    role: 'once',
    rate: 'permitFee',
  },
  {
    key: 'rituals',
    button: 'Rituals',
    label: 'Curated spa & dining rituals',
    unit: 'rituals',
    min: 1,
    max: 10,
    defaultValue: 3,
    role: 'once',
    rate: 'ritualFee',
  },
  {
    key: 'blank',
    button: 'Blank slider',
    label: 'New slider',
    unit: 'units',
    min: 1,
    max: 5,
    defaultValue: 1,
    role: 'none',
    rate: '',
  },
];

function describeStayControl(control: Record<string, any>): string {
  const role = String(control.role ?? 'none');
  const price = Number(control.price ?? 0);
  const pricing =
    role === 'none' || role === 'guest-multiplier'
      ? STAY_ROLE_LABELS[role] ?? 'no price'
      : `${STAY_ROLE_LABELS[role] ?? role} · $${price.toLocaleString()}`;
  return `${control.min ?? 0}–${control.max ?? 0} ${control.unit ?? ''} · starts at ${
    control.defaultValue ?? 0
  } · ${pricing}`;
}

function chapterSectionLabel(chapter: Record<string, any>, index: number): string {
  const slot = String(chapter.slot ?? '');
  const match = /SECTION_(\w+?)_/.exec(slot);
  const fallback = typeof chapter.displayIndex === 'number' ? chapter.displayIndex : index + 1;
  return match ? `Section ${match[1]}` : `Section ${fallback}`;
}

const CHAPTER_LAYOUT_LABELS: Record<string, string> = {
  hero: 'Opening',
  right: 'Text on the right',
  left: 'Text on the left',
  capabilities: 'Experiences with pins',
  narrative: 'Interlude',
};

function renumberDisplayIndex(chapters: Array<Record<string, any>>): void {
  let next = 1;
  chapters.forEach((chapter) => {
    if (typeof chapter.displayIndex === 'number') {
      chapter.displayIndex = next;
      next += 1;
    }
  });
}

function chapterFields(content: Content, index: number): Field[] {
  const chapters = (content.chapters as Array<Record<string, any>>) ?? [];
  const chapter = chapters[index];
  if (!chapter) return [];

  const fields: Field[] = [
    text(`chapters.${index}.navLabel`, 'Index label', 'Shown in the bottom-left index on the site.'),
  ];

  if (hasValue(chapter, 'eyebrow')) fields.push(text(`chapters.${index}.eyebrow`, 'Eyebrow'));
  if (hasValue(chapter, 'title')) fields.push(text(`chapters.${index}.title`, 'Title'));
  if (hasValue(chapter, 'titleSerif')) fields.push(text(`chapters.${index}.titleSerif`, 'Serif line'));
  if (hasValue(chapter, 'body')) fields.push(area(`chapters.${index}.body`, 'Body text'));
  if (hasValue(chapter, 'cta')) fields.push(text(`chapters.${index}.cta`, 'Button label'));

  if (chapter.drawer) {
    fields.push(
      text(`chapters.${index}.drawer.title`, 'Sidebar — title'),
      text(`chapters.${index}.drawer.kicker`, 'Sidebar — kicker'),
      media(
        `chapters.${index}.drawer.media.src`,
        `chapters.${index}.drawer.media.kind`,
        'Sidebar — image or video',
        drawerMediaHint,
      ),
      text(`chapters.${index}.drawer.fact.label`, 'Sidebar — first heading'),
      area(`chapters.${index}.drawer.fact.body`, 'Sidebar — first text', paragraphHint),
      text(`chapters.${index}.drawer.practice.label`, 'Sidebar — second heading'),
      area(`chapters.${index}.drawer.practice.body`, 'Sidebar — second text', paragraphHint),
    );
  }

  if (chapter.layout === 'capabilities') {
    fields.push(
      text('capabilities.hint', 'Desktop hint', 'Shown under the pins on the Experiences section.'),
      text('capabilities.hintTouch', 'Touch hint', 'Shown under the pins on phones and tablets.'),
      {
        path: 'skills',
        label: 'Experiences',
        kind: 'skills',
        hint: 'Each experience is a numbered pin on the Experiences section. A visitor taps a pin to open its left sidebar. Add, edit or remove experiences here.',
      },
    );
  }

  return fields;
}

function AdminModal({
  kicker,
  title,
  note,
  onClose,
  children,
}: {
  kicker: string;
  title: string;
  note?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="admin-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="admin-modal-head">
          <div>
            <p className="kicker">{kicker}</p>
            <h2>{title}</h2>
            {note ? <p className="note">{note}</p> : null}
          </div>
          <button type="button" className="btn ghost admin-modal-close" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="admin-modal-body">{children}</div>
        <footer className="admin-modal-foot">
          <span className="hint">
            Your edits stay in this draft. Press Save changes to publish them.
          </span>
          <button type="button" className="btn primary" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}

function buildGroups(content: Content): Group[] {
  const groups: Group[] = [];

  groups.push({
    id: 'brand',
    kicker: 'Always visible',
    title: 'Brand & navigation',
    fields: [
      text('brand.name', 'Brand name', 'Used in the footer copyright and as the logo label for screen readers.'),
      text('brand.logo.division', 'Division label'),
      text('brand.logo.tagline', 'Entry tagline'),
      text('brand.location.short', 'Short location'),
      text('brand.expertCta', 'Top pill button'),
      text('brand.sound.on', 'Sound on label'),
      text('brand.sound.off', 'Sound off label'),
      ...((content.brand?.regions ?? []) as Array<{ code: string; label: string }>).flatMap((_region, i) => [
        text(`brand.regions.${i}.code`, `Region ${i + 1} — code`),
        text(`brand.regions.${i}.label`, `Region ${i + 1} — full label`),
      ]),
    ],
  });

  groups.push({
    id: 'background',
    kicker: 'All story sections',
    title: 'Background image or video',
    note: 'This one image or video stays behind every story section. The stay estimator and footer keep their own backgrounds.',
    fields: [
      media(
        'background.src',
        'background.kind',
        'Background image or video',
        'It stays fixed behind the story text.',
      ),
    ],
  });

  groups.push({
    id: 'chapters',
    kicker: 'Story sections',
    title: 'Story chapters',
    note: 'Each chapter is one scroll stop on the site: Mila Nest, MPHO-EDITIONS, Conservation, Slow Living and Experiences live here. Press Edit to open a chapter in a pop-up window. Add a new chapter or remove one at any time. The Experiences chapter also holds the 7 experience pins (Gorilla Trekking, Golden Monkey Tracking and the rest).',
    fields: [
      {
        path: 'chapters',
        label: 'Chapters',
        kind: 'chapters',
        hint: 'A new chapter is added at the end of the story, after Experiences. Index numbers update by themselves.',
      },
    ],
  });

  const currencies = (content.stay?.currencies ?? []) as Array<{ code: string; symbol: string }>;
  const currencyOptions = currencies.map((currency) => ({
    value: currency.code,
    label: `${currency.code} — ${currency.symbol}`,
  }));

  groups.push({
    id: 'stay',
    kicker: 'Section 7',
    title: 'Stay estimator — copy, sliders & prices',
    note: 'Everything for the stay estimator in one place: the words, the sliders and the prices. Every estimate, contribution and exclusivity share is worked out from the prices and numbers you set here. Press a slider to change it, or remove it. Add a slider for a solo guest (start at 1) or a couple (start at 2).',
    fields: [
      text('stay.navLabel', 'Index label'),
      text('stay.eyebrow', 'Eyebrow'),
      text('stay.headline', 'Headline'),
      area('stay.subhead', 'Sub-headline'),
      text('stay.panelTitle', 'Choice panel title'),
      text('stay.resultsTitle', 'Summary panel title'),
      { path: 'stay.defaultCurrency', label: 'Default currency', kind: 'select', options: currencyOptions },
      area('stay.inclusions', 'Inclusions line'),
      area('stay.disclaimer', 'Disclaimer'),
      text('stay.seasonWindow.standard', 'Season window — standard'),
      text('stay.seasonWindow.buyout', 'Season window — full buyout'),
      {
        path: 'stay.controls',
        label: 'Sanctuary stay sliders',
        kind: 'staySliders',
        hint: 'Press Edit on a slider to change its words, its range or its price. Remove takes it off the estimator. Set the lowest value to 1 and the starting value to 1 for a solo guest, or 2 for a couple.',
      },
      ...((content.stay?.results ?? []) as Array<{ id: string }>).flatMap((_result, i) => [
        text(`stay.results.${i}.label`, `Summary row ${i + 1} — label`),
      ]),
      numberField(
        'stay.suitesPerProperty',
        'Suites in the property',
        '1',
        'Used by the “Sanctuary Exclusivity” row to work out the share of the property.',
      ),
      numberField(
        'stay.rates.conservationRate',
        'Conservation share (0–1)',
        '0.01',
        'The part of every stay that goes to conservation. Use 0.12 for 12%.',
      ),
      ...currencies.flatMap((currency, i) => [
        text(`stay.currencies.${i}.symbol`, `${currency.code} — symbol`),
        numberField(`stay.currencies.${i}.rate`, `${currency.code} — rate`, '0.01'),
      ]),
    ],
  });

  groups.push({
    id: 'narrative',
    kicker: 'Section 6A',
    title: 'Interlude copy',
    fields: [
      text('narrative.sans', 'First line'),
      text('narrative.serif', 'Serif line'),
    ],
  });

  groups.push({
    id: 'film',
    kicker: 'Video section',
    title: 'Film — video section',
    note: 'Sits between "Design your stay" and the reservations block. The video sits at the top of the section, plays muted on a loop, and visitors can watch it full screen or minimise it to a corner player that keeps playing.',
    fields: [
      check('film.enabled', 'Show the video section', 'On — the section is visible on the site'),
      text('film.eyebrow', 'Eyebrow'),
      text('film.title', 'Title'),
      text('film.titleSerif', 'Serif line'),
      area('film.body', 'Text'),
      video(
        'film.video.src',
        'film.video.kind',
        'Section video',
        'Shown at the top of the film section. Visitors can watch it full screen or minimise it and keep it playing while they browse.',
      ),
    ],
  });

  groups.push({
    id: 'final',
    kicker: 'Section 8',
    title: 'Final call to action',
    fields: [
      text('finalCta.sans', 'First line'),
      text('finalCta.serif', 'Serif line'),
      text('finalCta.button', 'Button label'),
    ],
  });

  groups.push({
    id: 'footer',
    kicker: 'Footer',
    title: 'Footer text & social links',
    fields: [
      text('footer.left', 'Left'),
      text('footer.center', 'Centre'),
      text('footer.right', 'Right'),
      text('footer.copyright', 'Copyright', 'Use {year} and {brand} as placeholders.'),
      {
        path: 'footer.socials',
        label: 'Social media links',
        kind: 'socials',
        hint: 'Add, edit or remove social links. An empty list hides the social row in the footer.',
      },
    ],
  });

  groups.push({
    id: 'sustainability',
    kicker: 'Sidebar',
    title: 'Sustainability & transparency',
    fields: [
      text('hudDrawers.sustainability.title', 'Title'),
      text('hudDrawers.sustainability.kicker', 'Kicker'),
      media(
        'hudDrawers.sustainability.media.src',
        'hudDrawers.sustainability.media.kind',
        'Sidebar — image or video',
        drawerMediaHint,
      ),
      text('hudDrawers.sustainability.fact.label', 'First label'),
      area('hudDrawers.sustainability.fact.body', 'First text', paragraphHint),
      text('hudDrawers.sustainability.practice.label', 'Second label'),
      area('hudDrawers.sustainability.practice.body', 'Second text', paragraphHint),
    ],
  });

  return groups;
}

/* -------------------------------------------------------------------------- */
/*  Panel                                                                     */
/* -------------------------------------------------------------------------- */

export function AdminApp({ getToken, onSignOut }: AdminAppProps) {
  const [content, setContent] = useState<Content | null>(null);
  const [directUpload, setDirectUpload] = useState(false);
  const [status, setStatus] = useState<Status>({ tone: 'busy', text: 'Loading content…' });
  const [activeId, setActiveId] = useState('brand');
  const [dirty, setDirty] = useState(false);
  const [modals, setModals] = useState<ModalEntry[]>([]);
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const apiFetch = useCallback(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (getTokenRef.current) {
      const token = await getTokenRef.current();
      if (!token) throw new Error('Your sign-in has expired. Please sign in again.');
      headers.set('Authorization', `Bearer ${token}`);
    }
    return fetch(input, { ...init, headers });
  }, []);

  const load = useCallback(async (initial = false) => {
    setStatus({ tone: 'busy', text: 'Loading content…' });
    try {
      const [response, uploadInfo] = await Promise.all([
        apiFetch('/api/content', { cache: 'no-store' }),
        import.meta.env.DEV
          ? Promise.resolve(null)
          : apiFetch('/api/upload', { cache: 'no-store' }).catch(() => null),
      ]);
      const data = (await response.json().catch(() => ({}))) as Content & { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not load saved content.');
      if (uploadInfo?.ok) {
        const capability = (await uploadInfo.json().catch(() => null)) as {
          directUpload?: boolean;
        } | null;
        setDirectUpload(Boolean(capability?.directUpload));
      }
      setContent(data);
      setDirty(false);
      setStatus({ tone: 'ok', text: initial ? '' : 'Reloaded the saved content.' });
    } catch (error) {
      setStatus({
        tone: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Could not load content. Check the server configuration and try again.',
      });
    }
  }, [apiFetch]);

  useEffect(() => {
    void load(true);
  }, [load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (modals.length === 0) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setModals((current) => current.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [modals.length]);

  const updatePaths = (entries: Array<[string, unknown]>) => {
    setContent((current) => {
      if (!current) return current;
      const next = JSON.parse(JSON.stringify(current)) as Content;
      entries.forEach(([path, value]) => setValue(next, path, value));
      return next;
    });
    setDirty(true);
  };

  const update = (path: string, value: unknown) => {
    updatePaths([[path, value]]);
  };

  const closeModalAt = (depth: number) => {
    setModals((current) => current.slice(0, depth));
  };

  const addChapter = () => {
    if (!content) return;
    const chapters = (content.chapters as Array<Record<string, any>>) ?? [];
    const usedIds = new Set(chapters.map((chapter) => String(chapter.id)));
    let suffix = 1;
    while (usedIds.has(`chapter-${suffix}`)) suffix += 1;
    const next = chapters.map((chapter) => ({ ...chapter }));
    next.push({
      id: `chapter-${suffix}`,
      slot: `[CHAPTER_${suffix}]`,
      navLabel: 'New chapter',
      displayIndex: 0,
      scrollVh: 150,
      layout: 'right',
      theme: { top: '#2E5244', bottom: '#13251F', accent: '#E5C99B', light: false },
      eyebrow: 'New chapter',
      title: 'New chapter',
      body: 'Add the text for this chapter.',
      cta: 'Discover more',
      drawer: {
        title: 'New chapter',
        kicker: 'Chapter detail',
        media: { kind: 'image', src: '' },
        fact: { label: 'First heading', body: 'Add the first text for the sidebar.' },
        practice: { label: 'Second heading', body: 'Add the second text for the sidebar.' },
      },
    });
    renumberDisplayIndex(next);
    update('chapters', next);
    setModals((current) => [...current, { kind: 'chapter', index: next.length - 1 }]);
  };

  const removeChapter = (index: number) => {
    if (!content) return;
    const chapters = (content.chapters as Array<Record<string, any>>) ?? [];
    const chapter = chapters[index];
    if (!chapter) return;
    if (chapters.filter((entry) => entry.layout !== 'narrative').length <= 1) return;
    const name = String(chapter.navLabel ?? chapter.title ?? 'this chapter');
    if (
      !window.confirm(
        `Remove the chapter "${name}"? It disappears from the story after you press Save changes.`,
      )
    ) {
      return;
    }
    const next = chapters.filter((_, i) => i !== index).map((entry) => ({ ...entry }));
    renumberDisplayIndex(next);
    update('chapters', next);
  };

  const addSkill = () => {
    if (!content) return;
    const skills = Array.isArray(content.skills)
      ? (content.skills as Array<Record<string, any>>)
      : [];
    const usedIds = new Set(skills.map((skill) => String(skill.id)));
    let suffix = 1;
    while (usedIds.has(`experience-${suffix}`)) suffix += 1;
    const count = skills.length;
    const column = count % 5;
    const row = Math.floor(count / 5) % 3;
    const next = skills.map((skill) => ({ ...skill }));
    next.push({
      id: `experience-${suffix}`,
      index: count + 1,
      name: 'New experience',
      title: 'New experience',
      position: {
        x: Number((0.2 + column * 0.15).toFixed(2)),
        y: Number((0.35 + row * 0.15).toFixed(2)),
      },
      swayPhase: Number(((count * 1.3) % 6.3).toFixed(1)),
      media: { kind: 'image', src: '' },
      fact: { label: 'The experience', body: 'Add the first text for this experience.' },
      practice: { label: 'Plan it', body: 'Add the second text for this experience.' },
    });
    update('skills', next);
    setModals((current) => [...current, { kind: 'skill', index: next.length - 1 }]);
  };

  const removeSkill = (index: number) => {
    if (!content) return;
    const skills = Array.isArray(content.skills)
      ? (content.skills as Array<Record<string, any>>)
      : [];
    const skill = skills[index];
    if (!skill) return;
    const name = String(skill.name ?? skill.title ?? 'this experience');
    if (
      !window.confirm(
        `Remove the experience "${name}"? It disappears from the Experiences section after you press Save changes.`,
      )
    ) {
      return;
    }
    const next = skills.filter((_, i) => i !== index).map((entry) => ({ ...entry }));
    next.forEach((entry, i) => {
      entry.index = i + 1;
    });
    update('skills', next);
    setModals((current) => current.filter((entry) => entry.kind !== 'skill'));
  };

  const addStaySlide = (presetKey: string) => {
    if (!content) return;
    const controls = Array.isArray(content.stay?.controls)
      ? (content.stay.controls as Array<Record<string, any>>)
      : [];
    const rates = (content.stay?.rates ?? {}) as Record<string, unknown>;
    const preset = STAY_PRESETS.find((entry) => entry.key === presetKey) ?? STAY_PRESETS[STAY_PRESETS.length - 1];
    const usedIds = new Set(controls.map((control) => String(control.id)));
    let suffix = 1;
    while (usedIds.has(`slider-${suffix}`)) suffix += 1;
    const next = controls.map((control) => ({ ...control }));
    next.push({
      id: `slider-${suffix}`,
      label: preset.label,
      unit: preset.unit,
      min: preset.min,
      max: preset.max,
      step: 1,
      defaultValue: preset.defaultValue,
      role: preset.role,
      ...(preset.rate ? { price: Number(rates[preset.rate] ?? 0) } : {}),
    });
    update('stay.controls', next);
    setModals((current) => [...current, { kind: 'staySlide', index: next.length - 1 }]);
  };

  const removeStaySlide = (index: number) => {
    if (!content) return;
    const controls = Array.isArray(content.stay?.controls)
      ? (content.stay.controls as Array<Record<string, any>>)
      : [];
    const control = controls[index];
    if (!control || controls.length <= 1) return;
    const name = String(control.label ?? 'this slider');
    if (
      !window.confirm(
        `Remove the slider "${name}"? It disappears from the stay estimator after you press Save changes.`,
      )
    ) {
      return;
    }
    update(
      'stay.controls',
      controls.filter((_, i) => i !== index).map((entry) => ({ ...entry })),
    );
    setModals((current) => current.filter((entry) => entry.kind !== 'staySlide'));
  };

  const moveStaySlide = (index: number, direction: -1 | 1) => {
    if (!content) return;
    const controls = Array.isArray(content.stay?.controls)
      ? (content.stay.controls as Array<Record<string, any>>)
      : [];
    const target = index + direction;
    if (index < 0 || target < 0 || target >= controls.length) return;
    const next = controls.map((entry) => ({ ...entry }));
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    update('stay.controls', next);
  };

  const save = async () => {
    if (!content) return;
    setStatus({ tone: 'busy', text: 'Saving…' });
    try {
      const response = await apiFetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Save failed');
      setDirty(false);
      setStatus({
        tone: 'ok',
        text: import.meta.env.DEV
          ? `Saved at ${new Date().toLocaleTimeString()}.`
          : 'Saved to GitHub. Vercel publishes the change automatically, and open pages refresh by themselves.',
      });
    } catch (error) {
      setStatus({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Save failed',
      });
    }
  };

  const upload = async (
    kindPath: string,
    srcPath: string,
    file: File,
  ): Promise<UploadedMedia | null> => {
    try {
      const format = detectFileFormat(file);
      if (!format) throw new Error('Use a PNG, JPG, WEBP, AVIF, MP4 or WEBM file.');
      if (file.size === 0) throw new Error('The file is empty.');
      const isVideo = format.kind === 'video';
      const label = isVideo ? 'video' : 'image';

      if (import.meta.env.DEV && !isVideo && file.size > 12 * 1024 * 1024) {
        throw new Error('The image must be 12 MB or smaller.');
      }
      if (!import.meta.env.DEV && directUpload && isVideo && file.size > MAX_BLOB_UPLOAD_BYTES) {
        throw new Error('Vercel Blob supports video files up to 5 TB each.');
      }
      if (!import.meta.env.DEV && !directUpload && file.size > 2.5 * 1024 * 1024) {
        throw new Error(
          isVideo
            ? 'Videos larger than 2.5 MB need Vercel Blob storage. Connect a Blob store to this project or use a public HTTPS video link.'
            : 'Images larger than 2.5 MB need Vercel Blob storage. Connect a Blob store to this project or use a public HTTPS image link.',
        );
      }

      setStatus({
        tone: 'busy',
        text: isVideo ? 'Uploading the video…' : 'Uploading the image…',
      });

      let uploaded: UploadedMedia;
      if (import.meta.env.DEV) {
        uploaded = await uploadLocalFile(file, format, (percentage) => {
          setStatus({ tone: 'busy', text: `Uploading the ${label}… ${percentage}%` });
        });
      } else if (directUpload) {
        const token = getTokenRef.current ? await getTokenRef.current() : null;
        if (!token) throw new Error('Your sign-in has expired. Please sign in again.');
        const pathname = `${isVideo ? 'videos' : 'images'}/${safeUploadName(
          file.name,
          format.extension,
          format.kind,
        )}`;
        let blob: { url?: string } | null = null;
        try {
          blob = await uploadToBlob(pathname, file, {
            access: 'public',
            handleUploadUrl: '/api/upload',
            headers: { Authorization: `Bearer ${token}` },
            contentType: format.mime,
            clientPayload: JSON.stringify({ kind: format.kind }),
            multipart: file.size > 80 * 1024 * 1024,
            onUploadProgress: ({ percentage }) => {
              setStatus({
                tone: 'busy',
                text: `Uploading the ${label}… ${Math.max(1, Math.min(99, Math.round(percentage)))}%`,
              });
            },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (/client token/i.test(message)) {
            throw new Error(
              'Could not start the upload. Check Vercel Blob storage and sign-in, then try again.',
            );
          }
          throw error;
        }
        if (!blob?.url) throw new Error('Upload failed.');
        uploaded = { src: blob.url, kind: format.kind };
      } else {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Cannot read that file'));
          reader.readAsDataURL(file);
        });
        const response = await apiFetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: file.name, dataUrl }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          src?: string;
          kind?: string;
          error?: string;
        };
        if (!response.ok || !data.src || (data.kind !== 'image' && data.kind !== 'video')) {
          throw new Error(data.error ?? 'Upload failed');
        }
        uploaded = { src: data.src, kind: data.kind };
      }

      updatePaths([
        [kindPath, uploaded.kind],
        [srcPath, uploaded.src],
      ]);
      const savedLabel = uploaded.kind === 'video' ? 'Video' : 'Image';
      setStatus({
        tone: 'ok',
        text: `${savedLabel} saved as ${uploaded.src}. Press Save changes to put it on the site.`,
      });
      return uploaded;
    } catch (error) {
      setStatus({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Upload failed',
      });
      return null;
    }
  };

  const groups = useMemo(() => (content ? buildGroups(content) : []), [content]);
  const group = groups.find((entry) => entry.id === activeId) ?? groups[0];
  const backgroundReady =
    content?.background?.kind === 'image' || content?.background?.kind === 'video';

  if (!content || !group) {
    return (
      <div className="boot">
        <div className="boot-card">
          <BrandLogo tone="on-dark" className="admin-brand-logo" />
          <p className="kicker">Mpho Editions · Studio</p>
          <h1>Mpho Editions — Content panel</h1>
          <p>{status.text || 'Loading…'}</p>
          <button type="button" className="btn primary" onClick={() => void load(true)}>
            Try again
          </button>
          <p className="hint">
            {import.meta.env.DEV
              ? 'The local editor needs the dev server and src/config/content.json.'
              : 'Check the Vercel API and GitHub environment settings, then try again.'}
          </p>
        </div>
      </div>
    );
  }

  const renderField = (field: Field) => {
    const value = getValue(content, field.path);

    if (field.kind === 'chapters') {
      const chapters = (content.chapters as Array<Record<string, any>>) ?? [];
      const editable = chapters.filter((chapter) => chapter.layout !== 'narrative').length;
      return (
        <div className="field item-editor" key={field.path}>
          <span className="field-label">{field.label}</span>
          <div className="item-list">
            {chapters.map((chapter, index) =>
              chapter.layout === 'narrative' ? null : (
                <div className="item-row" key={`${String(chapter.id)}-${index}`}>
                  <span className="item-num">
                    {String(chapter.displayIndex ?? index + 1).padStart(2, '0')}
                  </span>
                  <span className="item-main">
                    <strong>{String(chapter.navLabel ?? chapter.title ?? 'Chapter')}</strong>
                    <span>
                      {chapterSectionLabel(chapter, index)} ·{' '}
                      {CHAPTER_LAYOUT_LABELS[String(chapter.layout)] ?? String(chapter.layout ?? '')}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() =>
                      setModals((current) => [...current, { kind: 'chapter', index }])
                    }
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn ghost item-remove"
                    disabled={editable <= 1}
                    title={editable <= 1 ? 'Keep at least one chapter' : undefined}
                    onClick={() => removeChapter(index)}
                  >
                    Remove
                  </button>
                </div>
              ),
            )}
          </div>
          <button type="button" className="btn ghost social-add" onClick={addChapter}>
            + Add chapter
          </button>
          {field.hint ? <p className="hint">{field.hint}</p> : null}
        </div>
      );
    }

    if (field.kind === 'skills') {
      const skills = Array.isArray(content.skills)
        ? (content.skills as Array<Record<string, any>>)
        : [];
      return (
        <div className="field item-editor" key={field.path}>
          <span className="field-label">{field.label}</span>
          {skills.length === 0 ? (
            <p className="hint social-empty">
              No experiences yet. Add one to show a pin on the Experiences section.
            </p>
          ) : (
            <div className="item-list">
              {skills.map((skill, index) => (
                <div className="item-row" key={`${String(skill.id)}-${index}`}>
                  <span className="item-num">{String(index + 1).padStart(2, '0')}</span>
                  <span className="item-main">
                    <strong>{String(skill.name ?? 'Experience')}</strong>
                    <span>
                      {String(skill.title ?? '') !== String(skill.name ?? '')
                        ? `${String(skill.title ?? '')} · `
                        : ''}
                      Pin at {Math.round(Number(skill.position?.x ?? 0) * 100)}% /{' '}
                      {Math.round(Number(skill.position?.y ?? 0) * 100)}%
                    </span>
                  </span>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() =>
                      setModals((current) => [...current, { kind: 'skill', index }])
                    }
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn ghost item-remove"
                    onClick={() => removeSkill(index)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="btn ghost social-add" onClick={addSkill}>
            + Add experience
          </button>
          {field.hint ? <p className="hint">{field.hint}</p> : null}
        </div>
      );
    }

    if (field.kind === 'staySliders') {
      const controls = Array.isArray(content.stay?.controls)
        ? (content.stay.controls as Array<Record<string, any>>)
        : [];
      return (
        <div className="field item-editor" key={field.path}>
          <span className="field-label">{field.label}</span>
          {controls.length === 0 ? (
            <p className="hint social-empty">
              No sliders yet. Add one below so visitors can build a stay.
            </p>
          ) : (
            <div className="item-list">
              {controls.map((control, index) => (
                <div className="item-row" key={`${String(control.id)}-${index}`}>
                  <span className="item-num">{String(index + 1).padStart(2, '0')}</span>
                  <span className="item-main">
                    <strong>{String(control.label ?? 'Slider')}</strong>
                    <span>{describeStayControl(control)}</span>
                  </span>
                  <span className="item-move">
                    <button
                      type="button"
                      className="btn ghost item-move-btn"
                      aria-label={`Move ${String(control.label ?? 'slider')} up`}
                      disabled={index === 0}
                      onClick={() => moveStaySlide(index, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn ghost item-move-btn"
                      aria-label={`Move ${String(control.label ?? 'slider')} down`}
                      disabled={index === controls.length - 1}
                      onClick={() => moveStaySlide(index, 1)}
                    >
                      ↓
                    </button>
                  </span>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() =>
                      setModals((current) => [...current, { kind: 'staySlide', index }])
                    }
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn ghost item-remove"
                    disabled={controls.length <= 1}
                    title={controls.length <= 1 ? 'Keep at least one slider' : undefined}
                    onClick={() => removeStaySlide(index)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="stay-add-row">
            <span className="stay-add-label">Add a slider</span>
            {STAY_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className="btn ghost stay-add"
                onClick={() => addStaySlide(preset.key)}
              >
                + {preset.button}
              </button>
            ))}
          </div>
          {field.hint ? <p className="hint">{field.hint}</p> : null}
        </div>
      );
    }

    if (field.kind === 'socials') {
      const rawSocials = getValue(content, field.path);
      const socials: SocialLink[] = Array.isArray(rawSocials)
        ? rawSocials
            .filter(
              (entry): entry is Record<string, unknown> =>
                Boolean(entry) && typeof entry === 'object',
            )
            .map((entry) => ({ label: String(entry.label ?? ''), url: String(entry.url ?? '') }))
        : [];
      return (
        <SocialsEditor
          key={field.path}
          label={field.label}
          hint={field.hint}
          socials={socials}
          onChange={(next) => update(field.path, next)}
        />
      );
    }

    if (field.kind === 'media' && field.kindPath) {
      const kindPath = field.kindPath;
      const mediaKind: MediaKind =
        field.videoOnly || getValue(content, kindPath) === 'video' ? 'video' : 'image';
      const mediaLabel = mediaKind === 'video' ? 'Video' : 'Image';
      return (
        <MediaFieldEditor
          key={field.path}
          field={field}
          kind={mediaKind}
          src={String(value ?? '')}
          directUpload={directUpload}
          videoOnly={field.videoOnly}
          onKindChange={(nextKind) => {
            updatePaths([
              [kindPath, nextKind],
              [field.path, ''],
            ]);
            setStatus({
              tone: 'ok',
              text: `${nextKind === 'video' ? 'Video' : 'Image'} selected. Add a ${
                nextKind === 'video' ? 'video file or URL' : 'image file or URL'
              }, then save.`,
            });
          }}
          onUpload={(file) => upload(kindPath, field.path, file)}
          onUseUrl={(src) => {
            update(field.path, src);
            setStatus({
              tone: 'ok',
              text: `${mediaLabel} URL applied. Press Save changes to publish it.`,
            });
          }}
        />
      );
    }

    return (
      <label className="field" key={field.path}>
        <span className="field-label">{field.label}</span>
        {field.kind === 'area' ? (
          <textarea
            rows={4}
            value={String(value ?? '')}
            onChange={(event) => update(field.path, event.target.value)}
          />
        ) : field.kind === 'color' ? (
          <span className="color-row">
            <input
              type="color"
              value={String(value ?? '#000000')}
              onChange={(event) => update(field.path, event.target.value)}
            />
            <input
              type="text"
              value={String(value ?? '')}
              onChange={(event) => update(field.path, event.target.value)}
            />
          </span>
        ) : field.kind === 'number' ? (
          <input
            type="number"
            step={field.step ?? '1'}
            value={typeof value === 'number' ? value : 0}
            onChange={(event) =>
              update(field.path, event.target.value === '' ? 0 : Number(event.target.value))
            }
          />
        ) : field.kind === 'check' ? (
          <span className="check-row">
            <input
              type="checkbox"
              checked={Boolean(value)}
              onChange={(event) => update(field.path, event.target.checked)}
            />
            <span>{field.hint ?? 'On'}</span>
          </span>
        ) : field.kind === 'select' ? (
          <select
            value={String(value ?? '')}
            onChange={(event) => update(field.path, event.target.value)}
          >
            {(field.options ?? []).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={String(value ?? '')}
            onChange={(event) => update(field.path, event.target.value)}
          />
        )}
        {field.hint && field.kind !== 'check' ? <span className="hint">{field.hint}</span> : null}
      </label>
    );
  };

  const renderModals = () =>
    modals.map((entry, depth) => {
      const onClose = () => closeModalAt(depth);

      if (entry.kind === 'chapter') {
        const chapters = (content.chapters as Array<Record<string, any>>) ?? [];
        const chapter = chapters[entry.index];
        if (!chapter) return null;
        const name = String(chapter.navLabel ?? chapter.title ?? 'Chapter');
        return (
          <AdminModal
            key={`chapter-${depth}-${String(chapter.id)}`}
            kicker={chapterSectionLabel(chapter, entry.index)}
            title={`Edit chapter — ${name}`}
            note={
              chapter.layout === 'capabilities'
                ? 'This chapter holds the experience pins. Press Edit on an experience to change it, or add a new one at the bottom.'
                : 'Change the text for this chapter and the left sidebar that opens from its button.'
            }
            onClose={onClose}
          >
            <div className="fields modal-fields">{chapterFields(content, entry.index).map(renderField)}</div>
          </AdminModal>
        );
      }

      if (entry.kind === 'group') {
        const groupEntry = groups.find((item) => item.id === entry.id);
        if (!groupEntry) return null;
        return (
          <AdminModal
            key={`group-${depth}-${groupEntry.id}`}
            kicker={groupEntry.kicker}
            title={groupEntry.title}
            note={groupEntry.note}
            onClose={onClose}
          >
            <div className="fields modal-fields">{groupEntry.fields.map(renderField)}</div>
          </AdminModal>
        );
      }

      if (entry.kind === 'staySlide') {
        const controls = Array.isArray(content.stay?.controls)
          ? (content.stay.controls as Array<Record<string, any>>)
          : [];
        const control = controls[entry.index];
        if (!control) return null;
        const role = String(control.role ?? 'none');
        const i = entry.index;
        const fields: Field[] = [
          text(`stay.controls.${i}.label`, 'Slider label', 'Shown to the visitor above the slider.'),
          text(
            `stay.controls.${i}.unit`,
            'Unit',
            'The small word after the number, for example nights, guests or couples.',
          ),
          {
            path: `stay.controls.${i}.role`,
            label: 'How it changes the price',
            kind: 'select',
            options: STAY_ROLE_OPTIONS,
            hint: 'Nights sets the length of the stay. Price per night adds value × nights. One-off fee adds value once.',
          },
          ...(role === 'nights' || role === 'guest-multiplier' || role === 'none'
            ? []
            : [
                numberField(
                  `stay.controls.${i}.price`,
                  'Price for one unit (USD)',
                  '1',
                  'For a couple slider with 1 couple = 1, this is the price for one couple.',
                ),
              ]),
          numberField(
            `stay.controls.${i}.min`,
            'Lowest value',
            '1',
            'The first value a visitor can pick. Use 1 so a solo guest can start at 1.',
          ),
          numberField(
            `stay.controls.${i}.defaultValue`,
            'Starting value',
            '1',
            'Where the slider starts. Use 1 for solo, 2 for a couple.',
          ),
          numberField(`stay.controls.${i}.max`, 'Highest value', '1'),
          numberField(`stay.controls.${i}.step`, 'Step', '1', 'Use 1 so the slider moves in whole numbers.'),
        ];
        return (
          <AdminModal
            key={`stay-slide-${depth}-${i}`}
            kicker={`Sanctuary stay · slider ${i + 1}`}
            title={`Edit slider — ${String(control.label ?? 'Slider')}`}
            note="This slider shows on the stay estimator. Change its words, its range or its price."
            onClose={onClose}
          >
            <div className="fields modal-fields">{fields.map(renderField)}</div>
            <div className="stay-slide-foot">
              <button
                type="button"
                className="btn ghost item-remove"
                disabled={controls.length <= 1}
                onClick={() => removeStaySlide(i)}
              >
                Remove this slider
              </button>
            </div>
          </AdminModal>
        );
      }

      const skills = Array.isArray(content.skills)
        ? (content.skills as Array<Record<string, any>>)
        : [];
      const index = entry.index;
      const skill = skills[index];
      if (!skill) return null;
      const fields: Field[] = [
        text(`skills.${index}.name`, 'Pin label', 'Shown next to the pin when a visitor hovers it.'),
        text(`skills.${index}.title`, 'Sidebar — title'),
        media(
          `skills.${index}.media.src`,
          `skills.${index}.media.kind`,
          'Sidebar — image or video',
          drawerMediaHint,
        ),
        numberField(`skills.${index}.position.x`, 'Pin x (0–1)', '0.01', '0 is the left edge, 1 is the right edge.'),
        numberField(`skills.${index}.position.y`, 'Pin y (0–1)', '0.01', '0 is the top edge, 1 is the bottom edge.'),
        text(`skills.${index}.fact.label`, 'Sidebar — first heading'),
        area(`skills.${index}.fact.body`, 'Sidebar — first text', paragraphHint),
        text(`skills.${index}.practice.label`, 'Sidebar — second heading'),
        area(`skills.${index}.practice.body`, 'Sidebar — second text', paragraphHint),
      ];
      return (
        <AdminModal
          key={`skill-${depth}-${String(skill.id)}`}
          kicker={`Experience ${index + 1}`}
          title={`Edit experience — ${String(skill.name ?? 'Experience')}`}
          note="This pin sits on the Experiences section and opens a left sidebar."
          onClose={onClose}
        >
          <div className="fields modal-fields">{fields.map(renderField)}</div>
        </AdminModal>
      );
    });

  return (
    <div className="admin">
      <aside className="sidebar">
        <a className="brand-lockup" href="/" aria-label="Mpho Editions home">
          <BrandLogo tone="on-dark" className="admin-brand-logo" />
          <span className="brand-subtitle">STUDIO · CONTENT</span>
        </a>
        <div className="workspace-label">
          <span className="workspace-dot" />
          <span>Website workspace</span>
          <span className="workspace-tag">{import.meta.env.DEV ? 'LOCAL' : 'VERCEL'}</span>
        </div>

        <nav className="nav">
          <p className="nav-heading">CONTENT LIBRARY <span>{groups.length}</span></p>
          {groups.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={entry.id === group.id ? 'active' : ''}
              aria-haspopup="dialog"
              onClick={() => {
                setActiveId(entry.id);
                setModals((current) => [...current, { kind: 'group', id: entry.id }]);
              }}
            >
              <span className="nav-index">{String(groups.indexOf(entry) + 1).padStart(2, '0')}</span>
              <span className="side-title">{entry.title}</span>
              <span className="nav-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <span className="side-foot-icon" aria-hidden="true">⌑</span>
          <div>
            <strong>Private by design</strong>
            <p>Bound to this device. Editing endpoints accept same-origin requests only.</p>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-heading">
            <p className="breadcrumb">WORKSPACE <span>/</span> CONTENT MANAGEMENT</p>
            <h1>Studio control</h1>
          </div>
          <div className="actions">
            <span className="private-badge">
              <span /> {import.meta.env.DEV ? 'LOCAL ONLY' : 'ADMIN SESSION'}
            </span>
            {onSignOut ? (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  if (!dirty || window.confirm('Sign out and discard your unsaved changes?')) {
                    void onSignOut();
                  }
                }}
              >
                Sign out
              </button>
            ) : null}
            <a className="btn ghost" href="/" target="_blank" rel="noreferrer">
              <span aria-hidden="true">↗</span> Preview site
            </a>
            <button
              type="button"
              className="btn ghost"
              aria-label="Reload saved content"
              disabled={status.tone === 'busy'}
              onClick={() => {
                if (!dirty || window.confirm('Throw away the unsaved changes?')) void load();
              }}
            >
              <span aria-hidden="true">⟳</span> Reload
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={status.tone === 'busy' || !dirty}
              onClick={() => void save()}
            >
              <span aria-hidden="true">↑</span> {status.tone === 'busy' ? 'Working…' : 'Save changes'}
            </button>
          </div>
        </header>

        {status.text ? <div className={`status ${status.tone}`}>{status.text}</div> : null}

        <main className="main-content">
          <section className="overview" aria-label="Content overview">
            <div className="overview-intro">
              <p className="kicker">YOUR EDITION, IN ONE PLACE</p>
              <h2>Good to see you.</h2>
              <p>Shape the details that make the Mpho experience feel like nowhere else.</p>
            </div>
            <div className="overview-cards">
              <article className="overview-card">
                <span className="card-icon" aria-hidden="true">◈</span>
                <span className="card-value">{content.chapters.length}</span>
                <span className="card-label">Story chapters</span>
              </article>
              <article className="overview-card">
                <span className="card-icon" aria-hidden="true">⌖</span>
                <span className="card-value">{content.skills.length}</span>
                <span className="card-label">Experiences</span>
              </article>
              <article className="overview-card">
                <span className="card-icon" aria-hidden="true">▧</span>
                <span className="card-value">{backgroundReady ? 1 : 0}</span>
                <span className="card-label">Background asset</span>
              </article>
              <article className={`overview-card save-card ${dirty ? 'is-dirty' : ''}`}>
                <span className="card-icon" aria-hidden="true">{dirty ? '◷' : '✓'}</span>
                <span className="card-value">{dirty ? 'Draft' : 'Saved'}</span>
                <span className="card-label">
                  {dirty
                    ? 'Changes to publish'
                    : import.meta.env.DEV
                      ? 'Changes backed up'
                      : 'Saved to GitHub'}
                </span>
              </article>
            </div>
          </section>

          <section className="form" key={group.id}>
            <div className="section-heading">
              <div>
                <p className="kicker">{group.kicker} <span className="heading-rule" /></p>
                <h2>{group.title}</h2>
                <p className="note">
                  {group.note ?? 'Thoughtfully update the details shown across your experience.'}
                </p>
              </div>
              <span className="section-count">
                {group.fields.length} {group.fields.some((field) => field.kind === 'chapters') ? 'LIST' : 'FIELDS'}
              </span>
            </div>
            <div className="section-open-card">
              <p>
                This section opens in a window, the same way story chapters open. Your edits stay in
                the draft until you press Save changes.
              </p>
              <button
                type="button"
                className="btn primary"
                onClick={() =>
                  setModals((current) => [...current, { kind: 'group', id: group.id }])
                }
              >
                Open {group.title} <span aria-hidden="true">↗</span>
              </button>
            </div>
            <div className="form-footer">
              <span>{dirty ? 'You have unpublished edits.' : 'Your content is up to date.'}</span>
              <button
                type="button"
                className="btn primary"
                disabled={status.tone === 'busy' || !dirty}
                onClick={() => void save()}
              >
                {status.tone === 'busy' ? 'Working…' : 'Save changes'} <span aria-hidden="true">→</span>
              </button>
            </div>
          </section>
          <footer className="main-footer">
            <span>MPHO EDITIONS <span className="footer-separator">/</span> STUDIO</span>
            <span>
              {import.meta.env.DEV
                ? 'Local content editor · Changes are backed up on save'
                : 'GitHub-backed editor · Vercel deploys saved changes'}
            </span>
          </footer>
        </main>
      </div>
      {renderModals()}
    </div>
  );
}
