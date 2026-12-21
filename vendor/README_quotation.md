# Quotation document dependencies

Self-hosted assets; quotation data is never transmitted to a PDF service.

- pdf-lib 1.17.1, MIT: https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js
  License: pdf-lib.LICENSE.md
- Montserrat variable font, SIL OFL: https://github.com/google/fonts/tree/main/ofl/montserrat
  License: Montserrat.OFL.txt
- Noto Sans Thai variable font, SIL OFL: https://github.com/google/fonts/tree/main/ofl/notosansthai
  License: NotoSansThai.OFL.txt

The fonts reproduce the Montserrat typography in the provided quotation sample,
with Noto Sans Thai for Thai text. PDF export uses browser canvas text shaping
and page-level JPEG images; the PDF is visual rather than searchable text.
The Print action uses the same document content as HTML with selectable text.
