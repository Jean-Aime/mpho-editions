import { useEffect } from 'react';
import { LegalPage } from './LegalPage';
import { NotFoundPage } from './NotFoundPage';
import './legal.css';

interface LegalRouteProps {
  notFound: boolean;
}

export default function LegalRoute({ notFound }: LegalRouteProps) {
  useEffect(() => {
    const previousBodyClass = document.body.classList.contains('not-found-body');
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previousTitle = document.title;
    const previousDescription = description?.content;
    const previousCanonical = canonical?.href;
    const previousRobots = robots?.content;

    document.body.classList.toggle('not-found-body', notFound);
    document.title = notFound
      ? 'Page not found — Mpho Editions'
      : 'Privacy, cookies and terms — Mpho Editions';
    if (description) {
      description.content = notFound
        ? 'The requested page could not be found.'
        : 'Read the Mpho Editions privacy policy, cookie policy, terms of use and security reporting information.';
    }
    if (canonical) {
      canonical.href = `${window.location.origin}${notFound ? window.location.pathname : '/legal'}`;
    }
    if (robots && notFound) robots.content = 'noindex, nofollow';

    return () => {
      document.body.classList.toggle('not-found-body', previousBodyClass);
      document.title = previousTitle;
      if (description && previousDescription !== undefined) {
        description.content = previousDescription;
      }
      if (canonical && previousCanonical !== undefined) canonical.href = previousCanonical;
      if (robots && previousRobots !== undefined) robots.content = previousRobots;
    };
  }, [notFound]);

  return notFound ? <NotFoundPage /> : <LegalPage />;
}
