import { BrandLogo } from '../components/BrandMarks';

export function NotFoundPage() {
  return (
    <main className="not-found">
      <a className="not-found-brand" href="/" aria-label="Mpho Editions home">
        <BrandLogo tone="on-dark" className="not-found-logo" />
      </a>
      <p className="eyebrow">404</p>
      <h1>This path is not part of the collection.</h1>
      <p className="lede">
        The page may have moved, or the link may be mistyped. Return to the experience to continue
        through the Virunga.
      </p>
      <div className="not-found-actions">
        <a className="button" href="/">
          Return to the experience
        </a>
        <a className="text-link" href="/legal">
          Privacy &amp; terms
        </a>
      </div>
    </main>
  );
}
