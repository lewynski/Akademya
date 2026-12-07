<p align="center">
  <img src="./assets/banner.svg" alt="AKADEMYA — Free Study & Productivity Suite" width="100%" />
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-4f7a58?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/tools-12-c44b28?style=flat-square" alt="12 Tools" />
  <img src="https://img.shields.io/badge/stack-HTML%20%2F%20CSS%20%2F%20JS-436480?style=flat-square" alt="HTML CSS JS" />
  <img src="https://img.shields.io/badge/privacy-100%25%20in--browser-d1912a?style=flat-square" alt="100% In-Browser" />
  <img src="https://img.shields.io/badge/deploy-Vercel-2b2118?style=flat-square&logo=vercel&logoColor=ebe2ce" alt="Deploy on Vercel" />
</p>

<p align="center">
  <img src="./assets/highlight.svg" alt="100% Free & Open Source — 10 Client-Side Tools" width="320" />
</p>

# AKADEMYA

A lightweight, retro beige pixel-art web suite of **12 free study & productivity tools** built with pure HTML, CSS, and vanilla JavaScript — no build step, no sign-ups required.

AKADEMYA runs directly in your browser so your documents, notes, and files stay private on your own device. Third-party libraries are loaded lazily from jsDelivr only when a specific tool needs them.

### [Jump to the Tools ->](#included-tools)

---

## Included Tools

| # | Tool | What it does | Powered by |
|---|------|-------------|------------|
| 01 | **Presentation to PDF** | Converts `.pptx` slides (text, shapes, tables, images, backgrounds) into a downloadable PDF. | JSZip + Canvas + jsPDF |
| 02 | **Document to PDF** | Converts `.docx` Word files into a PDF preserving the original layout, fonts, colors, margins, headers, footers, tables, and images. | docx-preview + html2canvas + jsPDF |
| 03 | **Image to Text (OCR)** | Extracts editable text from photos & screenshots in 18 languages (supports clipboard paste). | Tesseract.js |
| 04 | **PDF Merger & Splitter** | Merges PDFs with reordering, extracts page ranges, splits into ZIPs, or deletes pages. | pdf-lib + JSZip |
| 05 | **Text Summarizer** | Extractive summarizer by percentage or sentence count, with paragraph/bullet output & key terms. | Built-in NLP |
| 06 | **Quiz Maker** | Generates Multiple Choice, True/False, and Fill-in-the-Blank quizzes with instant-answer mode & answer key export. | Built-in |
| 07 | **Citation Generator** | Formats citations in APA 7th, MLA 9th, Chicago 17th, Harvard, and IEEE with DOI/ISBN autofill. | Built-in + Crossref / Open Library |
| 08 | **Grammar & Clarity Checker** | Checks grammar, spelling, wordiness, passive voice, and readability (offline rules + optional LanguageTool). | Built-in + LanguageTool API |
| 09 | **Unit & Metric Converter** | Converts 13 categories (length, mass, temperature, volume, speed, data, energy, etc.) with full conversion tables. | Built-in |
| 10 | **GPA & Grade Calculator** | Supports US 4.0, percentage, and Philippine 1.00–5.00 scales, weighted grades, and final exam targets. | Built-in |
| 11 | **Equation & Matrix Solver** | Solves linear, quadratic, polynomial, and trig/exp equations, linear systems with Gauss–Jordan steps, and exact-fraction matrix ops. | math.js |
| 12 | **TikTok Downloader** | Downloads public TikTok videos without watermark (SD, HD, MP3 audio, and photo slideshows). | Vercel API + TikWM |

---

## Getting Started

### Run Locally

No dependencies or build step needed. Serve the folder with any static file server:

```bash
# Using Python
python -m http.server 8080

# Or using Node
npx serve .
```

Then open [http://localhost:8080](http://localhost:8080) in your browser.

### Deploy to Vercel

1. Push this repository to GitHub.
2. Go to [vercel.com](https://vercel.com) → **Add New → Project** and import your repo.
3. Set **Framework Preset** to **Other**, leave **Build Command** and **Output Directory** empty (root `/`), and click **Deploy**.

---

## Author

Developed by **Jon Lewyn Tanggaro**.

> *"This website is original work and is free of plagiarism, and it is free for anyone to use."*

## License

This project is licensed under the [MIT License](./LICENSE) — free for anyone to use, modify, and distribute.
