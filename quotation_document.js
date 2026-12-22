/* Aquaverse quotation documents. Customer data stays in this browser.
 * pdf-lib 1.17.1 (MIT) is self-hosted; PDF pages use browser text shaping so Thai
 * marks render correctly. The export is a visual PDF; Print retains text.
 */
(function (global) {
  'use strict';
  const LOGO = 'data:image/webp;base64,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';
  const FONT = '"AQ Quote Montserrat", "AQ Quote Thai", Arial, sans-serif';
  const PAGE = { width: 794, height: 1123, margin: 38, bottom: 1068 };
  const COLOR = { ink: '#334b62', header: '#cee3f3', line: '#c7d7e5', muted: '#607184', red: '#c51414' };
  const clean = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const t = (model, en, th) => model.language === 'th' ? th : en;
  const money = value => value === null || value === '' ? '' : '฿' + Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const node = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; };
  function dateText(value, language, header = false) {
    const s = clean(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s + 'T12:00:00Z');
    return Number.isFinite(d.getTime()) ? d.toLocaleDateString(language === 'th' ? 'th-TH' : (header ? 'en-US' : 'en-GB'), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : s;
  }
  function model(quote, context = {}) {
    const blank = context.blank === true, q = blank ? {} : quote || {}, d = q.details || {}, lead = blank ? {} : context.lead || {};
    const language = context.language === 'th' ? 'th' : 'en';
    const sourceTotals = context.totals || q.totals;
    if (!blank && (!sourceTotals || sourceTotals.total === null || sourceTotals.total === undefined || !Number.isFinite(Number(sourceTotals.total)))) throw new Error('Saved quotation totals are required. Reload the quotation and try again.');
    if (!blank && !['exclusive', 'inclusive', 'net_as_quoted'].includes(q.tax_mode)) throw new Error('The saved quotation has no valid pricing treatment.');
    const totals = blank ? { subtotal: null, discount: null, vat: null, total: null } : Object.fromEntries(['gross_subtotal', 'line_discount_total', 'subtotal', 'discount', 'net', 'vat', 'total'].map(k => [k, sourceTotals[k] === null || sourceTotals[k] === undefined ? null : Number(sourceTotals[k])]));
    if (Object.values(totals).some(v => v !== null && (!Number.isFinite(v) || v < 0))) throw new Error('Invalid saved quotation totals.');
    const lines = blank ? Array.from({ length: 7 }, () => ({ description: '', qty: '', rate: '', total: '' })) : (q.lines || []).map(x => {
      const qty = Number(x.qty), rate = Number(x.rate);
      if (!Number.isInteger(qty) || qty < 1 || qty > 100000 || !Number.isFinite(rate) || rate < 0 || rate > 100000000) throw new Error('Invalid saved quotation line.');
      const discount = Number(x.discount_pct || 0);
      if (!Number.isFinite(discount) || discount < 0 || discount > 100) throw new Error('Invalid saved line discount.');
      const gross = x.gross_total === undefined || x.gross_total === null ? Math.round(qty * Math.round(rate * 100)) / 100 : Number(x.gross_total);
      const total = x.line_total === undefined || x.line_total === null ? Math.round((gross - Math.round(gross * discount) / 100) * 100) / 100 : Number(x.line_total);
      if (!Number.isFinite(gross) || !Number.isFinite(total) || gross < 0 || total < 0 || total > gross) throw new Error('Invalid saved line amount.');
      let description = clean(x.description);
      if (discount > 0) description += '\n' + (language === 'th' ? 'ส่วนลดรายการ ' : 'Line discount ') + discount + '%';
      if (x.pricing_snapshot?.model === 'tiered' || x.pricing_snapshot?.pricing_model === 'tiered' || Math.round(gross * 100) !== qty * Math.round(rate * 100)) description += '\n' + (language === 'th' ? 'ราคาต่อหน่วยแสดงค่าเฉลี่ย; ยึดยอดรายการที่บันทึก' : 'Unit price shows the effective average. Saved line total applies.');
      return { description, qty, rate, total };
    });
    if (!lines.length || lines.length > 100) throw new Error('A quotation must have 1 to 100 line items.');
    const sender = blank ? { name: '', email: '', phone: '' } : { name: clean(d.sender_name || context.sender?.name || context.ownerName), email: clean(d.sender_email || context.sender?.email), phone: clean(d.sender_phone || context.sender?.phone) };
    const m = {
      blank, language, draft: !blank && !q.issued_at && (q.status === 'Draft' || !q.external_ref), status: clean(q.status || 'Draft'),
      reference: clean(q.issued_at ? q.number : (q.external_ref || q.number)), internalReference: clean(q.number), date: dateText(q.date, language, true),
      validUntil: dateText(d.valid_until, language, true), recipient: clean(q.recipient), address: clean(q.address),
      contactName: lead.name && lead.name !== q.recipient && lead.name !== lead.company && !String(lead.name).startsWith('LINE #') ? clean(lead.name) : '',
      email: clean(lead.email), phone: clean(lead.phone), sender, lines, totals,
      details: Object.fromEntries(['agent', 'event_title', 'event_date', 'start_time', 'end_time', 'group_size', 'minimum_guarantee', 'comments', 'terms'].map(k => [k, clean(d[k])])),
      taxMode: clean(q.tax_mode), vat: q.vat === '' || q.vat === null || q.vat === undefined ? null : Number(q.vat),
      title: clean(d.document_title) || (d.agent ? (language === 'th' ? 'การจองผ่านเอเจนต์กับ Columbia Pictures Aquaverse' : 'Agent Guest booking with Columbia Pictures Aquaverse') : (language === 'th' ? 'ใบเสนอราคา · Columbia Pictures Aquaverse' : 'Quotation · Columbia Pictures Aquaverse'))
    };
    if (d.terms_style !== undefined && d.terms_style !== '') {
      if (!['plain', 'structured', 'legacy_red'].includes(d.terms_style)) throw new Error('Unsupported quotation terms style.');
      m.termsStyle = d.terms_style;
    }
    if (d.signature_mode !== undefined && d.signature_mode !== '') {
      if (!['none', 'customer', 'both'].includes(d.signature_mode)) throw new Error('Unsupported quotation signature mode.');
      m.signatureMode = d.signature_mode;
    }
    if (JSON.stringify(m).length > 500000 || m.lines.some(x => x.description.length > 20000) || m.title.length > 300 || m.recipient.length > 500 || m.address.length > 4000 || [m.contactName, m.email, m.phone, ...Object.values(m.sender)].some(x => x.length > 500)) throw new Error('Quotation content is too large to export.');
    return m;
  }
  function detailRows(m) {
    const labels = [ ['agent','Agent','เอเจนต์'], ['event_title','Event','ชื่องาน'], ['event_date','Event date','วันที่จัดงาน'], ['group_size','Group size','จำนวนผู้ร่วมงาน'], ['minimum_guarantee','Minimum guarantee','จำนวนรับประกันขั้นต่ำ'] ];
    const rows = labels.slice(0,3).filter(x=>m.blank||m.details[x[0]]).map(([key,en,th])=>({label:t(m,en,th),value:key==='event_date'?dateText(m.details[key],m.language):m.details[key]}));
    const time = value => {
      if (m.language === 'th') return value;
      const match = /^(\d{2}):(\d{2})(?::00)?$/.exec(value);
      if (!match || +match[1]>23 || +match[2]>59) return value;
      const h=+match[1]; return `${h%12||12}:${match[2]} ${h<12?'AM':'PM'}`;
    };
    if (m.blank || m.details.start_time || m.details.end_time) rows.push({label:t(m,'Event time','เวลาจัดงาน'),value:[time(m.details.start_time),time(m.details.end_time)].filter(Boolean).join(' – ')});
    rows.push(...labels.slice(3).filter(x=>m.blank||m.details[x[0]]).map(([key,en,th])=>({label:t(m,en,th),value:m.details[key]})));
    return rows;
  }
  function taxText(m) {
    if (m.previewPending) return t(m, 'Pricing incomplete or awaiting validation — amounts not shown', 'ราคาไม่ครบหรือรอตรวจสอบ — ยังไม่แสดงยอดเงิน');
    if (m.blank) return t(m, 'Pricing / VAT: ______________________________', 'วิธีคิดราคา / VAT: ______________________________');
    if (m.taxMode === 'inclusive') return t(m, 'Prices include VAT', 'ราคารวม VAT') + (m.vat !== null ? ' ' + m.vat + '%' : '');
    if (m.taxMode === 'exclusive') return t(m, 'VAT added to the price', 'บวก VAT จากราคา') + (m.vat !== null ? ' ' + m.vat + '%' : '');
    return t(m, 'Net quoted price; no separate VAT breakdown', 'ราคาสุทธิตามที่เสนอ ไม่แยก VAT');
  }
  function totalRows(m) {
    const rows = [];
    if (m.totals.line_discount_total > 0) {
      rows.push([t(m, 'Gross line amount', 'ยอดก่อนส่วนลดรายการ'), m.totals.gross_subtotal]);
      rows.push([t(m, 'Line discounts', 'ส่วนลดรายรายการ'), m.totals.line_discount_total, 'discount']);
    }
    if (m.blank || m.totals.discount > 0 || m.totals.vat !== null || m.totals.line_discount_total > 0) rows.push([t(m, m.totals.line_discount_total > 0 ? 'Subtotal after line discounts' : 'Subtotal', m.totals.line_discount_total > 0 ? 'ยอดหลังส่วนลดรายการ' : 'รวมก่อนส่วนลด'), m.totals.subtotal]);
    if (m.blank || m.totals.discount > 0) rows.push([t(m, 'Discount', 'ส่วนลด'), m.totals.discount, 'discount']);
    if (m.blank || m.totals.vat !== null) rows.push(['VAT', m.totals.vat]);
    rows.push([t(m, 'Total', 'ยอดรวม'), m.totals.total, 'total']);
    return rows;
  }
  // Presentation only: pricing, quote issuance and saved model are unchanged.
  function commentRows(m) {
    const rows = detailRows(m).map(r => ({ text: (m.details.agent && r.label === t(m, 'Agent', 'เอเจนต์') ? '' : '* ') + r.label + ': ' + (r.value || '__________________________'), bold: r.label === t(m, 'Agent', 'เอเจนต์'), detail: true }));
    const notes = m.details.comments || (m.blank ? '\n________________________________________________________________\n\n________________________________________________________________\n\n________________________________________________________________' : '');
    if (rows.length && notes) rows.push({ text: '', space: true });
    for (const raw of notes.split('\n')) {
      if (!raw.trim()) { if (notes) rows.push({ text: '', space: true }); continue; }
      // Explicit headings are rendered as text; never interpret user text as HTML.
      const heading = raw.match(/^\s*#{1,3}\s+(.+)$/);
      const knownHeading = /^(Entertainment|Food & Beverage Inclusions|Alcohol policy(?: for both packages)?|Optional rentals and exclusions)$/i.test(raw.trim());
      rows.push(heading || knownHeading ? { text: heading ? heading[1] : raw.trim(), bold: true, heading: true } : { text: raw });
    }
    return rows.length ? rows : [{ text: '' }];
  }
  // Shared plain-text grammar for HTML and PDF; no HTML interpretation.
  function termRows(m, value) {
    return clean(value).split('\n').map(raw => {
      if (!raw.trim()) return { kind: 'space', text: '' };
      if (m.termsStyle === 'structured') {
        const heading = raw.match(/^\s*#{1,3}\s+(.+)$/);
        if (heading) return { kind: 'heading', text: heading[1] };
        const bullet = raw.match(/^\s*[-*•]\s+(.+)$/);
        if (bullet) return { kind: 'bullet', text: bullet[1] };
      }
      return { kind: 'text', text: raw };
    });
  }
  function signatureParties(m) {
    if (m.signatureMode === 'customer') return [t(m, 'Signature', 'ลงนาม')];
    if (m.signatureMode === 'both') return [t(m, 'Customer signature', 'ลายเซ็นลูกค้า'), t(m, 'Aquaverse countersignature', 'ลายเซ็นตัวแทน Aquaverse')];
    return [];
  }
  function signatureLabels(m) { return [t(m,'Signature','ลายเซ็น'),t(m,'Date','วันที่'),t(m,'Printed name','ชื่อ-นามสกุล')]; }
  function signatureDocument(m) {
    const parties = signatureParties(m);
    if (!parties.length) return null;
    const section = node('section','aq-q-section aq-q-signatures');
    for (const party of parties) {
      const block = node('div','aq-q-signature-block'), fields = node('div','aq-q-signature-fields');
      block.append(node('h2','',party));
      for (const label of signatureLabels(m)) fields.append(node('div','aq-q-signature-field',label));
      block.append(fields); section.append(block);
    }
    return section;
  }
  function buildDocument(m) {
    const article = node('article', 'aq-quote-document'); article.lang = m.language;
    const brand = node('div', 'aq-q-brand'), logo = node('img', '', undefined); logo.src = LOGO; logo.alt = 'Columbia Pictures Aquaverse Thailand'; brand.append(logo);
    if (m.draft || m.blank) brand.append(node('strong', 'aq-q-status', m.blank ? t(m, 'BLANK FORM', 'แบบฟอร์มเปล่า') : t(m, 'DRAFT', 'ฉบับร่าง')));
    article.append(brand);
    const header = node('header', 'aq-q-blue'); header.append(node('h1', '', m.title));
    const columns = node('div', 'aq-q-columns'), recipient = node('div', 'aq-q-recipient'), metadata = node('div', 'aq-q-meta');
    recipient.append(node('strong', '', m.recipient || t(m, 'Recipient: ___________________', 'ผู้รับ: ___________________')), node('p', 'aq-q-pre', m.address || (m.blank ? t(m, 'Address: _____________________\n_____________________________', 'ที่อยู่: _______________________\n_____________________________') : '')));
    if (m.contactName || m.blank) recipient.append(node('strong', 'aq-q-person', m.contactName || t(m, 'Contact person: ______________', 'ผู้ติดต่อ: ___________________')));
    if (m.email || m.blank) recipient.append(node('p', '', m.email || 'Email: ______________________'));
    if (m.phone || m.blank) recipient.append(node('p', '', m.phone || t(m, 'Phone: ______________________', 'โทรศัพท์: ___________________')));
    const agent = !!m.details.agent;
    const metaRows = [[t(m, 'Reference', 'เลขอ้างอิง'), m.reference], [t(m, agent ? 'Agreement created' : 'Quotation created', 'วันที่จัดทำ'), m.date], [t(m, agent ? 'Agreement expires' : 'Valid until', 'ใช้ได้ถึง'), m.validUntil], [t(m, 'Quote created by', 'จัดทำโดย'), m.sender.name]];
    for (const [label, value] of metaRows) if (value || m.blank) metadata.append(node('p', '', label + ': ' + (value || '________________')));
    if (m.sender.email || m.blank) metadata.append(node('p', 'aq-q-sender-email', m.sender.email || 'Email: _____________________'));
    if (m.sender.phone || m.blank) metadata.append(node('p', '', m.sender.phone || t(m, 'Phone: ____________________', 'โทรศัพท์: _________________')));
    columns.append(recipient, metadata); header.append(columns); article.append(header);
    if (m.draft) article.append(node('p', 'aq-q-draft-note', t(m, 'DRAFT - For review. Exporting this document does not issue or send the quotation.', 'ฉบับร่างสำหรับตรวจสอบ การดาวน์โหลดไม่ใช่การออกหรือส่งใบเสนอราคา')));
    const body = node('div', 'aq-q-body'), comments = node('section', 'aq-q-comments');
    comments.append(node('h2', '', t(m, 'Comments from ', 'รายละเอียดจาก ') + (m.sender.name || t(m, 'the sales team', 'ทีมฝ่ายขาย'))));
    for (const r of commentRows(m)) {
      if (r.space) { const space = node('div','aq-q-note-space'); space.setAttribute('aria-hidden','true'); comments.append(space); }
      else if (r.heading) comments.append(node('h3','aq-q-note-heading',r.text));
      else comments.append(node('p', r.detail ? 'aq-q-detail' + (r.bold ? ' aq-q-detail-agent' : '') : 'aq-q-note-line',r.text));
    }
    body.append(comments);
    const products = node('section', 'aq-q-section'); products.append(node('h2', '', t(m, 'Products & Services', 'สินค้าและบริการ')));
    const table = node('table', 'aq-q-products'), thead = node('thead'), tr = node('tr');
    for (const title of [t(m, 'Item & Description', 'รายการและรายละเอียด'), t(m, 'Quantity', 'จำนวน'), t(m, 'Unit Price', 'ราคาต่อหน่วย'), t(m, 'Total', 'รวม')]) { const th = node('th', '', title); th.scope='col'; tr.append(th); }
    thead.append(tr); table.append(thead); const tbody = node('tbody');
    for (const line of m.lines) { const row = node('tr'); [line.description || (m.blank ? ' ' : '—'), line.qty, money(line.rate), money(line.total)].forEach((v, i) => row.append(node('td', i === 0 ? 'aq-q-pre' : 'aq-q-num', v))); tbody.append(row); }
    table.append(tbody); products.append(table);
    const totals = node('div', 'aq-q-totals');
    for (const [label, amount, kind] of totalRows(m)) { const row = node('div', 'aq-q-total-row ' + (kind === 'total' ? 'aq-q-grand' : '')); row.append(node('span', '', label), node('strong', '', m.blank ? '________________' : (kind === 'discount' && amount > 0 ? '- ' : '') + money(amount))); totals.append(row); }
    totals.append(node('p', 'aq-q-tax', taxText(m))); products.append(totals); body.append(products);
    const terms = node('section', 'aq-q-section aq-q-purchase');
    const termsValue = m.details.terms || (m.blank ? '________________________________________________________________\n\n________________________________________________________________' : t(m, 'No additional terms recorded.', 'ยังไม่ระบุเงื่อนไขเพิ่มเติม'));
    if (!m.termsStyle || m.termsStyle === 'legacy_red') {
      terms.append(node('h2', '', t(m, 'Purchase terms', 'เงื่อนไขซื้อ')), node('p', 'aq-q-pre aq-q-terms', termsValue));
    } else {
      terms.append(node('h2', '', t(m, 'Terms', 'เงื่อนไข')));
      const content = node('div','aq-q-flex-terms'); let list = null;
      for (const r of termRows(m, termsValue)) {
        if (r.kind === 'bullet') {
          if (!list) { list = node('ul','aq-q-term-list'); content.append(list); }
          list.append(node('li','',r.text));
        } else {
          list = null;
          if (r.kind === 'space') { const gap=node('div','aq-q-term-space'); gap.setAttribute('aria-hidden','true'); content.append(gap); }
          else content.append(node(r.kind === 'heading' ? 'h3' : 'p', r.kind === 'heading' ? 'aq-q-term-heading' : 'aq-q-pre', r.text));
        }
      }
      terms.append(content);
    }
    body.append(terms);
    const signatures = signatureDocument(m); if (signatures) body.append(signatures);
    const sender = node('section', 'aq-q-section aq-q-contact'); sender.append(node('h2', '', t(m, 'Questions? Contact me', 'สอบถามเพิ่มเติม')));
    if (m.sender.name && !m.blank) { const initials = m.sender.name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0] || '').join('').toUpperCase(); if (initials) { const avatar = node('div','aq-q-avatar',initials); avatar.setAttribute('aria-hidden','true'); sender.append(avatar); } }
    for (const value of [m.sender.name, m.sender.email, m.sender.phone]) if (value) sender.append(node('p', '', value));
    if (m.blank) for (const label of [t(m,'Name: ______________________','ชื่อ: ______________________'),'Email: ______________________',t(m,'Phone: ______________________','โทรศัพท์: ______________________')]) sender.append(node('p','',label));
    sender.append(node('p', 'aq-q-legal', 'Amazon Falls Co. Ltd. (Head Office)\n888 Moo 8, Na Jomtien, Sattahip\nChonburi, 20250\nThailand')); body.append(sender); article.append(body);
    return article;
  }
  function words(text, locale, granularity = 'word') {
    if (typeof Intl.Segmenter === 'function') return [...new Intl.Segmenter(locale, { granularity }).segment(text)].map(x => x.segment);
    return granularity === 'word' ? text.split(/(\s+)/) : Array.from(text);
  }
  function wrapText(ctx, text, width, locale) {
    const result = [];
    for (const paragraph of clean(text).split('\n')) {
      if (!paragraph) { result.push(''); continue; }
      let line = '';
      for (const token of words(paragraph, locale)) {
        if (ctx.measureText(line + token).width <= width) { line += token; continue; }
        if (line.trim()) { result.push(line.trimEnd()); line = ''; }
        if (ctx.measureText(token).width <= width) { line = token.trimStart(); continue; }
        for (const char of words(token, locale, 'grapheme')) {
          if (line && ctx.measureText(line + char).width > width) { result.push(line); line = ''; }
          line += char;
        }
      }
      result.push(line.trimEnd());
    }
    return result;
  }
  // Layout commands are small; only a single page canvas is kept during export.
  function layout(m) {
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) throw new Error('Canvas is not available in this browser. Use Print instead.');
    const pages = [[]]; let page = pages[0], y = PAGE.margin;
    const width = PAGE.width - PAGE.margin * 2, left = PAGE.margin;
    const font = (size = 12.5, bold = false) => (bold ? '700' : '400') + ' ' + size + 'px ' + FONT;
    const lines = (text, maxWidth, size = 12.5, bold = false) => { measure.font = font(size, bold); return wrapText(measure, text, maxWidth, m.language); };
    function add(command) { page.push(command); }
    function textLine(text, x, top, size = 12.5, bold = false, color = COLOR.ink, align = 'left') { add({ type: 'text', text, x, y: top, size, bold, color, align }); }
    function rule(top, x = left, length = width, color = COLOR.line) { add({ type: 'line', x, y: top, width: length, color }); }
    function newPage() {
      page = []; pages.push(page); y = PAGE.margin;
      textLine('Columbia Pictures Aquaverse', left, y, 10, true);
      textLine((m.blank ? t(m, 'Blank quotation form', 'แบบฟอร์มใบเสนอราคา') : m.reference) + (m.draft ? ' · DRAFT' : ''), PAGE.width - left, y, 9, false, COLOR.muted, 'right');
      rule(y + 21); y += 40;
    }
    function ensure(height) { if (y + height > PAGE.bottom) newPage(); }
    function paragraph(text, opts = {}) {
      const x = opts.x ?? left, maxWidth = opts.width ?? width, size = opts.size || 12.5, lh = opts.lineHeight || 21;
      const ls = lines(text, maxWidth, size, opts.bold);
      for (const line of ls) { ensure(lh); textLine(line, x, y, size, opts.bold, opts.color); y += lh; }
      y += opts.after ?? 7;
    }
    function heading(text) { ensure(52); textLine(text, left, y, 14, true); y += 30; }
    add({ type: 'logo', x: left + 7, y: y + 4, width: 218, height: 81.5 });
    if (m.draft || m.blank) textLine(m.blank ? t(m, 'BLANK FORM', 'แบบฟอร์มเปล่า') : t(m, 'DRAFT', 'ฉบับร่าง'), PAGE.width - left, y + 30, 15, true, COLOR.muted, 'right');
    y += 106;
    const titleLines = lines(m.title, width - 32, 17, true);
    const recipient = [m.recipient || t(m, 'Recipient: _____________________', 'ผู้รับ: _____________________'), m.address || (m.blank ? t(m, 'Address: _______________________\n_______________________________', 'ที่อยู่: _________________________\n_______________________________') : ''), m.contactName || (m.blank ? t(m, 'Contact person: ________________', 'ผู้ติดต่อ: _____________________') : ''), m.email || (m.blank ? 'Email: _______________________' : ''), m.phone || (m.blank ? t(m, 'Phone: _______________________', 'โทรศัพท์: ____________________') : '')].filter(Boolean);
    const meta = [t(m, 'Reference', 'เลขอ้างอิง') + ': ' + (m.reference || '________________'), t(m, m.details.agent ? 'Agreement created' : 'Quotation created', 'วันที่จัดทำ') + ': ' + (m.date || '________________'), m.validUntil ? t(m, m.details.agent ? 'Agreement expires' : 'Valid until', 'ใช้ได้ถึง') + ': ' + m.validUntil : (m.blank ? t(m, 'Valid until: ___________________', 'ใช้ได้ถึง: _____________________') : ''), t(m, 'Quote created by', 'จัดทำโดย') + ': ' + (m.sender.name || '________________'), m.sender.email || (m.blank ? 'Email: _______________________' : ''), m.sender.phone || (m.blank ? t(m, 'Phone: _______________________', 'โทรศัพท์: ____________________') : '')].filter(Boolean);
    const colWidth = (width - 48) / 2, leftLines = recipient.flatMap((x, i) => lines(x, colWidth, 12.5, i === 0).map(v => ({ value: v, bold: i === 0 }))), rightLines = meta.flatMap(x => lines(x, colWidth, 12.5));
    let leftOffset = 0, rightOffset = 0, firstHeader = true;
    do {
      const headerTitle = firstHeader ? titleLines : [t(m, 'Quotation details (continued)', 'รายละเอียดใบเสนอราคา (ต่อ)')];
      const fixedHeight = 24 + headerTitle.length * 25 + 28 + 27;
      ensure(fixedHeight + 44);
      const capacity = Math.max(1, Math.floor((PAGE.bottom - y - fixedHeight) / 22));
      const leftPart = leftLines.slice(leftOffset, leftOffset + capacity), rightPart = rightLines.slice(rightOffset, rightOffset + capacity);
      const blockHeight = fixedHeight + Math.max(leftPart.length, rightPart.length) * 22;
      add({ type: 'rect', x: 0, y, width: PAGE.width, height: blockHeight, fill: COLOR.header });
      let ty = y + 24; headerTitle.forEach(v => { textLine(v, left + 16, ty, 17, true, '#122638'); ty += 25; }); ty += 28;
      leftPart.forEach((v, i) => textLine(v.value, left + 16, ty + i * 22, 12.5, v.bold));
      rightPart.forEach((v, i) => textLine(v, PAGE.width - left - 16, ty + i * 22, 12.5, false, COLOR.ink, 'right'));
      y += blockHeight + 22; leftOffset += leftPart.length; rightOffset += rightPart.length; firstHeader = false;
      if (leftOffset < leftLines.length || rightOffset < rightLines.length) newPage();
    } while (leftOffset < leftLines.length || rightOffset < rightLines.length);
    if (m.draft) paragraph(t(m, 'DRAFT - For review. This export does not issue or send the quotation.', 'ฉบับร่างสำหรับตรวจสอบ การดาวน์โหลดไม่ใช่การออกหรือส่งใบเสนอราคา'), { size: 10, color: COLOR.muted, lineHeight: 17, after: 14 });
    const commentLines = commentRows(m).flatMap(row => lines(row.text, width - 44, 12.5, !!row.bold).map(value => ({ value, bold: !!row.bold })));
    let index = 0;
    while (index < commentLines.length) {
      const commentTitle = index ? t(m, 'Comments (continued)', 'รายละเอียด (ต่อ)') : t(m, 'Comments from ', 'รายละเอียดจาก ') + (m.sender.name || t(m, 'the sales team', 'ทีมฝ่ายขาย'));
      const commentTitleLines = lines(commentTitle, width - 44, 13, true);
      const titleHeight = 23 + commentTitleLines.length * 21;
      ensure(titleHeight + 51); const available = Math.floor((PAGE.bottom - y - titleHeight - 18) / 21);
      const count = Math.max(1, Math.min(available, commentLines.length - index));
      const boxHeight = titleHeight + 8 + count * 21;
      add({ type: 'rect', x: left + 3, y, width: width - 6, height: boxHeight, stroke: COLOR.ink });
      commentTitleLines.forEach((v, i) => textLine(v, left + 22, y + 17 + i * 21, 13, true));
      commentLines.slice(index, index + count).forEach((v, i) => textLine(v.value, left + 22, y + titleHeight + i * 21, 12.5, v.bold));
      y += boxHeight + 25; index += count; if (index < commentLines.length) newPage();
    }
    ensure(130); heading(t(m, 'Products & Services', 'สินค้าและบริการ'));
    const descWidth = width * .53, qtyX = left + width * .65, priceX = left + width * .81, totalX = left + width;
    function numericLine(value, x, top, maxWidth, size = 10.5, bold = false) {
      let chosen = size;
      measure.font = font(chosen, bold);
      while (measure.measureText(value).width > maxWidth && chosen > 5) { chosen -= .25; measure.font = font(chosen,bold); }
      textLine(value,x,top,chosen,bold,COLOR.ink,'right');
    }
    function tableHead() {
      textLine(t(m, 'Item & Description', 'รายการและรายละเอียด'), left, y, 11, true);
      textLine(t(m, 'Quantity', 'จำนวน'), qtyX, y, 11, true, COLOR.ink, 'right');
      textLine(t(m, 'Unit Price (THB)', 'ราคา/หน่วย (บาท)'), priceX, y, 10, true, COLOR.ink, 'right');
      textLine(t(m, 'Total (THB)', 'รวม (บาท)'), totalX, y, 10, true, COLOR.ink, 'right');
      rule(y + 27); y += 39;
    }
    ensure(80); tableHead();
    for (const item of m.lines) {
      const descLines = lines(item.description || (m.blank ? ' ' : '—'), descWidth, 11.5), rowHeight = Math.max(39, descLines.length * 19 + 20);
      if (rowHeight <= PAGE.bottom - 130) {
        if (y + rowHeight > PAGE.bottom) { newPage(); tableHead(); }
        descLines.forEach((v, i) => textLine(v, left + 4, y + i * 19, 11.5));
        numericLine(String(item.qty), qtyX, y, width*.12-8);
        numericLine(money(item.rate), priceX, y, priceX-qtyX-8);
        numericLine(money(item.total), totalX, y, totalX-priceX-8);
        y += rowHeight; rule(y - 9);
      } else {
        let di = 0;
        while (di < descLines.length) {
          if (y + 60 > PAGE.bottom) { newPage(); tableHead(); }
          const count = Math.max(1, Math.min(Math.floor((PAGE.bottom - y - 20) / 19), descLines.length - di));
          descLines.slice(di, di + count).forEach((v, i) => textLine(v, left + 4, y + i * 19, 11.5));
          if (di === 0) { numericLine(String(item.qty), qtyX, y, width*.12-8); numericLine(money(item.rate), priceX, y, priceX-qtyX-8); numericLine(money(item.total), totalX, y, totalX-priceX-8); }
          di += count; y += count * 19 + 20; rule(y - 9);
          if (di < descLines.length) { newPage(); tableHead(); }
        }
      }
    }
    const totals = totalRows(m); ensure(totals.length * 29 + 58); y += 10;
    for (const [label, amount, kind] of totals) {
      if (kind === 'total') rule(y - 9, left + width * .57, width * .43);
      textLine(label, left + width * .58, y, kind === 'total' ? 14 : 12.5, kind === 'total');
      numericLine(m.blank ? '________________' : (kind === 'discount' && amount > 0 ? '- ' : '') + money(amount), totalX, y, width*.29, kind === 'total' ? 14 : 12.5, true); y += 29;
    }
    paragraph(taxText(m), { size: 10, color: COLOR.muted, lineHeight: 17, after: 21 });
    const termsText = m.details.terms || (m.blank ? '_____________________________________________________________________\n\n_____________________________________________________________________' : t(m, 'No additional terms recorded.', 'ยังไม่ระบุเงื่อนไขเพิ่มเติม'));
    if (!m.termsStyle || m.termsStyle === 'legacy_red') {
      const termsLines = lines(termsText, width, 12.5, true);
      ensure(Math.min(250, 30 + termsLines.length * 21 + 23));
      heading(t(m, 'Purchase terms', 'เงื่อนไขซื้อ'));
      for (const termLine of termsLines) {
        if (y + 21 > PAGE.bottom) { newPage(); heading(t(m, 'Purchase terms (continued)', 'เงื่อนไขซื้อ (ต่อ)')); }
        textLine(termLine, left, y, 12.5, true, COLOR.red); y += 21;
      }
      y += 23;
    } else {
      ensure(100); heading(t(m,'Terms','เงื่อนไข'));
      for (const row of termRows(m, termsText)) {
        if (row.kind === 'space') { if (y + 10 <= PAGE.bottom) y += 10; continue; }
        const bold = row.kind === 'heading', bullet = row.kind === 'bullet', indent = bullet ? 20 : 0;
        const ls = lines(row.text, width - indent, 12.5, bold);
        if (bold && y + Math.min(ls.length * 21 + 24, 90) > PAGE.bottom) { newPage(); heading(t(m,'Terms (continued)','เงื่อนไข (ต่อ)')); }
        for (let i=0;i<ls.length;i++) {
          if (y+21>PAGE.bottom) { newPage(); heading(t(m,'Terms (continued)','เงื่อนไข (ต่อ)')); }
          if (bullet && i===0) textLine('•',left+5,y,12.5,false);
          textLine(ls[i],left+indent,y,12.5,bold,COLOR.ink); y+=21;
        }
        if (bold) y+=5;
      }
      y += 23;
    }
    // Keep each signature block together and provide generous wet-signature space.
    for (const party of signatureParties(m)) {
      ensure(194); heading(party);
      const half = width*.36, dateX = left + width*.52, labels = signatureLabels(m);
      y += 54; rule(y,left,half,COLOR.ink); rule(y,dateX,half,COLOR.ink);
      textLine(labels[0],left,y+6,11.5,false,COLOR.muted); textLine(labels[1],dateX,y+6,11.5,false,COLOR.muted);
      y += 64; rule(y,left,half,COLOR.ink); textLine(labels[2],left,y+6,11.5,false,COLOR.muted); y += 42;
    }
    const flexible = !!(m.termsStyle || m.signatureMode);
    const contactLines = [m.sender.name, m.sender.email, m.sender.phone].filter(Boolean);
    const legalText = 'Amazon Falls Co. Ltd. (Head Office)\n888 Moo 8, Na Jomtien, Sattahip\nChonburi, 20250\nThailand';
    const contactHeight = 30 + (contactLines.length ? lines(contactLines.join('\n'), width, 12.5).length * 21 + 15 : 0) + lines(legalText, width, 12.5).length * 21;
    ensure(flexible ? Math.min(contactHeight, PAGE.bottom - PAGE.margin - 40) : 210); heading(t(m, 'Questions? Contact me', 'สอบถามเพิ่มเติม'));
    const senderLines = [m.sender.name, m.sender.email, m.sender.phone].filter(Boolean);
    if (senderLines.length) paragraph(senderLines.join('\n'), { after: 15 });
    paragraph('Amazon Falls Co. Ltd. (Head Office)\n888 Moo 8, Na Jomtien, Sattahip\nChonburi, 20250\nThailand', { after: 0 });
    pages.forEach((commands, i) => {
      commands.push({ type: 'line', x: left, y: PAGE.bottom + 14, width, color: COLOR.line });
      commands.push({ type: 'text', text: m.blank ? t(m, 'Blank quotation form', 'แบบฟอร์มใบเสนอราคา') : (m.draft ? 'DRAFT · ' : '') + m.reference, x: left, y: PAGE.bottom + 24, size: 9, bold: false, color: COLOR.muted, align: 'left' });
      commands.push({ type: 'text', text: (i + 1) + ' / ' + pages.length, x: PAGE.width - left, y: PAGE.bottom + 24, size: 9, bold: false, color: COLOR.muted, align: 'right' });
    });
    if (pages.length > 50) throw new Error('This quotation exceeds 50 PDF pages. Shorten the description or use Print.');
    return pages;
  }
  let libraryPromise = null;
  function pdfLibrary() {
    if (global.PDFLib?.PDFDocument) return Promise.resolve(global.PDFLib);
    if (!libraryPromise) libraryPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script'); script.src = new URL('vendor/pdf-lib.min.js', document.baseURI).href;
      script.onload = () => global.PDFLib?.PDFDocument ? resolve(global.PDFLib) : reject(new Error('PDF library did not load.'));
      script.onerror = () => { libraryPromise = null; script.remove(); reject(new Error('Unable to load the PDF library. Reload the page or use Print.')); };
      document.head.append(script);
    });
    return libraryPromise;
  }
  async function loadLogo() { const img = new Image(); img.src = LOGO; await img.decode(); return img; }
  // The live preview and PDF use the same layout commands and drawing code.
  function paintPage(ctx, commands, logo, scale) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PAGE.width, PAGE.height);
      for (const command of commands) {
        if (command.type === 'text') { ctx.font = (command.bold ? '700' : '400') + ' ' + command.size + 'px ' + FONT; ctx.fillStyle = command.color; ctx.textBaseline = 'top'; ctx.textAlign = command.align || 'left'; ctx.fillText(command.text, command.x, command.y); }
        else if (command.type === 'logo') ctx.drawImage(logo, command.x, command.y, command.width, command.height);
        else if (command.type === 'rect') { if (command.fill) { ctx.fillStyle = command.fill; ctx.fillRect(command.x, command.y, command.width, command.height); } if (command.stroke) { ctx.strokeStyle = command.stroke; ctx.lineWidth = .7; ctx.strokeRect(command.x, command.y, command.width, command.height); } }
        else if (command.type === 'line') { ctx.strokeStyle = command.color; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(command.x, command.y); ctx.lineTo(command.x + command.width, command.y); ctx.stroke(); }
      }
  }
  let previewAssets;
  async function preparePreview(quote, context = {}) {
    const m = model(quote, context);
    if (context.previewPending) {
      m.previewPending = true;
      m.totals = Object.fromEntries(Object.keys(m.totals).map(k => [k, null]));
      m.lines = m.lines.map((line, index) => ({...line, qty: context.previewQuantities?.[index] ?? '', rate: '', total: ''}));
    }
    if (!previewAssets) previewAssets = Promise.all([loadLogo(), document.fonts ? Promise.all([document.fonts.load('400 13px "AQ Quote Montserrat"'), document.fonts.load('700 13px "AQ Quote Montserrat"'), document.fonts.load('400 13px "AQ Quote Thai"'), document.fonts.load('700 13px "AQ Quote Thai"')]) : Promise.resolve()]).catch(error => { previewAssets = null; throw error; });
    const [logo] = await previewAssets;
    const pages = layout(m);
    return {pageCount: pages.length, draw(canvas, index, scale = 1.5) {
      if (!Number.isInteger(index) || index < 0 || index >= pages.length) throw new Error('Invalid preview page.');
      canvas.width = Math.round(PAGE.width * scale); canvas.height = Math.round(PAGE.height * scale);
      const ctx = canvas.getContext('2d', {alpha: false}); if (!ctx) throw new Error('Canvas is unavailable.');
      paintPage(ctx, pages[index], logo, scale);
    }, pageText(index) { return pages[index]?.filter(c => c.type === 'text').map(c => c.text).join('\n') || ''; }};
  }
  async function createPdf(quote, context = {}) {
    const m = model(quote, context);
    const [lib, logo] = await Promise.all([pdfLibrary(), loadLogo(), document.fonts ? Promise.all([document.fonts.load('400 13px "AQ Quote Montserrat"'), document.fonts.load('700 13px "AQ Quote Montserrat"'), document.fonts.load('400 13px "AQ Quote Thai"'), document.fonts.load('700 13px "AQ Quote Thai"')]) : Promise.resolve()]);
    const pages = layout(m), pdf = await lib.PDFDocument.create();
    pdf.setTitle((m.draft ? 'Draft - ' : '') + (m.blank ? 'Aquaverse blank quotation form' : 'Aquaverse quotation ' + m.reference));
    pdf.setCreator('Aquaverse Sales CRM'); pdf.setProducer('Aquaverse Sales CRM / pdf-lib 1.17.1');
    pdf.setLanguage(m.language === 'th' ? 'th-TH' : 'en');
    const canvas = document.createElement('canvas'); canvas.width = PAGE.width * 2; canvas.height = PAGE.height * 2;
    const ctx = canvas.getContext('2d', { alpha: false }); if (!ctx) throw new Error('Canvas is unavailable. Use Print instead.');
    for (let i = 0; i < pages.length; i++) {
      paintPage(ctx, pages[i], logo, 2);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .95)); if (!blob) throw new Error('Unable to render this PDF page.');
      const image = await pdf.embedJpg(await blob.arrayBuffer()); const page = pdf.addPage([595.28, 841.89]); page.drawImage(image, { x: 0, y: 0, width: 595.28, height: 841.89 });
      context.onProgress?.(i + 1, pages.length);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    canvas.width = canvas.height = 0;
    const bytes = await pdf.save();
    const name = (m.blank ? 'Aquaverse_Quotation_Blank_Form' : (m.draft ? 'DRAFT_' : '') + (m.reference || 'Aquaverse_Quotation')).replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 100);
    return { bytes, filename: name + '.pdf', pageCount: pages.length };
  }
  async function downloadPdf(quote, context = {}) {
    const result = await createPdf(quote, context), url = URL.createObjectURL(new Blob([result.bytes], { type: 'application/pdf' })), a = node('a');
    a.href = url; a.download = result.filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    return { filename: result.filename, pageCount: result.pageCount };
  }
  async function printDocument(m) {
    document.querySelector('.aq-quote-print-root')?.remove();
    const root = node('div', 'aq-quote-print-root'); root.append(buildDocument(m)); document.body.append(root);
    await Promise.all([...root.querySelectorAll('img')].map(i => i.decode().catch(() => {}))); if (document.fonts) await document.fonts.ready;
    document.body.classList.add('aq-print-quotation');
    const cleanup = () => { document.body.classList.remove('aq-print-quotation'); root.remove(); };
    window.addEventListener('afterprint', cleanup, { once: true });
    try { window.print(); } catch (error) { cleanup(); throw error; }
  }
  function open(quote, context = {}) {
    const old = document.getElementById('crm-modal'); if (old) { if (old.open) old.close(); old.remove(); }
    const dlg = node('dialog', 'crm-modal aq-quote-dialog'); dlg.id = 'crm-modal';
    let language = context.language === 'th' ? 'th' : 'en', busy = false;
    const toolbar = node('div', 'aq-q-toolbar'), title = node('h2', '', language === 'th' ? 'ใบเสนอราคา' : 'Quotation document'), actions = node('div', 'aq-q-actions');
    const selector = node('select'); selector.setAttribute('aria-label', 'Document language');
    for (const [value, text] of [['en', 'English'], ['th', 'ไทย']]) { const option = node('option', '', text); option.value = value; selector.append(option); } selector.value = language;
    const button = (text, callback, cls = 'btn') => { const b = node('button', cls, text); b.type = 'button'; b.addEventListener('click', callback); return b; };
    const preview = node('div', 'aq-q-preview'), status = node('p', 'aq-q-export-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    const render = () => { const m = model(quote, { ...context, language }); preview.replaceChildren(buildDocument(m), footer); return m; };
    const close = button(language === 'th' ? 'ปิด' : 'Close', () => dlg.close());
    const pdf = button(language === 'th' ? 'ดาวน์โหลด PDF' : 'Download PDF', async () => {
      if (busy) return; busy = true; pdf.disabled = print.disabled = selector.disabled = true;
      status.textContent = language === 'th' ? 'กำลังสร้าง PDF…' : 'Preparing PDF…';
      try { const result = await downloadPdf(quote, { ...context, language, onProgress: (p, count) => { status.textContent = (language === 'th' ? 'กำลังสร้าง PDF หน้า ' : 'Preparing PDF page ') + p + ' / ' + count; } }); status.textContent = (language === 'th' ? 'สร้าง PDF แล้ว: ' : 'PDF prepared: ') + result.filename + ' · ' + result.pageCount + (language === 'th' ? ' หน้า' : ' pages'); }
      catch (e) { status.textContent = e.message || 'Unable to create PDF. Use Print instead.'; }
      finally { busy = false; pdf.disabled = print.disabled = selector.disabled = false; }
    }, 'btn primary');
    const print = button(language === 'th' ? 'พิมพ์' : 'Print', () => printDocument(model(quote, { ...context, language })).catch(e => { status.textContent = e.message; }));
    const footer = node('div', 'aq-q-export-footer'); footer.append(pdf, print, status);
    const updateLanguage = () => {
      title.textContent = language === 'th' ? 'ใบเสนอราคา' : 'Quotation document';
      close.textContent = language === 'th' ? 'ปิด' : 'Close';
      pdf.textContent = language === 'th' ? 'ดาวน์โหลด' : 'Download';
      pdf.setAttribute('aria-label', language === 'th' ? 'ดาวน์โหลด PDF' : 'Download PDF');
      print.textContent = language === 'th' ? 'พิมพ์ใบเสนอราคา' : 'Print quote';
      print.setAttribute('aria-label', language === 'th' ? 'พิมพ์' : 'Print');
      dlg.setAttribute('aria-label', title.textContent);
    };
    selector.addEventListener('change', () => { language = selector.value; status.textContent = ''; updateLanguage(); render(); });
    updateLanguage(); actions.append(selector, close); toolbar.append(title, actions); dlg.append(toolbar, preview);
    dlg.setAttribute('aria-label', title.textContent); dlg.addEventListener('close', () => dlg.remove(), { once: true });
    render(); document.body.append(dlg); dlg.showModal(); return dlg;
  }
  global.AQQuoteDocument = Object.freeze({ open, openBlank: context => open(null, { ...context, blank: true }), createPdf, downloadPdf, buildModel: model, buildDocument, layout, preparePreview });
})(window);
