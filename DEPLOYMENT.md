# Deploying the Mpho Editions admin panel

The public site is built with Vite and can be hosted on Vercel. The production admin uses Clerk for email-code sign-in and commits content and media updates to the connected GitHub repository. Vercel redeploys the site from those commits. No application database is required.

## 1. Connect the project to Vercel

1. Push this project to a GitHub repository.
2. In Vercel, import that repository as a Vite project. Use `npm run build` as the build command and `dist` as the output directory.
3. Confirm the Vercel production branch matches the branch you plan to configure as `GITHUB_BRANCH`.

## 2. Configure Clerk email-code sign-in

1. Create a Clerk application.
2. Enable email address sign-in and email verification codes.
3. Disable public sign-up. Invite/create only the admin account that should be allowed in.
4. Copy the Clerk publishable key and secret key from the Clerk dashboard.
5. Copy the admin's Clerk user ID (it begins with `user_`) from the user details in Clerk.

The browser checks the approved email as a convenience. The API independently checks the Clerk user ID, which is the actual authorization control.
The one-time code is used when signing in; Clerk keeps a session until it expires or the admin signs out. Use the panel's **Sign out** button to end the session, or shorten the session lifetime in Clerk if you want to require a new code more often.

## 3. Create a restricted GitHub token

Create a fine-grained personal access token limited to this repository, with **Contents: Read and write** permission. Do not use a broad classic token. The server uses it to read and commit `src/config/content.json` and uploaded files under `public/images/` and `public/videos/`.

## 4. Add Vercel environment variables

In the Vercel project settings, add these values for **Production**:

| Variable | Value |
| --- | --- |
| `VITE_SITE_URL` | Public site address, for example `https://www.mpho-editions.com` (no trailing slash). Use the exact address visitors open. Used for canonical links, social cards, sitemap, robots.txt and security.txt |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk publishable key (`pk_live_...` for production) |
| `VITE_ADMIN_EMAILS` | Approved administrator email address(es), comma-separated |
| `CLERK_SECRET_KEY` | Clerk secret key; server-side only |
| `ADMIN_CLERK_USER_IDS` | Approved Clerk user ID(s), comma-separated |
| `GITHUB_OWNER` | GitHub account or organization that owns the repository |
| `GITHUB_REPO` | Repository name |
| `GITHUB_BRANCH` | Production branch name, for example `main` |
| `GITHUB_TOKEN` | Restricted fine-grained token; server-side only |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob read-write token; added automatically when a Blob store is connected (optional, needed for hosted uploads above 2.5 MB) |

Never prefix secret values with `VITE_`, and never commit real keys to the repository. `.env.example` lists the variable names without secrets. Set the server-only keys for Production only; previews should fail closed unless you deliberately configure a separate safe workflow.

After adding variables, redeploy so Vite can include the public Clerk key and approved email in the admin build. Then open `/admin` on the deployed site.

## 5. Connect Vercel Blob for large hosted videos

Vercel Functions cap one request at about 4.5 MB, so large videos cannot pass through the API route. Vercel Blob sends the file straight from the browser to storage with a short-lived token from the admin API.

1. In Vercel, open the project's **Storage** tab.
2. Choose **Create Storage → Blob**, then select **Public** access.
3. Connect the store to this project. Vercel adds `BLOB_READ_WRITE_TOKEN` to the project automatically.
4. Redeploy.

