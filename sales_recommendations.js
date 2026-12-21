/* Aquaverse company recommendations. No model requests or customer-data storage. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AQSalesRecommendations = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const VERSION = 'rules-v1';
  const TARGET_SEGMENTS = new Set(['INBOUND_TOUR_OPERATOR', 'TRAVEL_SERVICES', 'TRAVEL_TOURISM', 'EVENT_SERVICES', 'EDUCATION']);
  const RELATED_SEGMENTS = new Set(['HOSPITALITY', 'HOTEL_RESORT', 'HOSPITALITY_GROUP', 'RECREATION']);
  const TARGET_INDUSTRIES = /^(leisure,? travel (&|and) tourism|travel (&|and) tourism|travel agency|travel agencies|tour operator|tour operators|destination management|events? services|events? management|education|education management|primary\/secondary education|higher education|school|schools|ท่องเที่ยว|การท่องเที่ยว|บริษัททัวร์|บริการท่องเที่ยว|การศึกษา|โรงเรียน|บริการอีเวนต์)$/;
  const RELATED_INDUSTRIES = /^(hospitality|hotel|hotels|hotels? (&|and) resorts?|recreation|recreational facilities (&|and) services|leisure|โรงแรม|ที่พัก|โรงแรมและที่พัก|นันทนาการ)$/;
  const words = (en, th, language) => language === 'th' ? th : en;
  const text = (value, max = 250) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

  // Pure policy oracle for offline fixtures. Live lists must use database-ranked results.
  function evaluate(facts) {
    facts = facts && typeof facts === 'object' ? facts : {};
    const segment = text(facts.segment).toUpperCase();
    const industry = text(facts.industry).toLowerCase().replace(/\s+/g, ' ');
    let fit = 'unclassified', fitSource = '', fitValue = '';
    if (TARGET_SEGMENTS.has(segment)) {
      fit = 'target'; fitSource = 'crm.segment'; fitValue = text(facts.segment);
    } else if (TARGET_INDUSTRIES.test(industry)) {
      fit = 'target'; fitSource = 'crm.industry'; fitValue = text(facts.industry);
    } else if (RELATED_SEGMENTS.has(segment)) {
      fit = 'related'; fitSource = 'crm.segment'; fitValue = text(facts.segment);
    } else if (RELATED_INDUSTRIES.test(industry)) {
      fit = 'related'; fitSource = 'crm.industry'; fitValue = text(facts.industry);
    }
    const email = count(facts.email_contacts), phone = count(facts.phone_contacts);
    const companyPhone = facts.company_phone === true;
    const links = Math.min(3, count(facts.research_links));
    const held = facts.company_hold === true;
    const direct = email > 0 || phone > 0 || companyPhone;
    const tier = held ? 6 : fit === 'target' && direct ? 1 : fit === 'related' && direct ? 2 : fit !== 'unclassified' && links > 0 ? 3 : direct ? 4 : links > 0 ? 5 : 6;
    return {
      version: VERSION, tier, fit, fit_source: fitSource, fit_value: fitValue,
      email_contacts: email, phone_contacts: phone, company_phone: companyPhone,
      named_contacts: count(facts.named_contacts), research_links: links, company_hold: held,
      next_action: held ? 'review_company' : email ? 'review_email' : phone || companyPhone ? 'review_phone' : links ? 'research' : 'review_company'
    };
  }

  function normalize(value) {
    if (!value || typeof value !== 'object' || value.version !== VERSION) return null;
    if (!Number.isInteger(value.tier) || value.tier < 1 || value.tier > 6) return null;
    if (!['target', 'related', 'unclassified'].includes(value.fit)) return null;
    if (!['review_email', 'review_phone', 'research', 'review_company'].includes(value.next_action)) return null;
    const result = {
      version: VERSION, tier: value.tier, fit: value.fit,
      fit_source: ['crm.segment', 'crm.industry'].includes(value.fit_source) ? value.fit_source : '',
      fit_value: text(value.fit_value), email_contacts: count(value.email_contacts),
      phone_contacts: count(value.phone_contacts), named_contacts: count(value.named_contacts),
      company_phone: value.company_phone === true, research_links: Math.min(3, count(value.research_links)),
      company_hold: value.company_hold === true, next_action: value.next_action
    };
    const validTier = result.company_hold ? 6 : result.fit === 'target' && (result.email_contacts || result.phone_contacts || result.company_phone) ? 1 : result.fit === 'related' && (result.email_contacts || result.phone_contacts || result.company_phone) ? 2 : result.fit !== 'unclassified' && result.research_links ? 3 : result.email_contacts || result.phone_contacts || result.company_phone ? 4 : result.research_links ? 5 : 6;
    if (validTier !== result.tier) return null;
    return result;
  }

  function tierLabel(value, language) {
    const r = normalize(value);
    if (!r) return words('Recommendation unavailable', 'ยังไม่มีคำแนะนำ', language);
    if (r.company_hold) return words('Review company identity', 'ตรวจสอบข้อมูลบริษัทก่อน', language);
    return ({
      1: words('Priority · Target sector', 'แนะนำก่อน · กลุ่มธุรกิจเป้าหมาย', language),
      2: words('Priority · Related sector', 'น่าติดตาม · กลุ่มธุรกิจเกี่ยวข้อง', language),
      3: words('Research contact details', 'ค้นข้อมูลผู้ติดต่อเพิ่มเติม', language),
      4: words('Review business fit', 'ตรวจความเหมาะสมของธุรกิจ', language),
      5: words('Explore company', 'ศึกษาบริษัทเพิ่มเติม', language),
      6: words('More information needed', 'ต้องมีข้อมูลเพิ่มเติม', language)
    })[r.tier];
  }

  function nextActionLabel(value, language) {
    const r = normalize(value);
    if (!r) return words('Open company details', 'เปิดรายละเอียดบริษัท', language);
    return ({
      review_email: words('Review the CRM contact and draft an email', 'ตรวจผู้ติดต่อใน CRM แล้วร่างอีเมล', language),
      review_phone: words('Review the phone number and plan a call', 'ตรวจเบอร์โทรแล้ววางแผนโทรติดต่อ', language),
      research: words('Open the company links to find the right contact', 'เปิดลิงก์บริษัทเพื่อหาผู้ติดต่อที่เหมาะสม', language),
      review_company: words('Review the company record before outreach', 'ตรวจข้อมูลบริษัทก่อนติดต่อ', language)
    })[r.next_action];
  }

  function reasons(value, language) {
    const r = normalize(value);
    if (!r) return [];
    const rows = [];
    if (r.company_hold) rows.push(words('The company record has an identity or research hold.', 'ข้อมูลบริษัทมีสถานะพักตรวจตัวตนหรือผลค้นคว้า', language));
    else if (r.fit !== 'unclassified' && r.fit_source && r.fit_value) rows.push(words('CRM business classification: ', 'ประเภทกิจการใน CRM: ', language) + r.fit_value);
    else rows.push(words('The saved business category does not establish a target-sector match.', 'ข้อมูลประเภทกิจการที่มีอยู่ยังไม่ยืนยันว่าเป็นกลุ่มเป้าหมาย', language));
    if (r.email_contacts) rows.push(words(`${r.email_contacts.toLocaleString('en-US')} matching contact(s) have an email field.`, `ผู้ติดต่อที่ตรงตัวกรอง ${r.email_contacts.toLocaleString('en-US')} รายมีฟิลด์อีเมล`, language));
    if (r.phone_contacts || r.company_phone) rows.push(words('A phone number is recorded in the matching contacts or company record.', 'มีเบอร์โทรในผู้ติดต่อที่ตรงตัวกรองหรือข้อมูลบริษัท', language));
    if (r.research_links) rows.push(words(`${r.research_links} retained company research link(s).`, `มีช่องทางบริษัทที่เก็บไว้ ${r.research_links} ช่องทาง`, language));
    if (!r.email_contacts && !r.phone_contacts && !r.company_phone) rows.push(words('No email or phone is available in the matching contact fields.', 'ยังไม่มีอีเมลหรือเบอร์โทรในฟิลด์ผู้ติดต่อที่ตรงตัวกรอง', language));
    return rows;
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function renderBadge(value, language = 'en') {
    const r = normalize(value);
    const badge = element('span', `aq-rec-badge aq-rec-tier-${r ? r.tier : 'unknown'}`, tierLabel(value, language));
    badge.title = words('Priority from saved CRM fields. Not a conversion probability.', 'จัดลำดับจากฟิลด์ CRM ที่บันทึกไว้ ไม่ใช่โอกาสปิดดีลเป็นเปอร์เซ็นต์', language);
    return badge;
  }

  function renderReasons(value, language = 'en') {
    const r = normalize(value);
    const section = element('div', 'aq-rec-reasons');
    if (!r) {
      section.append(element('p', 'muted small', words('Recommendation data could not be verified. Open the company record to review it.', 'ตรวจข้อมูลคำแนะนำไม่ได้ กรุณาเปิดข้อมูลบริษัทเพื่อตรวจสอบ', language)));
      return section;
    }
    const summary = element('div', 'aq-rec-next', nextActionLabel(r, language));
    const details = element('section', 'aq-rec-evidence');
    details.append(element('div','aq-static-heading', words('Why this company?', 'ทำไมจึงแนะนำบริษัทนี้?', language)));
    const list = element('ul', '');
    reasons(r, language).forEach(reason => list.append(element('li', '', reason)));
    details.append(list, element('p', 'muted small', words('Contact fields show availability, not deliverability or permission. Company links are research candidates. No purchase intent is inferred.', 'ฟิลด์ติดต่อบอกว่ามีข้อมูล ไม่ได้ยืนยันว่าติดต่อได้จริงหรือมีสิทธิ์ส่ง ช่องทางบริษัทเป็นเบาะแสค้นคว้า และยังไม่อนุมานความสนใจซื้อ', language)));
    section.append(summary, details);
    return section;
  }

  function intro(language = 'en') {
    const node = element('section', 'aq-rec-intro');
    const heading = element('div', 'aq-rec-intro-heading');
    heading.append(element('strong', '', words('Recommended companies', 'บริษัทที่แนะนำ', language)), element('span', 'aq-rec-method', words('Rules V1', 'เกณฑ์ V1', language)));
    node.append(heading, element('p', '', words('Ranked across all matching companies using saved business categories, email/phone availability and retained research links.', 'จัดลำดับบริษัททั้งหมดที่ตรงตัวกรอง จากประเภทธุรกิจ อีเมล/โทรศัพท์ที่มีใน CRM และช่องทางค้นคว้าที่เก็บไว้', language)), element('p', 'muted small', words('This first version explains its criteria. It does not call an AI model or predict the chance of closing a deal.', 'รุ่นแรกอธิบายเกณฑ์จัดลำดับได้ ยังไม่เรียกโมเดล AI และไม่ทำนายโอกาสปิดดีล', language)));
    return node;
  }

  function isRankedResponse(response, requestedSort = 'recommended') {
    return !!response && response.recommendation_version === 1 && response.sort === requestedSort && Array.isArray(response.items) && response.items.every(item => normalize(item && item.recommendation) !== null);
  }

  return Object.freeze({ VERSION, evaluate, normalize, tierLabel, nextActionLabel, reasons, renderBadge, renderReasons, intro, isRankedResponse });
});
