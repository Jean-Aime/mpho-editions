import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandLogo } from '../components/BrandMarks';

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Kind = 'text' | 'area' | 'color' | 'number' | 'check' | 'select' | 'image';

interface Field {
  path: string;
  label: string;
  kind: Kind;
  hint?: string;
  step?: string;
  options?: { value: string; label: string }[];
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
  'Separate paragraphs with a blank line; they display as separate paragraphs in the drawer.';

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
    const next = cursor[keys[i]];
    if (next === null || typeof next !== 'object') return;
    cursor = next as Record<string, unknown>;
  }
  cursor[keys[keys.length - 1]] = value;
}

function normalizeImageSource(value: string): string {
  const source = value.trim();
  if (source.startsWith('/images/')) return source;

  let url: URL;
  try {
    url = new URL(source);
  } catch {
    throw new Error('Use a public HTTPS image URL or a path beginning with /images/.');
  }

  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
    throw new Error('Image links must use HTTPS and must not contain login details.');
  }

  return url.href;
}

interface ImageFieldEditorProps {
  field: Field;
  src: string;
  onUpload: (file: File) => Promise<string | null>;
  onUseUrl: (src: string) => void;
}

interface LocalImagePreview {
  objectUrl: string;
  uploadedSrc: string | null;
}

function ImageFieldEditor({ field, src, onUpload, onUseUrl }: ImageFieldEditorProps) {
  const [url, setUrl] = useState(src);
  const [urlError, setUrlError] = useState('');
  const [previewError, setPreviewError] = useState(false);
  const [localPreview, setLocalPreview] = useState<LocalImagePreview | null>(null);
  const previewSrc =
    localPreview && (!localPreview.uploadedSrc || localPreview.uploadedSrc === src)
      ? localPreview.objectUrl
      : src;

  useEffect(() => {
    setUrl(src);
    setUrlError('');
    setPreviewError(false);
  }, [src]);

  useEffect(() => {
    const objectUrl = localPreview?.objectUrl;
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [localPreview?.objectUrl]);

  const handleUpload = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setLocalPreview({ objectUrl, uploadedSrc: null });
    setPreviewError(false);

    const uploadedSrc = await onUpload(file);
    setLocalPreview((current) =>
      current?.objectUrl === objectUrl
        ? uploadedSrc
          ? { ...current, uploadedSrc }
          : null
        : current,
    );
  };

  const applyUrl = () => {
    try {
      const nextSrc = normalizeImageSource(url);
      setLocalPreview(null);
      onUseUrl(nextSrc);
      setUrl(nextSrc);
      setUrlError('');
    } catch (error) {
      setUrlError(error instanceof Error ? error.message : 'Enter a valid public image URL.');
    }
  };

  const inputId = `image-url-${field.path.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  return (
    <div className="field image-editor">
      <span className="field-label">{field.label}</span>
      <div className="image-field">
        <div className="image-preview">
          <img
            src={previewSrc}
            alt=""
            onLoad={() => setPreviewError(false)}
            onError={() => setPreviewError(true)}
          />
          {previewError ? (
            <span className="image-preview-error">Preview unavailable</span>
          ) : null}
        </div>
        <div className="image-meta">
          <p className="file">{src}</p>
          <label className="btn ghost upload">
            Upload image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void handleUpload(file);
              }}
            />
          </label>
          <div className="image-url-controls">
            <label className="image-url-label" htmlFor={inputId}>
              Or use an image URL
            </label>
            <div className="image-url-row">
              <input
                id={inputId}
                type="text"
                value={url}
                placeholder="https://… or /images/…"
                aria-label={`Image URL for ${field.label}`}
                aria-invalid={Boolean(urlError)}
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
              <button type="button" className="btn ghost" onClick={applyUrl}>
                Use URL
              </button>
            </div>
            <p className={`hint ${urlError ? 'image-url-error' : ''}`} role={urlError ? 'alert' : undefined}>
              {urlError ||
                'Use a direct public HTTPS image link (the host must allow embedding) or a site path beginning with /images/. Save changes to publish it.'}
            </p>
            {previewError ? (
              <p className="hint image-url-error">
                Check that the URL is public and points directly to an image.
              </p>
            ) : null}
          </div>
          <p className="hint">
            {field.hint ??
              `PNG, JPG, WEBP or AVIF · up to ${import.meta.env.DEV ? '12' : '2.5'} MB`}
          </p>
        </div>
      </div>
    </div>
  );
}

const text = (path: string, label: string, hint?: string): Field => ({ path, label, kind: 'text', hint });
const area = (path: string, label: string, hint?: string): Field => ({ path, label, kind: 'area', hint });
const color = (path: string, label: string): Field => ({ path, label, kind: 'color' });
const check = (path: string, label: string, hint?: string): Field => ({ path, label, kind: 'check', hint });
const image = (path: string, label: string, hint?: string): Field => ({ path, label, kind: 'image', hint });
const numberField = (path: string, label: string, step = '1', hint?: string): Field => ({
  path,
  label,
  kind: 'number',
  step,
  hint,
});

/* -------------------------------------------------------------------------- */
/*  Panel schema                                                              */
/* -------------------------------------------------------------------------- */

function buildGroups(content: Content): Group[] {
  const groups: Group[] = [];

  groups.push({
    id: 'brand',
    kicker: 'Always visible',
    title: 'Brand & navigation',
    fields: [
      text('brand.name', 'Brand name'),
      text('brand.logo.wordmark', 'Wordmark — large'),
      text('brand.logo.wordmarkSmall', 'Wordmark — small (top pill, drawer)'),
      text('brand.logo.division', 'Division label'),
      text('brand.logo.tagline', 'Entry tagline'),
      text('brand.parent.name', 'Parent brand'),
      text('brand.parent.wordmark', 'Parent wordmark'),
      text('brand.location.short', 'Short location'),
      text('brand.location.line', 'Full location'),
      text('brand.expertCta', 'Top pill button'),
      text('brand.sound.on', 'Sound on label'),
      text('brand.sound.off', 'Sound off label'),
      ...((content.brand?.regions ?? []) as Array<{ code: string; label: string }>).flatMap((_region, i) => [
        text(`brand.regions.${i}.code`, `Region ${i + 1} — code`),
        text(`brand.regions.${i}.label`, `Region ${i + 1} — full label`),
      ]),
    ],
  });

  (content.chapters as Array<Record<string, any>>).forEach((chapter, index) => {
    const slot = String(chapter.slot ?? '');
    const sectionMatch = /SECTION_(\w+?)_/.exec(slot);
    const sectionLabel = sectionMatch ? `Section ${sectionMatch[1]}` : `Section ${index + 1}`;
    const fields: Field[] = [];
    const hasImage = chapter.asset?.kind === 'image' && typeof chapter.asset.src === 'string';

    if (hasImage) {
      fields.push(image(`chapters.${index}.asset.src`, 'Section image', 'Its size and position stay as they are.'));
    }

    fields.push(text(`chapters.${index}.navLabel`, 'Index label'));

    if (hasValue(chapter, 'eyebrow')) fields.push(text(`chapters.${index}.eyebrow`, 'Eyebrow'));
    if (hasValue(chapter, 'title')) fields.push(text(`chapters.${index}.title`, 'Title'));
    if (hasValue(chapter, 'titleSerif')) fields.push(text(`chapters.${index}.titleSerif`, 'Serif line'));
    if (hasValue(chapter, 'body')) fields.push(area(`chapters.${index}.body`, 'Body text'));
    if (hasValue(chapter, 'cta')) fields.push(text(`chapters.${index}.cta`, 'Button label'));

    fields.push(
      color(`chapters.${index}.theme.top`, 'Background — top'),
      color(`chapters.${index}.theme.bottom`, 'Background — bottom'),
      color(`chapters.${index}.theme.accent`, 'Accent'),
      check(`chapters.${index}.theme.light`, 'Light section', 'Turns the text and HUD dark.'),
    );
    if (hasValue(chapter, 'theme.horizon')) {
      fields.push(color(`chapters.${index}.theme.horizon`, 'Horizon colour'));
    }

    if (chapter.drawer) {
      fields.push(
        text(`chapters.${index}.drawer.title`, 'Drawer — title'),
        text(`chapters.${index}.drawer.kicker`, 'Drawer — kicker'),
        text(`chapters.${index}.drawer.fact.label`, 'Drawer — first label'),
        area(`chapters.${index}.drawer.fact.body`, 'Drawer — first text', paragraphHint),
        text(`chapters.${index}.drawer.practice.label`, 'Drawer — second label'),
        area(`chapters.${index}.drawer.practice.body`, 'Drawer — second text', paragraphHint),
      );
    }

    groups.push({
      id: `chapter-${index}`,
      kicker: sectionLabel,
      title: chapter.layout === 'narrative' ? 'Interlude' : String(chapter.navLabel ?? chapter.id ?? 'Section'),
      note: hasImage ? undefined : 'This section has no image.',
      fields,
    });
  });

  (content.skills as Array<Record<string, any>>).forEach((skill, index) => {
    groups.push({
      id: `skill-${index}`,
      kicker: `Hotspot ${index + 1}`,
      title: String(skill.name ?? 'Hotspot'),
      fields: [
        text(`skills.${index}.name`, 'Pin label'),
        text(`skills.${index}.title`, 'Drawer title'),
        numberField(`skills.${index}.position.x`, 'Pin x (0–1)', '0.01'),
        numberField(`skills.${index}.position.y`, 'Pin y (0–1)', '0.01'),
        text(`skills.${index}.fact.label`, 'Drawer — first label'),
        area(`skills.${index}.fact.body`, 'Drawer — first text', paragraphHint),
        text(`skills.${index}.practice.label`, 'Drawer — second label'),
        area(`skills.${index}.practice.body`, 'Drawer — second text', paragraphHint),
      ],
    });
  });

  const currencies = (content.stay?.currencies ?? []) as Array<{ code: string; symbol: string }>;
  const currencyOptions = currencies.map((currency) => ({
    value: currency.code,
    label: `${currency.code} — ${currency.symbol}`,
  }));

  groups.push({
    id: 'stay-copy',
    kicker: 'Section 7',
    title: 'Stay estimator — copy',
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
    ],
  });

  groups.push({
    id: 'stay-fields',
    kicker: 'Section 7',
    title: 'Stay estimator — fields',
    fields: [
      text('stay.seasonWindow.standard', 'Season window — standard'),
      text('stay.seasonWindow.buyout', 'Season window — full buyout'),
      ...((content.stay?.controls ?? []) as Array<{ id: string }>).flatMap((_control, i) => [
        text(`stay.controls.${i}.label`, `Control ${i + 1} — label`),
        text(`stay.controls.${i}.unit`, `Control ${i + 1} — unit`),
      ]),
      ...((content.stay?.results ?? []) as Array<{ id: string }>).flatMap((_result, i) => [
        text(`stay.results.${i}.label`, `Summary row ${i + 1} — label`),
      ]),
    ],
  });

  groups.push({
    id: 'stay-rates',
    kicker: 'Section 7',
    title: 'Stay estimator — prices',
    fields: [
      numberField('stay.rates.suiteNightly', 'Suite per night (USD)', '10'),
      numberField('stay.rates.guestNightly', 'Guest per night (USD)', '10'),
      numberField('stay.rates.permitFee', 'Gorilla permit (USD)', '10'),
      numberField('stay.rates.ritualFee', 'Ritual fee (USD)', '10'),
      numberField('stay.rates.conservationRate', 'Conservation share (0–1)', '0.01'),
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
    id: 'capabilities',
    kicker: 'Section 6',
    title: 'Experiences title',
    fields: [
      text('capabilities.eyebrow', 'Eyebrow'),
      text('capabilities.title', 'Title'),
      text('capabilities.titleSerif', 'Serif line'),
      text('capabilities.hint', 'Desktop hint'),
      text('capabilities.hintTouch', 'Touch hint'),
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
    title: 'Footer text',
    fields: [
      text('footer.left', 'Left'),
      text('footer.center', 'Centre'),
      text('footer.right', 'Right'),
      text('footer.copyright', 'Copyright', 'Use {year} and {brand} as placeholders.'),
    ],
  });

  groups.push({
    id: 'sustainability',
    kicker: 'Drawer',
    title: 'Sustainability & transparency',
    fields: [
      text('hudDrawers.sustainability.title', 'Title'),
      text('hudDrawers.sustainability.kicker', 'Kicker'),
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
  const [status, setStatus] = useState<Status>({ tone: 'busy', text: 'Loading content…' });
  const [activeId, setActiveId] = useState('brand');
  const [dirty, setDirty] = useState(false);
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
      const response = await apiFetch('/api/content', { cache: 'no-store' });
      const data = (await response.json().catch(() => ({}))) as Content & { error?: string };
      if (!response.ok) throw new Error(data.error ?? 'Could not load saved content.');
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

  const update = (path: string, value: unknown) => {
    setContent((current) => {
      if (!current) return current;
      const next = JSON.parse(JSON.stringify(current)) as Content;
      setValue(next, path, value);
      return next;
    });
    setDirty(true);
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
          : 'Saved to GitHub. The live site will update after Vercel finishes deploying.',
      });
    } catch (error) {
      setStatus({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Save failed',
      });
    }
  };

  const upload = async (path: string, file: File): Promise<string | null> => {
    setStatus({ tone: 'busy', text: 'Uploading the image…' });
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Cannot read that file'));
        reader.readAsDataURL(file);
      });
      const maxBytes = import.meta.env.DEV ? 12 * 1024 * 1024 : 2.5 * 1024 * 1024;
      if (file.size > maxBytes) {
        throw new Error(
          import.meta.env.DEV
            ? 'The image must be 12 MB or smaller.'
            : 'Images must be 2.5 MB or smaller in the hosted panel.',
        );
      }
      const response = await apiFetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: file.name, dataUrl }),
      });
      const data = (await response.json().catch(() => ({}))) as { src?: string; error?: string };
      if (!response.ok || !data.src) throw new Error(data.error ?? 'Upload failed');
      update(path, data.src);
      setStatus({
        tone: 'ok',
        text: `Image saved as ${data.src}. Press Save changes to put it on the site.`,
      });
      return data.src;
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
  const imageCount = content
    ? (content.chapters as Array<Record<string, any>>).filter(
        (chapter) => chapter.asset?.kind === 'image',
      ).length
    : 0;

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

    if (field.kind === 'image') {
      return (
        <ImageFieldEditor
          key={field.path}
          field={field}
          src={String(value ?? '')}
          onUpload={(file) => upload(field.path, file)}
          onUseUrl={(src) => {
            update(field.path, src);
            setStatus({
              tone: 'ok',
              text: 'Image URL applied. Press Save changes to publish it.',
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
              onClick={() => setActiveId(entry.id)}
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
                <span className="card-value">{imageCount}</span>
                <span className="card-label">Visual assets</span>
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
              <span className="section-count">{group.fields.length} FIELDS</span>
            </div>
            <div className="fields">{group.fields.map(renderField)}</div>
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
    </div>
  );
}