With a Blob store connected, the hosted panel uploads any image or video (up to Vercel's 5 TB per-file limit; files over 80 MB upload in parallel parts) and stores the original file without changing its resolution. Without a Blob store, hosted uploads stay capped at 2.5 MB through GitHub; use a public HTTPS video link for larger files.

## 6. Connect a Namecheap domain (optional)

Add the domain in Vercel's **Settings → Domains**, then copy the DNS records Vercel displays into Namecheap's **Advanced DNS** settings. Keep any existing email-related DNS records. Vercel provisions HTTPS after the records resolve. Set `VITE_SITE_URL` to the final live address and redeploy so every SEO link uses it.

## 7. SEO, cookies and security

`VITE_SITE_URL` is the single source for absolute links. If it is not set, the build uses `https://mphoeditions.com`. Each build writes the title, description, canonical link, Open Graph and Twitter tags, JSON-LD structured data, site icons and manifest into the HTML. It also generates `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt` and `/version.json`, and keeps `admin.html` and `/api/*` out of search indexes.

Social preview image: `public/images/og-image.jpg` (1200 × 630). App icons and the manifest live in `public/`. Replace the preview image and icons in place if the brand changes.

The public pages get a strict Content Security Policy (CSP) in a meta tag during the production build. The admin panel gets a separate policy that allows Clerk sign-in and Vercel Blob uploads. The policy allows Clerk's hosted domains, the Clerk Frontend API host read from `VITE_CLERK_PUBLISHABLE_KEY` (for example `clerk.mpho-editions.com`), and `clerk.<site host>`. If your Clerk Frontend API uses a different custom hostname, set the publishable key for the build or add the host to `buildAdminCsp` in `server/seo.ts`, then rebuild and redeploy. The panel sign-in will fail if Clerk is blocked by the policy.

`vercel.json` adds HTTP security headers to every response: HTTPS enforcement (HSTS), clickjacking protection (`frame-ancestors 'none'` and `X-Frame-Options: DENY`), MIME sniffing protection, a strict referrer policy, locked browser permissions and `Cross-Origin-Resource-Policy: same-origin`. The last header stops other websites from hotlinking or embedding files served from this domain in a browser. Files uploaded to Vercel Blob use the Blob domain and its own headers.

The public site sets one essential first-party cookie, `mpho_cookie_consent`, for 180 days after the visitor chooses in the cookie notice. It stores only the analytics choice. No analytics tool is connected. If you add one later, check `hasAnalyticsConsent()` from `src/lib/consent.ts` before loading it, and update `src/legal/LegalPage.tsx` with the tool and cookie details.

The legal page (`/legal`) and custom 404 page are React pages from `src/legal/LegalPage.tsx` and `src/legal/NotFoundPage.tsx`, routed through the main app in `src/main.tsx`. Only the main Vite app shell is used; there are no separate legal or 404 HTML entry pages. Review the legal text with your legal adviser before launch, and replace the generic contact route if you add a dedicated email address.

No public website can be made impossible to clone: visitors can always view and download files that their browser receives. The headers, CSP, admin sign-in controls and legal terms raise the cost of copying and block common abuse such as framing the site or hotlinking its media. They do not replace copyright law or, for stronger protection, a membership wall or server-side watermarking.

After the first production deploy, check the headers and CSP in a normal browser (including the admin sign-in and a Blob upload). `vite preview` applies the meta CSP but not the HTTP headers from `vercel.json`.

## 8. Connect the inquiry form to email or CRM

**Option A — email to your inbox (Web3Forms, easiest)**

1. Create a Web3Forms form for the reservations inbox and copy its access key.
2. In Vercel, add `VITE_WEB3FORMS_ACCESS_KEY` with that value for **Production**.
3. Make sure `VITE_INQUIRY_USE_WEBHOOK` is not set to `true`, then redeploy and test the live form.

Web3Forms access keys are public by design. The Free plan requires submissions to be sent directly from the visitor's browser; its API blocks server-side submissions unless you have an active paid plan and have safelisted the server IP. The site CSP allows connections only to the Web3Forms submission endpoint.
For migration, a previously configured `WEB3FORMS_ACCESS_KEY` is also read during the build and embedded into the public site bundle. You can rename it to `VITE_WEB3FORMS_ACCESS_KEY` in Vercel when convenient; do not treat either variable as a secret.

**Option B — CRM or automation webhook**

Set `INQUIRY_WEBHOOK_URL` to an HTTPS address that accepts a JSON `POST` (for example HubSpot, Pipedrive, Zapier, Make or your own service), and set `VITE_INQUIRY_USE_WEBHOOK=true` for **Production**. Each inquiry arrives as JSON with `type`, `source`, `submittedAt`, `name`, `email`, `property`, `arrival`, `departure` and `message`. The webhook URL stays server-only.

For webhook mode, the API validates submissions, requires a same-site request, limits repeat sends, and drops bot submissions through a hidden field. For Web3Forms mode, its public access key is sent from the browser as required by the Free plan.

## How publishing works

The admin API requires a valid Clerk session and an approved user ID for both reading and writing. Invalid or expired tokens get a `401` response. API responses also carry `Cache-Control: no-store` and restrictive security headers. Saving content commits the JSON file to the configured GitHub branch. Uploads use Vercel Blob when a Blob store is connected; otherwise small uploads are committed under `public/images/` or `public/videos/`. The background can be an image (PNG, JPG, WEBP, AVIF) or a video (MP4, WEBM), from an upload, a publicly accessible HTTPS link, or a site path beginning with `/images/` or `/videos/`. Vercel then builds and deploys that commit automatically.

Each build writes a small `/version.json` fingerprint of the content. Open public pages check it when the tab regains focus and once a minute, then reload themselves as soon as a newer build is live, so saved changes appear without a manual refresh. In local development, saving from `/admin` updates open public pages immediately through the dev server.

Uploaded videos keep their original file and native resolution. On the site they load only when their section is near, start muted automatically, loop inline, and use HTTP range requests so playback can start before the whole file arrives.

The Vite development panel remains available locally without production sign-in and writes only to the local project files. Local video uploads stream straight to disk with no size limit; local images allow up to 12 MB. Hosted uploads work with arbitrary video sizes when Vercel Blob is connected, and otherwise allow up to 2.5 MB per file plus public HTTPS links for larger videos.

The public experience uses WebGL2 for its animated scenes. Browsers that cannot create a WebGL2 context still show the story and controls over a static hero image.
