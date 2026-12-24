import { useEffect } from 'react';
import { BrandLogo } from '../components/BrandMarks';

export function LegalPage() {
  useEffect(() => {
    const { hash } = window.location;
    if (!hash) return;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    const timer = window.setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <a className="skip-link" href="#legal-content">
        Skip to content
      </a>

      <header className="site-head">
        <a className="brand" href="/" aria-label="Mpho Editions home">
          <BrandLogo tone="on-dark" className="brand-logo" />
        </a>
        <a className="back-link" href="/">
          Back to the experience
        </a>
      </header>

      <main id="legal-content" className="legal-main">
        <p className="eyebrow">Legal &amp; privacy</p>
        <h1>Privacy, cookies and terms</h1>
        <p className="lede">
          How Mpho Editions handles your information, cookies, and the use of this website.
        </p>
        <p className="updated">Last updated: 20 December 2026</p>

        <nav className="toc" aria-label="On this page">
          <a href="#privacy">Privacy</a>
          <a href="#cookies">Cookies</a>
          <a href="#terms">Terms</a>
          <a href="#security">Security</a>
        </nav>

        <section id="privacy" aria-labelledby="privacy-title">
          <h2 id="privacy-title">Privacy policy</h2>

          <h3>Who we are</h3>
          <p>
            Mpho Editions is a collection of conservation-led sanctuaries in Kinigi, Musanze
            District, Rwanda. This policy explains what personal information this website handles
            and how we use it.
          </p>

          <h3>Information you give us</h3>
          <p>
            When you send an inquiry, we receive the details you enter: your name, email address,
            preferred property, arrival and departure dates, and your message. We use these details
            only to answer your request and plan your stay. We do not sell or rent your personal
            information.
          </p>

          <h3>Information collected automatically</h3>
          <p>
            Our hosting provider keeps standard server logs, such as IP address, browser type, time
            of visit and requested page. We use these logs to run the site securely, prevent abuse
            and fix faults. We do not run advertising trackers or third-party analytics on this
            site.
          </p>

          <h3>Fonts and service providers</h3>
          <p>
            The site loads typefaces from Google Fonts. When your browser requests those files,
            Google receives your IP address and basic browser information. We also use Vercel to
            host the site and Clerk to protect the staff content panel. Clerk is used only by
            authorized staff, not by visitors.
          </p>

          <h3>Why we use your information</h3>
          <p>
            We use inquiry details to take steps you ask for before a possible booking, to answer
            your questions, and to meet our legal and accounting duties. We keep inquiry details
            only as long as needed for these purposes, unless the law requires a longer period.
          </p>

          <h3>Who we share it with</h3>
          <p>
            We share information only with service providers who help us run the site and our
            reservations work, or when the law requires it. Some providers may process data outside
            Rwanda. When that happens, we rely on appropriate safeguards and contracts.
          </p>

          <h3>Your rights</h3>
          <p>
            You may ask to see, correct, delete or restrict the use of your personal information,
            or object to its use. You may also complain to the data protection authority in your
            country. To make a request, contact us through the inquiry form on the home page.
          </p>

          <h3>Children</h3>
          <p>
            This website is not directed to children under 16. Please do not send us personal
            information about a child unless it is needed to plan a family stay.
          </p>

          <h3>Changes</h3>
          <p>
            We may update this policy when our services or the law change. The updated date above
            shows when this version was published.
          </p>
        </section>

        <section id="cookies" aria-labelledby="cookies-title">
          <h2 id="cookies-title">Cookie policy</h2>
          <p>
            Cookies are small text files stored by your browser. This site keeps tracking to a
            minimum and asks for your choice before using any optional cookie.
          </p>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Purpose</th>
                  <th scope="col">Type</th>
                  <th scope="col">Duration</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <code>mpho_cookie_consent</code>
                  </td>
                  <td>Remembers your cookie choice so we do not ask again.</td>
                  <td>Essential, first party</td>
                  <td>180 days</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>Optional analytics</h3>
          <p>
            No analytics tool is connected at this time. If we add one, it will load only after you
            select <strong>Accept all</strong>. It will not load when you choose{' '}
            <strong>Essential only</strong>.
          </p>

          <h3>Your choice</h3>
          <p>
            You can change your choice at any time with <strong>Cookie settings</strong> in the
            footer of the home page. You can also delete or block cookies in your browser settings.
            If you block the essential cookie, the site will ask for your choice again.
          </p>

          <h3>Advertising</h3>
          <p>We do not use advertising cookies or sell data to advertisers.</p>
        </section>

        <section id="terms" aria-labelledby="terms-title">
          <h2 id="terms-title">Terms of use</h2>

          <h3>Information on this site</h3>
          <p>
            This website gives general information about Mpho Editions, Mila Nest, Skojet Boutique
            and related experiences. Prices, dates and stay estimates are indicative only. They are
            not a booking offer. Permits, rooms and dates depend on availability and are confirmed
            only by our reservations team.
          </p>

          <h3>Intellectual property</h3>
          <p>
            The text, photographs, films, design, layout, code, brand name, logos and other content
            on this site belong to Mpho Editions or are used with permission. You may view the site
            and share links to it for personal, non-commercial use.
          </p>
          <p>
            Without our written permission, you may not copy, republish, scrape, mirror, frame or
            resell this site or a substantial part of it. You may not use its content to train
            automated systems or to build a competing site or service. Short quotations with clear
            credit and a link to this site are allowed where the law permits.
          </p>

          <h3>Acceptable use</h3>
          <p>
            You must not try to gain unauthorized access to the site, staff panel or servers. You
            must not upload malicious code, overload the service, or use automated tools to collect
            content or personal data.
          </p>

          <h3>Third-party links</h3>
          <p>
            Links to social networks or other sites are provided for convenience. We do not control
            those sites and are not responsible for their content or privacy practices.
          </p>

          <h3>Liability</h3>
          <p>
            We work to keep this site accurate and available, but we provide it as it is. To the
            extent the law allows, we are not liable for indirect loss or for loss caused by
            reliance on indicative information. Nothing in these terms limits rights that cannot be
            limited by law.
          </p>

          <h3>Governing law</h3>
          <p>
            These terms are governed by the laws of Rwanda. Disputes are subject to the courts of
            Rwanda, unless another law requires otherwise.
          </p>

          <h3>Changes</h3>
          <p>
            We may update these terms. The date at the top of this page shows the current version.
          </p>
        </section>

        <section id="security" aria-labelledby="security-title">
          <h2 id="security-title">Security</h2>
          <p>
            The public site uses HTTPS, strict browser security headers and protection against
            embedding and hotlinking. The staff content panel uses individual sign-in codes, an
            approved-user list and protected server endpoints. This lowers risk, but no website can
            be fully secure or impossible to copy.
          </p>

          <h3>Report a concern</h3>
          <p>
            If you find a security problem, please tell us before sharing it publicly. Use the
            inquiry form on the home page and start your message with <strong>Security</strong>.
            Include the page, the steps to reproduce the issue and its possible impact.
          </p>

          <h3>What to expect</h3>
          <ul>
            <li>We aim to acknowledge reports within 3 business days.</li>
            <li>We will not take legal action against good-faith research that respects privacy.</li>
            <li>
              Please do not access other people&apos;s data, disrupt the service or use spam or
              social engineering.
            </li>
            <li>Only test domains and accounts you own or have clear permission to test.</li>
          </ul>
        </section>
      </main>

      <footer className="site-foot">
        <p>&copy; 2026 Mpho Editions. Kinigi, Musanze, Rwanda.</p>
        <nav aria-label="Legal links">
          <a href="/">Home</a>
          <a href="#privacy">Privacy</a>
          <a href="#cookies">Cookies</a>
          <a href="#terms">Terms</a>
          <a href="#security">Security</a>
        </nav>
      </footer>
    </>
  );
}
