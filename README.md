# GEEK — free study & productivity tools

Ten browser-based tools in one site. Pure static HTML/CSS/JS — no build step, no backend.

| # | Tool | Powered by |
|---|------|-----------|
| 1 | Presentation to PDF (.pptx) | JSZip + canvas renderer + jsPDF |
| 2 | Image to Text (OCR) | Tesseract.js |
| 3 | PDF Merger & Splitter | pdf-lib |
| 4 | Text Summarizer | built-in extractive algorithm |
| 5 | Quiz Maker | built-in question generator |
| 6 | Citation Generator (APA/MLA/Chicago/Harvard/IEEE) | built-in + Crossref / Open Library autofill |
| 7 | Grammar & Clarity Checker | LanguageTool (optional) + built-in rules |
| 8 | Unit & Metric Converter | built-in |
| 9 | GPA & Grade Calculator | built-in |
| 10 | Equation & Matrix Solver | math.js + exact fraction algebra |

Third-party libraries load lazily from the jsDelivr CDN only when a tool needs them.

## Run locally
```bash
python -m http.server 8080   # or: npx serve .
# open http://localhost:8080
```

## Deploy
1. Push this folder to a GitHub repo.
2. On https://vercel.com → **Add New → Project** → import the repo.
3. Framework preset: **Other**. Leave build command and output directory empty (root `/`). Deploy.
