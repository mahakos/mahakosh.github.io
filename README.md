# Neesil website

Source for https://mahakos.github.io/mahakosh.github.io/ (GitHub Pages, plain HTML and CSS, no build step).

- `index.html`: home page
- `services.html`: the six services, engagement models and typical prices, tools and protocols
- `work.html`: five case studies, one per block in [mahakos/verikosh](https://github.com/mahakos/verikosh)
- `start.html`: how a project starts, a brief form that writes an email (nothing is stored), confidentiality rules, NDA summary and business details
- `report.html`: sample verification health-check report, written on the open APB3 design
- `bugseed.html`: the free BugSeed tool page (download, demos, government-lab section, FAQ); `bugseed-demo-report.html`, `bugseed-vhdl-demo.html`, `bugseed-grade-demo.html`: sample reports
- `downloads/`: the current BugSeed wheel, `install_bugseed.sh`, the try-it zip, `SHA256SUMS.txt` and `LICENSE.txt`. On each release: replace the wheel and zip, regenerate `SHA256SUMS.txt`, update the version and links in `bugseed.html` and `index.html`.
- `assets/site.css`, `assets/fx.js`: the "Soft circuit" design (navy and soft paper, Bricolage Grotesque headings, Figtree body, circuit canvas, one BugSeed popup per visitor)
- `404.html`, `robots.txt`, `sitemap.xml`: housekeeping. Add every new page to `sitemap.xml`.

Every number on the site should come from running code in the verikosh repo. If a result changes, update the page.
Prices on `services.html` are typical ranges; update them when real quotes move.

Site text and design © 2026 Neesil, all rights reserved. Code in verikosh is Apache-2.0.

Contact: hello.neesil@gmail.com
