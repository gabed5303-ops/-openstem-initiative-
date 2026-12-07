# OpenSTEM Initiative

Free, beginner-friendly STEM and technology education: plain-language guides, practice quizzes, calculators, and printable worksheets. No account, no fee, no tracking.

**Live site:** [https://openstem-initiative.netlify.app/](https://openstem-initiative.netlify.app/)

## Built by

**Built by Gabriel Lopes De Sousa (Founder & Project Director, OpenSTEM Initiative).**

OpenSTEM Initiative is an independent, student-led educational project. It is not a registered charity, company, or school, and it does not claim partnerships or endorsements.

## What is in this repository

This is a static HTML, CSS, and JavaScript site (no build step, no framework). Version 1.0 includes:

- 12 original guides across four subjects: computer hardware, electronics and ESP32, Linux and homelab, and engineering and 3D printing
- A searchable library, quizzes, learning tools (calculators, simulators and a browser-only progress tracker), and printable worksheets plus example code
- Supporting pages for sources, updates, brand, privacy, and downloads

## How to preview locally

There is no build command. From this directory, serve the files with any static web server, for example:

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080/](http://localhost:8080/). Netlify Pretty URL behavior (`/about` serving `about.html`, `/hardware/` serving `hardware/index.html`) works automatically once the site is hosted on Netlify. Locally, use the `.html` paths if a pretty URL does not resolve.

**Suggested Netlify settings** (if this repo is later linked for continuous deployment — not configured yet):

- Branch: `main`
- Build command: leave empty (no build)
- Publish directory: `/` (site root)

## Copyright

© 2026 OpenSTEM Initiative. Copyright in the original text, graphics, and worksheets stays with the project unless a page states otherwise. Linked resources have their own terms. See [about](about.html) and [sources](sources.html).

## Notes on this copy of the files

These files are the published production site as of the deploy published at 4:53 PM ET on Saturday, November 28, 2026 (deploy `6b0b4d497b39cfc42bbafafe`). The site was created and updated with Netlify Agent Runner and is not currently linked to a Git repository. Netlify stores a source zip for those deploys, but it could not be downloaded with the available tools (the Netlify connector has no file-download operation, and no API token was available).

Because of that, this tree is the **built/published output**, which for this static site is nearly the same as the source, with these caveats:

- `_headers` was reconstructed from the live site's HTTP response headers so a future Git-based deploy does not drop the security headers. It may not be byte-identical to the original config. The current deploy also reports one redirect rule; that rule is not recoverable from public URLs and is not included here (trailing-slash behavior appears to be Netlify Pretty URLs).
- Netlify platform scripts that are injected at serve time (`/.netlify/scripts/ar` and `/.netlify/scripts/hud`) were removed from the HTML. They are not part of the site source.
- A few publish-only or config files that are not publicly served may still be missing compared with Netlify's original 83-file first upload (this tree has 79 public files plus the README, `.gitignore`, and reconstructed `_headers`).
