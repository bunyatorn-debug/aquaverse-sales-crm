'use strict';
/* Additive CRM workspaces. Every record, filter and mutation remains authorized server-side. */
(function (global) {
  const VERSION = '4.1.1';
  let config = null, identity = '', revision = 0, activeDataTab = 'records', pendingLineThread = null;
  let inboxPreference = {view: 'all', channel: ''};
  const categoryNames = {
    school: ['School', 'โรงเรียน'], hotel: ['Hotel', 'โรงแรม'],
    corporate: ['Corporate', 'องค์กร'], agent: ['Travel agent', 'ตัวแทนท่องเที่ยว'],
    other: ['Other', 'อื่น ๆ'], uncategorized: ['Uncategorized / review', 'ยังไม่จัดกลุ่ม / รอตรวจ']
  };
  const titles = {
    companies: ['Companies', 'บริษัท'], contacts: ['Contacts', 'ผู้ติดต่อ'], deals: ['Deals', 'ดีล'],
    quotes: ['Quotations', 'ใบเสนอราคา'], products: ['Products', 'สินค้า'], line_items: ['Line items', 'รายการสินค้า'],
    tasks: ['Tasks', 'งานติดตาม'], bookings: ['Bookings', 'การจอง'], notes: ['Notes', 'บันทึก'],
    emails: ['Emails', 'อีเมล'], calls: ['Calls', 'โทรศัพท์'], meetings: ['Meetings', 'การประชุม'],
    conversations: ['Conversations', 'การสนทนา'], documents: ['Documents', 'เอกสาร']
  };
  const tr = pair => T(...pair);
  const manager = () => session?.role === 'manager';
  const textValue = value => value === null || value === undefined || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  const count = value => value === null || value === undefined ? '—' : Number(value).toLocaleString(lang === 'th' ? 'th-TH' : 'en-GB');
  const when = value => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.valueOf()) ? String(value) : d.toLocaleString(lang === 'th' ? 'th-TH' : 'en-GB', {timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short'});
  };
  const titleFor = key => titles[key] ? tr(titles[key]) : String(key || '');
  const coverageLabel = value => value && typeof value === 'object' ? value.documents_reconciled === true ? T('Record preserved · check full migration coverage', 'เก็บรายการแล้ว · ตรวจความครบถ้วนที่ผลย้ายข้อมูล') : T('Record preserved · files or relationships may be incomplete', 'เก็บรายการแล้ว · ไฟล์หรือความสัมพันธ์อาจยังไม่ครบ') : textValue(value);
  const confidenceLabel = value => ({role_match: T('Recorded role matches', 'หน้าที่ที่บันทึกตรงเป้าหมาย'), role_not_matched: T('Role does not establish fit', 'หน้าที่ยังไม่ยืนยันความเหมาะสม'), insufficient_evidence: T('More evidence needed', 'ต้องมีหลักฐานเพิ่มเติม')})[value] || textValue(value);
  const category = key => categoryNames[key] ? tr(categoryNames[key]) : String(key);
  const current = node => !!session && session.username === identity && node.isConnected && (!node.closest('[data-p2-account]') || node.closest('[data-p2-account]').dataset.p2Account === identity);
  const owned = node => { node.dataset.p2Account = identity; return node; };
  const scope = more => ({...AQV4Workspace.filters(), ...more});
  async function call(action, args = {}) { return api('action', {op: 'v4', action, ...args}); }
  async function change(action, args = {}) {
    const result = await call(action, {...args, request_id: args.request_id || requestId()});
    if (result.state) applyState(result.state);
    return result;
  }
  function configure(boot) {
    const user = session?.username || '';
    if (identity !== user) reset();
    identity = user;
    config = boot?.phase2 || null;
  }
  function reset() { config = null; identity = ''; revision++; activeDataTab = 'records'; pendingLineThread = null; inboxPreference = {view: 'all', channel: ''}; }
  function enabled(key) { return !!config && config.enabled !== false && config.capabilities?.[key] === true; }
  function scopeCapabilities(page) {
    const key = page === 'data-management' ? 'data_search' : page === 'conversations' ? (salesConversationTab === 'calls' ? 'activities' : 'inbox') : page;
    return config?.filter_capabilities?.[key] || [];
  }
  function directoryScope(body, filters) {
    if (!scopeCapabilities('directory').length) return body;
    return {...body, scope_filters: Object.fromEntries(Object.entries(filters).filter(([key, value]) => scopeCapabilities('directory').includes(key) && value !== '' && value !== null && value !== undefined && !(Array.isArray(value) && !value.length)))};
  }
  function scopeExtras(filters, onChange, page, boot) {
    const allowed = scopeCapabilities(page), box = h('div', 'p2-scope-extra');
    if (allowed.includes('team')) box.append(field('Team', 'ทีม', select([['', T('All permitted teams', 'ทีมที่มีสิทธิ์ทั้งหมด')], ...(config?.teams || []).map(item => [item.id, item.name])], filters.team || '', value => { filters.team = value; onChange(); })));
    if (allowed.includes('market')) {
      const markets = config?.markets || [];
      if (markets.length) box.append(field('Market', 'ตลาด', select([['', T('All recorded markets', 'ตลาดที่บันทึกทั้งหมด')], ...markets.map(item => typeof item === 'string' ? [item, item] : [item.id || item.value, item.name || item.label || item.value])], filters.market || '', value => { filters.market = value; onChange(); })));
      else {
        const market = crmInput('scope_market', filters.market || '', 'text'); market.maxLength = 100; market.placeholder = T('Exact recorded market', 'ตลาดตามที่บันทึก');
        market.addEventListener('change', () => { filters.market = market.value.trim(); onChange(); }); box.append(field('Market', 'ตลาด', market));
      }
    }
    if (allowed.includes('pipeline_id') && (['overview', 'directory', 'data-management', 'quotes', 'bookings'].includes(page) || (page === 'conversations' && salesConversationTab === 'calls'))) {
      const pipelines = boot?.pipelines || [], pipeline = pipelines.find(item => String(item.id) === String(filters.pipeline_id));
      box.append(field('Pipeline', 'Pipeline', select([['', T('All pipelines', 'ทุก Pipeline')], ...pipelines.map(item => [String(item.id), item.label])], filters.pipeline_id || '', value => { filters.pipeline_id = value; filters.stage_id = ''; onChange(); })));
      if (pipeline && allowed.includes('stage_id')) box.append(field('Stage', 'ขั้นตอน', select([['', T('All stages', 'ทุกขั้นตอน')], ...(pipeline.stages || []).map(item => [String(item.id), item.label])], filters.stage_id || '', value => { filters.stage_id = value; onChange(); })));
    }
    const inactive = ['team', 'market', 'pipeline_id', 'stage_id'].filter(key => filters[key] && !allowed.includes(key));
    if (inactive.length && page !== 'products') box.append(h('p', 'muted small', T('This page does not support the selected filters: ', 'หน้านี้ยังไม่รองรับตัวกรองที่เลือก: ') + inactive.join(', ') + T('. Clear them or use a supported data workspace.', ' ให้ล้างตัวกรองหรือใช้หน้าข้อมูลที่รองรับ')));
    return box;
  }
  function note(en, th, danger = false) { return notice(en, th, danger); }
  function loading() { return h('p', 'loading', T('Loading permitted records…', 'กำลังโหลดรายการตามสิทธิ์…')); }
  function empty(en = 'No matching records in this view.', th = 'ไม่พบรายการตามมุมมองนี้') { return h('p', 'p2-empty muted', T(en, th)); }
  function error(target, err, retry) {
    target.replaceChildren(note('Could not load this data. Please retry or adjust the filters.', 'โหลดข้อมูลไม่ได้ กรุณาลองใหม่หรือปรับตัวกรอง', true), h('p', 'muted small', String(err?.message || err)), btn(T('Try again', 'ลองอีกครั้ง'), retry));
  }
  function table(headers, rows) {
    return h('div', 'table-wrap p2-table-wrap', h('table', 'p2-table', h('thead', '', h('tr', '', ...headers.map(x => h('th', '', Array.isArray(x) ? tr(x) : x)))), h('tbody', '', ...rows.map(cells => h('tr', '', ...cells.map(x => h('td', '', x ?? '—')))))));
  }
  function paging(data, onPage) {
    const page = Number(data.page || 1), size = Number(data.page_size || 25), total = data.total === null || data.total === undefined ? null : Number(data.total);
    const area = h('div', 'p2-pagination');
    const previous = btn(T('Previous', 'ก่อนหน้า'), () => onPage(page - 1));
    previous.disabled = page <= 1;
    const next = btn(T('Next', 'ถัดไป'), () => onPage(page + 1));
    next.disabled = data.has_more === false || (data.has_more !== true && total !== null && page * size >= total) || (data.has_more === undefined && total === null && (data.items || []).length < size);
    area.append(previous, h('span', 'muted small', T('Page ', 'หน้า ') + page + (total !== null ? (data.result_kind === 'duplicate_pairs' ? T(' · matching comparisons ', ' · คู่เปรียบเทียบที่ตรงเงื่อนไข ') : T(' · matching records ', ' · รายการที่ตรงเงื่อนไข ')) + count(total) : T(' · total not available', ' · ยังไม่ทราบยอดรวม'))), next);
    return area;
  }
  function dialog(title, content, extraClass = '') {
    const prior = document.activeElement, d = owned(h('dialog', 'crm-modal p2-dialog ' + extraClass));
    const heading = h('h2', '', title); heading.id = 'p2-title-' + (++revision);
    d.setAttribute('aria-labelledby', heading.id);
    const close = btn(T('Close', 'ปิด'), () => d.close());
    d.append(h('div', 'between modal-title', heading, close), content);
    d.addEventListener('close', () => { d.remove(); if (prior?.isConnected) prior.focus(); }, {once: true});
    document.body.append(d); d.showModal(); close.focus();
    return d;
  }
  function formDialog(title, controls, build, after, submitLabel) {
    const status = h('p', 'form-error'); status.setAttribute('role', 'alert');
    const submit = h('button', 'btn primary', submitLabel || T('Save', 'บันทึก')); submit.type = 'submit';
    const form = h('form', 'crm-form', controls, status, h('div', 'modal-actions', submit));
    const d = dialog(title, form); AQTeamWorkspace.requiredFields(form);
    let busy = false, prior = '', attempt = '';
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (busy || !current(form) || !form.reportValidity() || !AQV4Workspace.realActionAllowed()) return;
      try {
        const payload = await build(new FormData(form));
        const signature = JSON.stringify(payload); if (signature !== prior) { prior = signature; attempt = requestId(); }
        busy = true; submit.disabled = true; status.textContent = '';
        const result = await change(payload.action, {...payload, request_id: attempt});
        if (!d.isConnected || !current(form)) return;
        d.close(); await after?.(result);
      } catch (err) { if (d.isConnected) status.textContent = err.message; }
      finally { busy = false; submit.disabled = false; }
    });
    d.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
    return {dialog: d, form, status};
  }
  function safeLabel(value) { return String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').slice(0, 500); }
  function badges(row) {
    const chips = h('div', 'chips');
    if (row.historical || row.origin === 'hubspot' || row.source_system === 'hubspot') chips.append(pill(T('Historical · read-only', 'ประวัติ · อ่านอย่างเดียว')));
    for (const k of row.categories || []) chips.append(pill(category(typeof k === 'string' ? k : k.id)));
    if (row.archived) chips.append(pill(T('Archived at source', 'เก็บถาวรที่ต้นฉบับ'), 'held'));
    return chips;
  }
  function recordButton(row) {
    return btn(T('Open', 'เปิด'), () => {
      if (row.object_type && row.source_id && row.historical) return openHistory(row);
      if (row.company_key) return AQV4Workspace.openCustomer(row.company_key, row.entity === 'contacts' ? row.id : '');
      if (row.entity === 'contacts' && row.id) return openContact(row.id);
      if (row.entity === 'deals' && row.id) return AQV4Workspace.openDeal(row.id);
      return showRecord(row);
    });
  }
  function showRecord(row) {
    dialog(safeLabel(row.name || row.title || row.source_id || row.id), h('div', 'p2-record', badges(row), h('div', 'detail-grid', ...Object.entries(row).filter(([k, v]) => !['raw', 'html', 'body_html', 'payload'].includes(k) && typeof v !== 'object').map(([k, v]) => cell(k, k, textValue(v))))));
  }

  function cleanFilters(extra = {}, module = '') {
    const supported = module ? scopeCapabilities(module) : [];
    return Object.fromEntries(Object.entries(scope(extra)).filter(([key, value]) => (!supported.length || supported.includes(key)) && value !== '' && value !== null && value !== undefined && !(Array.isArray(value) && value.length === 0)));
  }
  function searchInput(value, onChange, placeholder) {
    const element = input(value, onChange, placeholder);
    element.addEventListener('input', () => AQV4Workspace.setSearch?.(element.value));
    return element;
  }
  function completeness(value) {
    if (value === null || value === undefined || value === '') return T('Not measured', 'ยังไม่ตรวจ');
    if (typeof value === 'number') return count(value) + '%';
    if (Array.isArray(value.missing)) return value.missing.length ? T('Missing: ', 'ขาด: ') + value.missing.join(', ') : T('Required details recorded', 'ข้อมูลที่ตรวจครบ');
    if (value.percent !== undefined) return count(value.percent) + '%';
    const checks = Object.entries(value).filter(([, result]) => typeof result === 'boolean');
    if (checks.length) return checks.filter(([, result]) => result).length + '/' + checks.length + ' ' + T('recorded fields', 'ข้อมูลที่บันทึก');
    return textValue(value);
  }
  function filtersNote(data) {
    return h('p', 'p2-caption', data.date_semantics ? T('Date filter: ', 'วันที่ที่ใช้กรอง: ') + textValue(data.date_semantics) : T('Filters and pages include only records you are allowed to view.', 'ตัวกรองและการแบ่งหน้าใช้เฉพาะรายการที่คุณมีสิทธิ์ดู'));
  }
  async function renderData(out) {
    owned(out);
    out.replaceChildren(head('Customer data management', 'จัดการข้อมูลลูกค้า', 'Find customers, review data and keep historical records connected.', 'ค้นหาลูกค้า ตรวจข้อมูล และเชื่อมประวัติไว้ด้วยกัน'));
    const tabs = [['records', 'Records', 'รายชื่อ']];
    if (enabled('segments')) tabs.push(['segments', 'Segments', 'กลุ่มลูกค้า']);
    if (manager() && enabled('duplicates')) tabs.push(['duplicates', 'Duplicate review', 'ตรวจรายการอาจซ้ำ']);
    if (manager()) tabs.push(['review', 'Review data', 'ตรวจข้อมูล'], ['import', 'Import', 'นำเข้า'], ['export', 'Export', 'ส่งออก'], ['migration', 'Migration audit', 'ตรวจการย้ายข้อมูล']);
    if (!tabs.some(t => t[0] === activeDataTab)) activeDataTab = 'records';
    const tabbar = h('div', 'p2-tabs'); tabbar.setAttribute('role', 'tablist'); tabbar.setAttribute('aria-label', T('Data workspaces', 'หน้าจัดการข้อมูล'));
    const panel = h('section', 'p2-panel'); panel.id = 'p2-data-panel'; panel.setAttribute('role', 'tabpanel');
    const renderers = {records: renderRecords, segments: renderSegments, duplicates: renderDuplicates, review: renderConflicts, import: renderImport, export: renderExport, migration: renderAudit};
    let generation = 0;
    async function selectTab(key) {
      activeDataTab = key; const g = ++generation;
      for (const item of tabbar.children) { const active = item.dataset.tab === key; item.setAttribute('aria-selected', String(active)); item.tabIndex = active ? 0 : -1; }
      panel.setAttribute('aria-labelledby', 'p2-tab-' + key); panel.replaceChildren();
      try { await renderers[key](panel); } catch (err) { if (g === generation && current(panel)) error(panel, err, () => selectTab(key)); }
    }
    for (const [key, en, th] of tabs) {
      const b = btn(T(en, th), () => selectTab(key)); b.id = 'p2-tab-' + key; b.dataset.tab = key; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', panel.id);
      b.addEventListener('keydown', event => {
        const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']; if (!keys.includes(event.key)) return;
        event.preventDefault(); const items = [...tabbar.children]; let index = items.indexOf(b);
        index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
        items[index].focus(); selectTab(items[index].dataset.tab);
      });
      tabbar.append(b);
    }
    out.append(tabbar, panel);
    await selectTab(activeDataTab);
  }
  async function renderRecords(panel) {
    let entity = 'companies', q = scope().q || '', page = 1, request = 0, market = '', status = '', lastRows = [];
    const selected = new Map(), result = h('div', ''), selectedNotice = h('p', 'muted small'), toolbar = h('div', 'p2-filter-grid');
    const kind = select([['companies', tr(titles.companies)], ['contacts', tr(titles.contacts)]], entity, v => { entity = v; selected.clear(); page = 1; load(); });
    const query = searchInput(q, v => { q = v; page = 1; load(); }, T('Name, email or phone', 'ชื่อ อีเมล หรือเบอร์โทร'));
    const marketField = crmInput('p2_market', '', 'text'); marketField.maxLength = 100; marketField.placeholder = T('Exact recorded market', 'ตลาดตามที่บันทึก');
    const statusField = crmInput('p2_status', '', 'text'); statusField.maxLength = 100; statusField.placeholder = T('Exact recorded status', 'สถานะตามที่บันทึก');
    const apply = btn(T('Apply extra filters', 'ใช้ตัวกรองเพิ่มเติม'), () => { market = marketField.value.trim(); status = statusField.value.trim(); page = 1; load(); });
    toolbar.append(field('Record type', 'ชนิดข้อมูล', kind), field('Search', 'ค้นหา', query, 'p2-search'));
    if (!scopeCapabilities('data-management').includes('market')) toolbar.append(field('Market', 'ตลาด', marketField));
    toolbar.append(field('Sales status', 'สถานะการขาย', statusField), apply);
    const createSegment = btn(T('Create static segment from selection', 'สร้างกลุ่มจากรายการที่เลือก'), () => segmentEditor({kind: 'static', entity, member_ids: [...selected.keys()]}, () => { activeDataTab = 'segments'; render(); }));
    createSegment.disabled = true;
    const resetSelection = btn(T('Clear selection', 'ล้างที่เลือก'), () => { selected.clear(); load(); });
    panel.append(toolbar, h('p', 'muted small', T('Customer categories and saved views use the filter bar above. Search results include only permitted records.', 'ใช้กลุ่มลูกค้าและมุมมองที่บันทึกจากแถบด้านบน ผลค้นหาแสดงเฉพาะรายการที่มีสิทธิ์')), h('div', 'p2-transfer-actions', selectedNotice, createSegment, resetSelection), result);
    function selectionChanged() { selectedNotice.textContent = T('Selected records: ', 'รายการที่เลือก: ') + selected.size + '/100'; createSegment.disabled = !selected.size; }
    async function load() {
      const sequence = ++request; result.replaceChildren(loading()); selectionChanged();
      try {
        const data = await call('data_search', {entity, filters: cleanFilters({q, ...(market ? {market} : {}), ...(status ? {status} : {})}), page, page_size: 25});
        if (!current(result) || sequence !== request) return; lastRows = data.items || [];
        const rows = lastRows.map(row => {
          const check = h('input', ''); check.type = 'checkbox'; check.checked = selected.has(row.id); check.setAttribute('aria-label', T('Select ', 'เลือก ') + (row.name || row.id));
          check.addEventListener('change', () => { if (check.checked) { if (selected.size >= 100) { check.checked = false; return; } selected.set(row.id, row); } else selected.delete(row.id); selectionChanged(); });
          const actions = h('div', 'chips', recordButton({...row, entity}));
          if (entity === 'contacts' && enabled('recommendations')) actions.append(btn(T('Review company match', 'ตรวจบริษัทที่ตรงกัน'), () => matchingSuggestions(row.id)));
          if (row.can_edit === true || manager() && row.read_only !== true) actions.append(btn(T('Edit local details', 'แก้ข้อมูลใน CRM'), () => editRecord({...row, entity}, load)));
          return [check, h('div', '', h('strong', '', row.name || '—'), entity === 'contacts' && row.company_name ? h('div', 'muted small', row.company_name) : null, badges(row)), h('div', '', row.email || '—', h('div', 'muted small', row.phone || ''), h('div', 'muted small', row.job_title || '')), h('div', '', row.market || '—', h('div', 'muted small', row.owner_name || (row.owner ? ownerName(row.owner) : ''))), h('span', 'muted small', completeness(row.completeness)), actions];
        });
        result.replaceChildren(filtersNote(data), rows.length ? table([['Select', 'เลือก'], ['Customer', 'ลูกค้า'], ['Contact details', 'ช่องทางติดต่อ'], ['Market / owner', 'ตลาด / ผู้ดูแล'], ['Completeness', 'ความครบถ้วน'], ['Actions', 'จัดการ']], rows) : empty(), paging(data, p => { page = p; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    await load();
  }
  function editRecord(row, after) {
    if (!AQV4Workspace.realActionAllowed()) return;
    const allowed = ['name', 'email', 'phone', 'market', ...(row.entity === 'contacts' ? ['job_title'] : [])];
    const labels = {name: ['Name', 'ชื่อ'], email: ['Email', 'อีเมล'], phone: ['Phone', 'เบอร์โทร'], market: ['Market', 'ตลาด'], job_title: ['Job title', 'ตำแหน่ง']};
    const controls = allowed.map(key => field(...labels[key], crmInput(key, row[key] || '', key === 'email' ? 'email' : 'text', key === 'name')));
    controls.push(field('Reason for correction', 'เหตุผลที่แก้ไข', crmInput('reason', '', 'textarea', true)));
    formDialog(T('Update local customer details', 'ปรับข้อมูลลูกค้าใน CRM'), [note('This saves an Aquaverse correction with an audit record. Original source values and verified research are retained.', 'บันทึกการแก้ไขใน Aquaverse พร้อมประวัติ โดยเก็บค่าต้นฉบับและผลค้นคว้าที่ตรวจแล้วไว้'), ...controls], fd => {
      const patch = Object.fromEntries(allowed.map(key => [key, String(fd.get(key) || '').trim()]).filter(([key, value]) => value !== String(row[key] || '').trim()));
      if (!Object.keys(patch).length) throw Error(T('Change a field before saving a correction.', 'แก้ข้อมูลอย่างน้อยหนึ่งช่องก่อนบันทึกการแก้ไข'));
      return {action: 'data_edit', entity: row.entity, id: row.id, version: row.version, patch, reason: String(fd.get('reason') || '').trim()};
    }, after);
  }
  async function renderSegments(panel) {
    if (!enabled('segments')) { panel.append(note('Segments are not available from this server yet.', 'เซิร์ฟเวอร์ยังไม่เปิดกลุ่มลูกค้า')); return; }
    let page = 1, request = 0; const result = h('div', '');
    panel.append(h('div', 'between', h('p', 'muted', T('Static groups preserve selected membership. Supported dynamic rules are evaluated against the current permitted records.', 'กลุ่มคงที่เก็บรายชื่อที่เลือก กฎกลุ่มอัตโนมัติที่รองรับจะประเมินจากข้อมูลปัจจุบันตามสิทธิ์')), btn(T('+ Create segment', '+ สร้างกลุ่ม'), () => segmentEditor({}, load), 'btn primary')), result);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const data = await call('segments', {page, page_size: 25}); if (!current(result) || sequence !== request) return;
        result.replaceChildren(...(data.items?.length ? data.items.map(row => h('article', 'panel p2-record-card', h('div', 'between', h('div', '', h('h3', '', row.name), h('div', 'chips', pill(row.kind === 'dynamic' ? T('Dynamic', 'อัตโนมัติ') : T('Static snapshot', 'รายชื่อคงที่')), pill(row.scope === 'shared' ? T('Shared', 'ใช้ร่วมกัน') : T('Private', 'ส่วนตัว')), row.read_only ? pill(T('Source definition · read-only', 'เงื่อนไขต้นฉบับ · อ่านอย่างเดียว')) : null, row.supported === false ? pill(T('Unsupported rules · snapshot only', 'เงื่อนไขยังไม่รองรับ · ใช้รายชื่อ ณ เวลาที่เก็บ'), 'held') : null)), h('div', 'chips', btn(T('View members', 'ดูสมาชิก'), () => segmentMembers(row)), !row.read_only && (manager() || row.owner === session.username) ? btn(T('Edit rules', 'แก้เงื่อนไข'), () => segmentEditor(row, load)) : null)), h('p', 'muted small', titleFor(row.entity) + (row.source_id ? T(' · Source ID ', ' · รหัสต้นฉบับ ') + row.source_id : '')), row.unsupported?.length ? h('p', 'p2-status', T('Unreproduced conditions: ', 'เงื่อนไขที่ยังทำซ้ำไม่ได้: ') + row.unsupported.map(textValue).join('; ')) : null)) : [empty('No segments have been saved.', 'ยังไม่มีกลุ่มลูกค้าที่บันทึก')]), paging(data, p => { page = p; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    await load();
  }
  function segmentEditor(existing = {}, after) {
    if (!AQV4Workspace.realActionAllowed()) return;
    const name = crmInput('name', existing.name || '', 'text', true); name.maxLength = 100;
    const type = crmSelect('kind', [['dynamic', T('Dynamic rules', 'กฎอัตโนมัติ')], ['static', T('Static selected records', 'รายชื่อที่เลือก')]], existing.kind || 'dynamic');
    const entity = crmSelect('entity', [['companies', titleFor('companies')], ['contacts', titleFor('contacts')]], existing.entity || 'companies');
    const visibility = crmSelect('scope', [['private', T('Private to me', 'ส่วนตัวของฉัน')], ...(manager() ? [['shared', T('Shared with authorized users', 'ใช้ร่วมกับผู้ที่มีสิทธิ์')]] : [])], existing.scope || 'private');
    const rules = h('div', ''), members = crmInput('member_ids', (existing.member_ids || []).join('\n'), 'textarea'); members.rows = 5;
    const staticField = field('Selected record IDs · one per line (maximum 100)', 'รหัสรายการที่เลือก · หนึ่งรหัสต่อบรรทัด (สูงสุด 100)', members);
    const ruleFields = config?.segment_fields || ['name', 'email', 'phone', 'job_title', 'market', 'country', 'industry', 'categories'];
    const ruleOps = config?.segment_operators || ['eq', 'neq', 'contains', 'in', 'not_in', 'is_known', 'is_unknown'];
    const opLabels = {eq: ['Equals', 'เท่ากับ'], neq: ['Does not equal', 'ไม่เท่ากับ'], contains: ['Contains', 'มีคำว่า'], in: ['Is one of', 'อยู่ในรายการ'], not_in: ['Is not one of', 'ไม่อยู่ในรายการ'], is_known: ['Is recorded', 'มีข้อมูล'], is_unknown: ['Is not recorded', 'ไม่มีข้อมูล']};
    function addRule(item = {}) {
      if (rules.children.length >= 10) return;
      const f = crmSelect('rule_field', ruleFields.map(k => [k, k]), item.field || ruleFields[0]);
      const op = crmSelect('rule_op', ruleOps.map(k => [k, opLabels[k] ? tr(opLabels[k]) : k]), item.op || ruleOps[0]);
      const val = crmInput('rule_value', Array.isArray(item.value) ? item.value.join(', ') : item.value ?? ''); val.maxLength = 500; val.placeholder = T('Value; comma-separated for “one of”', 'ค่า; คั่นด้วยจุลภาคเมื่อเลือกหลายค่า');
      const r = h('div', 'p2-rule', field('Field', 'ข้อมูล', f), field('Condition', 'เงื่อนไข', op), field('Value', 'ค่า', val));
      const remove = btn(T('Remove', 'เอาออก'), () => r.remove()); r.append(remove);
      function update() { val.disabled = ['is_known', 'is_unknown'].includes(op.value); val.required = !val.disabled; }
      op.addEventListener('change', update); update(); rules.append(r);
    }
    for (const item of existing.definition?.all || [{}]) addRule(item);
    const add = btn(T('+ Add condition', '+ เพิ่มเงื่อนไข'), () => addRule());
    const dynamicBox = h('div', '', h('p', 'muted small', T('All conditions must match. Unsupported imported rules remain unchanged and cannot be reinterpreted here.', 'ต้องตรงทุกเงื่อนไข กฎต้นฉบับที่ไม่รองรับจะคงเดิม ไม่แปลงเป็นกฎอื่น')), rules, add);
    function updateType() { dynamicBox.hidden = type.value !== 'dynamic'; staticField.hidden = type.value !== 'static'; members.required = type.value === 'static'; for (const el of rules.querySelectorAll('input')) el.required = type.value === 'dynamic' && !el.disabled; }
    type.addEventListener('change', updateType); updateType();
    formDialog(T(existing.id ? 'Edit segment' : 'Create segment', existing.id ? 'แก้กลุ่มลูกค้า' : 'สร้างกลุ่มลูกค้า'), [field('Segment name', 'ชื่อกลุ่ม', name), h('div', 'p2-filter-grid', field('Type', 'ชนิด', type), field('Record type', 'ชนิดข้อมูล', entity), field('Visibility', 'การมองเห็น', visibility)), dynamicBox, staticField], fd => {
      const memberIds = [...new Set(String(fd.get('member_ids') || '').split(/[\s,]+/).filter(Boolean))];
      if (type.value === 'static' && (!memberIds.length || memberIds.length > 100)) throw Error(T('Select between 1 and 100 records.', 'เลือกระหว่าง 1 ถึง 100 รายการ'));
      const conditions = [...rules.children].map(r => { const operator = r.querySelector('[name=rule_op]').value, raw = r.querySelector('[name=rule_value]').value.trim(); return {field: r.querySelector('[name=rule_field]').value, op: operator, value: ['is_known', 'is_unknown'].includes(operator) ? null : ['in', 'not_in'].includes(operator) ? raw.split(',').map(x => x.trim()).filter(Boolean) : raw}; });
      if (type.value === 'dynamic' && !conditions.length) throw Error(T('Add at least one condition.', 'เพิ่มอย่างน้อยหนึ่งเงื่อนไข'));
      return {action: 'segment_save', id: existing.id, version: existing.version, name: String(fd.get('name') || '').trim(), kind: type.value, entity: entity.value, scope: visibility.value, definition: {all: type.value === 'dynamic' ? conditions : []}, member_ids: type.value === 'static' ? memberIds : []};
    }, after);
  }
  async function segmentMembers(segment) {
    const body = h('div', ''), d = dialog(segment.name, body); let page = 1, request = 0;
    async function load() {
      const sequence = ++request; body.replaceChildren(loading());
      try {
        const data = await call('segment_members', {id: segment.id, page, page_size: 25}); if (!current(body) || !d.open || sequence !== request) return;
        const mode = {live_dynamic: ['Current dynamic membership', 'สมาชิกตามกฎปัจจุบัน'], static_snapshot: ['Saved static membership', 'สมาชิกที่บันทึกไว้'], unsupported_snapshot: ['Historical snapshot · dynamic equivalence not verified', 'รายชื่อจากประวัติ · ยังไม่ยืนยันความเทียบเท่าของกฎ']};
        body.replaceChildren(note(...(mode[data.mode] || ['Membership mode not reported by the server.', 'เซิร์ฟเวอร์ยังไม่ระบุวิธีคำนวณสมาชิก'])), ...(data.unsupported || []).map(x => h('p', 'p2-status', textValue(x))), data.items?.length ? table([['Customer', 'ลูกค้า'], ['Contact', 'ช่องทางติดต่อ'], ['Actions', 'จัดการ']], data.items.map(row => [h('div', '', h('strong', '', row.name || '—'), badges(row)), [row.email, row.phone].filter(Boolean).join(' · ') || '—', recordButton({...row, entity: segment.entity})])) : empty(), paging(data, p => { page = p; load(); }));
      } catch (err) { if (current(body) && sequence === request) error(body, err, load); }
    }
    await load();
  }

  const duplicateStatus = value => ({unreviewed: T('Not reviewed', 'ยังไม่ตรวจ'), different_records: T('Keep separate', 'คงไว้แยกกัน'), needs_correction: T('Correction needed', 'ต้องแก้ข้อมูล'), defer: T('More evidence needed', 'ต้องหาหลักฐานเพิ่ม'), changed_since_review: T('Evidence changed since review', 'หลักฐานเปลี่ยนหลังตรวจ')})[value] || textValue(value);
  function duplicateEvidence(evidence) {
    return h('div', 'p2-duplicate-evidence', ...(evidence || []).map(item => h('div', 'activity-item', h('strong', '', item.kind === 'phone' || item.kind === 'exact_phone' ? T('Same recorded phone', 'เบอร์โทรที่บันทึกตรงกัน') : item.kind === 'email' || item.kind === 'exact_email' ? T('Same recorded email', 'อีเมลที่บันทึกตรงกัน') : textValue(item.kind)), h('div', 'message-text', textValue(item.value)))));
  }
  async function renderDuplicates(panel) {
    let entity = 'contacts', kind = 'all', reviewStatus = 'unreviewed', q = scope().q || '', page = 1, request = 0;
    const result = h('div', ''), controls = h('div', 'p2-filter-grid');
    controls.append(field('Record type', 'ชนิดข้อมูล', select([['contacts', titleFor('contacts')], ['companies', titleFor('companies')]], entity, value => { entity = value; page = 1; load(); })), field('Matching evidence', 'หลักฐานที่ตรงกัน', select([['all', T('Email or phone', 'อีเมลหรือเบอร์โทร')], ['email', T('Email', 'อีเมล')], ['phone', T('Phone', 'เบอร์โทร')]], kind, value => { kind = value; page = 1; load(); })), field('Review status', 'สถานะการตรวจ', select([['all', T('All', 'ทั้งหมด')], ...['unreviewed', 'different_records', 'needs_correction', 'defer', 'changed_since_review'].map(value => [value, duplicateStatus(value)])], reviewStatus, value => { reviewStatus = value; page = 1; load(); })), field('Search either record', 'ค้นหาในรายการใดรายการหนึ่ง', searchInput(q, value => { q = value; page = 1; load(); }, T('Name, email or phone', 'ชื่อ อีเมล หรือเบอร์โทร')), 'p2-search'));
    panel.append(note('A shared email or phone is a clue to review, not proof that two records are the same person or company. Review decisions keep records separate and do not merge, delete or edit source data.', 'อีเมลหรือเบอร์โทรที่ใช้ร่วมกันเป็นเบาะแสให้ตรวจ ไม่ได้ยืนยันว่าเป็นคนหรือบริษัทเดียวกัน การบันทึกผลตรวจคงรายการไว้แยกกัน ไม่รวม ลบ หรือแก้ข้อมูลต้นทาง'), controls, h('p', 'p2-caption', T('Shared customer filters apply to both records in each comparison. Search text may match either record.', 'ตัวกรองลูกค้าร่วมต้องตรงกับทั้งสองรายการในแต่ละคู่ ส่วนคำค้นตรงกับรายการใดรายการหนึ่งได้')), result);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const data = await call('duplicates', {entity, filters: cleanFilters({q}, 'duplicates'), match_kind: kind, review_status: reviewStatus, page, page_size: 25});
        if (!current(result) || sequence !== request) return;
        const notices = [];
        if (data.comparison_strategy === 'representative_per_exact_value_group' || data.all_combinatorial_pairs === false) notices.push(h('p', 'p2-caption', T('Each group compares its records with one reference record. This queue does not list every possible pair.', 'แต่ละกลุ่มเปรียบเทียบสมาชิกกับรายการอ้างอิงหนึ่งราย คิวนี้ไม่ได้แสดงทุกคู่ที่เป็นไปได้')));
        if (Number(data.excluded_large_groups) > 0) notices.push(note('Some large shared-value groups are outside this queue. This is not a complete duplicate inventory.', 'บางกลุ่มที่มีข้อมูลร่วมกันจำนวนมากอยู่นอกคิวนี้ จึงไม่ใช่รายการอาจซ้ำทั้งหมด', true), h('p', 'muted small', T('Excluded groups: ', 'กลุ่มที่ไม่รวม: ') + count(data.excluded_large_groups)));
        if (data.coverage_warning) notices.push(h('p', 'p2-status', textValue(data.coverage_warning)));
        const items = data.items || [];
        result.replaceChildren(...notices, ...items.map(pair => h('article', 'panel p2-duplicate', h('div', 'between', h('h3', '', T('Review matching customer details', 'ตรวจข้อมูลลูกค้าที่ตรงกัน')), pill(duplicateStatus(pair.review_status), ['unreviewed', 'defer', 'changed_since_review', 'needs_correction'].includes(pair.review_status) ? 'held' : '')), h('div', 'p2-duplicate-comparison', ...[pair.left, pair.right].map(row => h('div', '', h('strong', '', row?.name || '—'), h('div', 'muted small', [row?.company_name, row?.email, row?.phone].filter(Boolean).join(' · ') || '—'), h('div', 'muted small', T('Record: ', 'รหัส: ') + (row?.id || '—'))))), duplicateEvidence(pair.evidence), btn(T('Compare & review', 'เปรียบเทียบและตรวจ'), () => openDuplicate(pair.id, load)))), ...(!items.length ? [empty('No permitted comparisons match this view.', 'ไม่มีคู่รายการตามสิทธิ์ที่ตรงกับมุมมองนี้')] : []), paging({...data, result_kind: 'duplicate_pairs'}, value => { page = value; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    await load();
  }
  async function openDuplicate(id, after) {
    const body = h('div', ''), d = dialog(T('Compare customer records', 'เปรียบเทียบข้อมูลลูกค้า'), body); let request = 0;
    async function load() {
      const sequence = ++request; body.replaceChildren(loading());
      try {
        const result = await call('duplicate_detail', {id}); if (!current(body) || !d.open || sequence !== request) return;
        const pair = result.pair || result;
        const fields = [['name', 'Name', 'ชื่อ'], ['email', 'Email', 'อีเมล'], ['phone', 'Phone', 'เบอร์โทร'], ['company_name', 'Company', 'บริษัท'], ['job_title', 'Job title', 'ตำแหน่ง'], ['market', 'Market', 'ตลาด'], ['source_id', 'Source ID', 'รหัสต้นฉบับ']];
        const comparison = h('div', 'p2-duplicate-comparison', ...[pair.left, pair.right].map((row, index) => h('section', 'panel', h('h3', '', T('Record ', 'รายการ ') + (index + 1)), h('strong', '', row?.name || '—'), h('div', 'muted small', row?.id || '—'), h('div', 'detail-grid', ...fields.filter(([key]) => key !== 'name').map(([key, en, th]) => cell(en, th, textValue(row?.[key])))), row?.categories?.length ? h('div', 'chips', ...row.categories.map(value => pill(category(value)))) : null, row?.id ? recordButton({...row, entity: pair.entity}) : null)));
        body.replaceChildren(note('Compare the evidence before recording a decision. A review flag changes this local review only; it does not merge customers or correct their details automatically.', 'เปรียบเทียบหลักฐานก่อนบันทึกผล สถานะตรวจเปลี่ยนเฉพาะการตรวจในระบบ ไม่รวมลูกค้าหรือแก้รายละเอียดให้อัตโนมัติ'), h('div', 'chips', pill(duplicateStatus(pair.review_status), pair.review_status === 'different_records' ? '' : 'held')), comparison, duplicateEvidence(pair.evidence));
        if (pair.review) body.append(section('Previous review', 'ผลตรวจครั้งก่อน', h('p', '', duplicateStatus(pair.review.resolution)), h('p', 'message-text', pair.review.reason || '—'), h('p', 'muted small', when(pair.review.updated_at || pair.review.reviewed_at || pair.review.created_at))));
        if (pair.can_review === true && manager()) body.append(btn(T('Record review decision', 'บันทึกผลตรวจ'), () => reviewDuplicate(pair, async () => { await load(); if (after) await after(); }), 'btn primary'));
      } catch (err) { if (current(body) && sequence === request) error(body, err, load); }
    }
    await load();
  }
  function reviewDuplicate(pair, after) {
    if (!manager() || !enabled('duplicates') || !AQV4Workspace.realActionAllowed()) return;
    const resolution = crmSelect('resolution', [['', T('Choose a review result', 'เลือกผลตรวจ')], ...['different_records', 'needs_correction', 'defer'].map(value => [value, duplicateStatus(value)])], ''); resolution.required = true;
    const reason = crmInput('reason', '', 'textarea', true); reason.maxLength = 500;
    formDialog(T('Record duplicate review', 'บันทึกการตรวจรายการอาจซ้ำ'), [field('Review result', 'ผลตรวจ', resolution), field('Evidence and reason', 'หลักฐานและเหตุผล', reason), h('p', 'muted small', T('Correction needed creates a review flag only. Authorized corrections must be made separately after verifying the evidence.', 'ผลว่าต้องแก้ข้อมูลเป็นเพียงสถานะตรวจ การแก้ข้อมูลตามสิทธิ์ต้องทำแยกหลังยืนยันหลักฐาน'))], fd => {
      const explanation = String(fd.get('reason') || '').trim(); if (!explanation) throw Error(T('Record the evidence and reason before saving.', 'ระบุหลักฐานและเหตุผลก่อนบันทึก'));
      return {action: 'duplicate_review', id: pair.id, version: pair.version, evidence_hash: pair.evidence_hash, resolution: String(fd.get('resolution') || ''), reason: explanation};
    }, after);
  }

  async function renderConflicts(panel) {
    let page = 1, status = 'open', request = 0; const result = h('div', '');
    panel.append(note('Review source differences and suspected duplicate relationships before applying a correction. No customers are merged automatically.', 'ตรวจค่าที่ต่างจากต้นฉบับและความสัมพันธ์ที่อาจซ้ำก่อนแก้ไข ระบบไม่รวมลูกค้าให้อัตโนมัติ'), field('Review status', 'สถานะการตรวจ', select([['open', T('Needs review', 'รอตรวจ')], ['resolved', T('Resolved', 'ตรวจแล้ว')], ['all', T('All', 'ทั้งหมด')]], status, v => { status = v; page = 1; load(); })), result);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const data = await call('conflicts', {status, page, page_size: 25}); if (!current(result) || sequence !== request) return;
        result.replaceChildren(...(data.items?.length ? data.items.map(row => h('article', 'panel p2-conflict', h('div', 'between', h('h3', '', safeLabel(row.kind || row.field || row.entity_type)), pill(row.status === 'open' ? T('Needs review', 'รอตรวจ') : T('Reviewed', 'ตรวจแล้ว'), row.status === 'open' ? 'held' : 'present')), h('p', 'muted small', [row.entity_type, row.entity_id, row.field].filter(Boolean).join(' · ')), h('div', 'two', h('div', '', h('h4', '', T('Current local value', 'ค่าปัจจุบันใน CRM')), h('pre', '', textValue(row.current_value))), h('div', '', h('h4', '', T('Incoming source value', 'ค่าที่อ่านจากต้นฉบับ')), h('pre', '', textValue(row.incoming_value)))), h('p', 'muted small', T('Evidence: ', 'หลักฐาน: ') + textValue(row.evidence)), row.status === 'open' ? btn(T('Review decision', 'บันทึกผลตรวจ'), () => resolveConflict(row, load)) : null)) : [empty('No data conflicts match this status.', 'ไม่พบข้อมูลขัดแย้งในสถานะนี้')]), paging(data, p => { page = p; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    await load();
  }
  function resolveConflict(row, after) {
    const decisions = [['', T('Choose a decision', 'เลือกผลตรวจ')], ['keep_local', T('Keep current local value', 'ใช้ค่าปัจจุบันใน CRM')]];
    if (row.kind === 'source_value_change' && ['name', 'email', 'phone', 'job_title', 'market'].includes(row.field)) decisions.push(['accept_source', T('Accept source into local CRM', 'ใช้ค่าต้นฉบับใน CRM')]);
    decisions.push(['dismiss', T('Dismiss this suggestion', 'ไม่รับข้อเสนอนี้')]);
    const decision = crmSelect('resolution', decisions, ''); decision.required = true;
    formDialog(T('Resolve reviewed data', 'บันทึกการตรวจข้อมูล'), [note('The decision changes Aquaverse only. This action does not merge or delete HubSpot records.', 'ผลตรวจเปลี่ยนเฉพาะ Aquaverse ขั้นตอนนี้ไม่รวมและไม่ลบข้อมูล HubSpot'), field('Decision', 'ผลตรวจ', decision), field('Evidence and reason', 'หลักฐานและเหตุผล', crmInput('reason', '', 'textarea', true))], fd => ({action: 'conflict_resolve', id: row.id, version: row.version, resolution: String(fd.get('resolution') || ''), reason: String(fd.get('reason') || '').trim()}), after);
  }
  function parseCSV(source) {
    const rows = [], input = source.replace(/^\uFEFF/, '');
    let row = [], value = '', quoted = false, afterQuote = false;
    for (let i = 0; i < input.length; i++) {
      const c = input[i];
      if (quoted) {
        if (c === '"' && input[i + 1] === '"') { value += '"'; i++; }
        else if (c === '"') { quoted = false; afterQuote = true; }
        else value += c;
      } else if (c === '"') {
        if (value || afterQuote) throw Error(T('Invalid CSV quoting.', 'รูปแบบเครื่องหมายคำพูดใน CSV ไม่ถูกต้อง'));
        quoted = true;
      } else if (c === ',' || c === '\n' || c === '\r') {
        row.push(value); value = ''; afterQuote = false;
        if (c !== ',') { rows.push(row); row = []; if (c === '\r' && input[i + 1] === '\n') i++; }
      } else {
        if (afterQuote) throw Error(T('Unexpected characters after a quoted CSV cell.', 'มีตัวอักษรเกินหลังปิดเซลล์ CSV'));
        value += c;
      }
    }
    if (quoted) throw Error(T('CSV has an unclosed quoted cell.', 'CSV มีเซลล์ที่ยังไม่ปิดเครื่องหมายคำพูด'));
    if (row.length || value || afterQuote) { row.push(value); rows.push(row); }
    if (!rows.length) throw Error(T('The file is empty.', 'ไฟล์ว่าง'));
    const headers = rows.shift().map(x => x.trim());
    if (headers.some(x => !x) || new Set(headers).size !== headers.length) throw Error(T('CSV headings must be unique and non-empty.', 'ชื่อคอลัมน์ CSV ต้องไม่ว่างและไม่ซ้ำ'));
    return rows.filter(r => r.some(x => x !== '')).map(r => {
      if (r.length !== headers.length) throw Error(T('Each CSV row must have the same number of columns.', 'ทุกแถว CSV ต้องมีจำนวนคอลัมน์เท่ากัน'));
      return Object.fromEntries(headers.map((key, i) => [key, r[i]]));
    });
  }
  function validateImportRows(rows) {
    const allowed = new Set(['external_id', 'name', 'email', 'phone', 'company_key', 'job_title', 'market']);
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 100) throw Error(T('Each import preview accepts 1–100 rows.', 'แต่ละครั้งตรวจได้ 1–100 แถว'));
    if (new TextEncoder().encode(JSON.stringify(rows)).length > 131072) throw Error(T('The parsed data exceeds 128 KiB. Split the file into smaller batches.', 'ข้อมูลหลังอ่านเกิน 128 KiB กรุณาแบ่งไฟล์เป็นชุดเล็ก'));
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error(T('Each row must be an object.', 'แต่ละแถวต้องเป็นข้อมูลแบบ object'));
      const unknown = Object.keys(row).filter(key => !allowed.has(key));
      if (unknown.length) throw Error(T('Unsupported columns: ', 'คอลัมน์ที่ไม่รองรับ: ') + unknown.join(', '));
      if (Object.values(row).some(value => value !== null && !['string', 'number'].includes(typeof value))) throw Error(T('Use text or numeric cells only.', 'ใช้ค่าข้อความหรือตัวเลขเท่านั้น'));
    }
    return rows;
  }
  function saveDownload(content, filename, type = 'text/csv;charset=utf-8') {
    const url = URL.createObjectURL(new Blob([content], {type}));
    const a = h('a', ''); a.href = url; a.download = filename; a.hidden = true; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function safeCSV(rows, columns) {
    const cell = value => {
      let v = value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
      if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(v)) v = "'" + v;
      return '"' + v.replaceAll('"', '""') + '"';
    };
    return '\uFEFF' + [columns.map(cell).join(','), ...rows.map(row => columns.map(key => cell(row[key])).join(','))].join('\r\n');
  }
  async function renderImport(panel) {
    const entity = crmSelect('import_entity', [['companies', titleFor('companies')], ['contacts', titleFor('contacts')]], 'companies');
    const file = h('input', 'p2-file-input'); file.type = 'file'; file.accept = '.csv,.json,text/csv,application/json';
    const status = h('p', 'p2-status'); status.setAttribute('role', 'status');
    const result = h('div', ''), preview = btn(T('Validate preview', 'ตรวจตัวอย่างก่อนนำเข้า'), validate, 'btn primary');
    const commit = btn(T('Confirm import of reviewed rows', 'ยืนยันนำเข้าแถวที่ตรวจแล้ว'), commitBatch, 'btn primary'); commit.disabled = true; commit.hidden = true;
    let prepared = null, rows = null, busy = false, generation = 0, commitId = '';
    const sample = btn(T('Download blank CSV template', 'ดาวน์โหลดแม่แบบ CSV'), () => saveDownload('external_id,name,email,phone,company_key,job_title,market\r\n', 'Aquaverse_CRM_Import_Template.csv'));
    panel.append(note('Only managers can import reviewed customer rows. Each batch supports up to 100 rows and 128 KiB. Source IDs are required; matching names are not merged automatically.', 'ผู้จัดการนำเข้ารายการที่ตรวจแล้วได้ ครั้งละไม่เกิน 100 แถวและ 128 KiB ต้องมีรหัสต้นฉบับ และจะไม่รวมรายการจากชื่อที่คล้ายกัน'), h('div', 'p2-filter-grid', field('Destination record type', 'ชนิดข้อมูลปลายทาง', entity), field('CSV or JSON file', 'ไฟล์ CSV หรือ JSON', file)), h('p', 'muted small', T('Columns: external_id, name, email, phone, company_key, job_title, market. Existing exact IDs are checked before import. No message or booking is created by this import.', 'คอลัมน์: external_id, name, email, phone, company_key, job_title, market ระบบตรวจรหัสที่ตรงกันก่อนนำเข้า การนำเข้านี้ไม่สร้างข้อความหรือการจอง')), h('div', 'p2-transfer-actions', preview, sample, commit), status, result);
    function invalidate() { prepared = null; rows = null; generation++; commit.disabled = true; commit.hidden = true; result.replaceChildren(); status.textContent = ''; }
    entity.addEventListener('change', invalidate); file.addEventListener('change', invalidate);
    async function validate() {
      if (busy || !AQV4Workspace.realActionAllowed()) return;
      const source = file.files?.[0];
      if (!source) { status.textContent = T('Choose a CSV or JSON file first.', 'เลือกไฟล์ CSV หรือ JSON ก่อน'); return; }
      if (source.size > 131072) { status.textContent = T('File exceeds 128 KiB. Please split it.', 'ไฟล์เกิน 128 KiB กรุณาแบ่งไฟล์'); return; }
      const sequence = ++generation;
      try {
        busy = true; preview.disabled = true; commit.disabled = true; prepared = null;
        status.textContent = T('Reading and validating the selected batch…', 'กำลังอ่านและตรวจชุดข้อมูลที่เลือก…');
        const contents = await source.text();
        rows = validateImportRows(source.name.toLowerCase().endsWith('.json') ? JSON.parse(contents) : parseCSV(contents));
        if (!current(panel) || sequence !== generation) return;
        const data = await change('import_preview', {entity: entity.value, rows});
        if (!current(panel) || sequence !== generation) return;
        prepared = data; commitId = requestId();
        status.textContent = T('Valid: ', 'ผ่าน: ') + count(data.valid_count) + T(' · Needs correction: ', ' · ต้องแก้: ') + count(data.invalid_count) + T(' · Preview expires: ', ' · ผลตรวจหมดอายุ: ') + when(data.expires_at);
        const previewItems = data.items || [];
        result.replaceChildren(table([['Row', 'แถว'], ['Source ID', 'รหัสต้นฉบับ'], ['Customer', 'ลูกค้า'], ['Validation', 'ผลตรวจ']], previewItems.map(item => { const sourceRow = rows[Math.max(0, Number(item.row || 1) - 1)] || {}; return [item.row, item.external_id || sourceRow.external_id || '—', sourceRow.name || '—', item.valid ? T('Valid', 'ผ่าน') : (item.errors || []).map(textValue).join('; ')]; })));
        commit.hidden = false; commit.disabled = !(data.batch_id && Number(data.valid_count) > 0 && Number(data.invalid_count) === 0);
      } catch (err) { if (current(panel) && sequence === generation) { status.textContent = err.message; result.replaceChildren(); } }
      finally { busy = false; preview.disabled = false; }
    }
    async function commitBatch() {
      if (busy || !prepared || commit.disabled || !AQV4Workspace.realActionAllowed()) return;
      if (!confirm(T('Import this validated batch into Aquaverse CRM? This creates or links local records only.', 'นำเข้าชุดข้อมูลที่ตรวจแล้วใน Aquaverse CRM หรือไม่? ขั้นตอนนี้สร้างหรือเชื่อมเฉพาะข้อมูลใน CRM'))) return;
      const batch = prepared;
      try {
        busy = true; commit.disabled = preview.disabled = true;
        status.textContent = T('Saving the reviewed batch…', 'กำลังบันทึกชุดที่ตรวจแล้ว…');
        const data = await change('import_commit', {batch_id: batch.batch_id, version: batch.version, request_id: commitId});
        if (!current(panel)) return;
        status.textContent = T('Import saved. Added: ', 'บันทึกการนำเข้าแล้ว เพิ่ม: ') + count(data.inserted) + T(' · Existing/skipped: ', ' · มีอยู่แล้ว/ข้าม: ') + count(data.skipped) + T('. No messages were sent.', ' ไม่มีการส่งข้อความ');
        prepared = null; commit.hidden = true; file.value = '';
      } catch (err) { if (current(panel)) { status.textContent = T('Import result is not confirmed. Retry uses the same request ID; do not upload a second copy. ', 'ยังยืนยันผลไม่ได้ การลองใหม่จะใช้รหัสคำขอเดิม ไม่ต้องอัปโหลดสำเนาใหม่ ') + err.message; commit.disabled = false; } }
      finally { busy = false; preview.disabled = false; }
    }
  }
  async function renderExport(panel) {
    let cursor = null, page = 0, finished = false, busy = false, last = null, generation = 0;
    const entity = crmSelect('export_entity', [['companies', titleFor('companies')], ['contacts', titleFor('contacts')]], 'companies');
    const query = crmInput('export_q', '', 'search'); query.maxLength = 120;
    const status = h('p', 'p2-status'); status.setAttribute('role', 'status');
    const download = btn(T('Download first batch', 'ดาวน์โหลดชุดแรก'), run, 'btn primary');
    const repeat = btn(T('Download last batch again', 'ดาวน์โหลดชุดล่าสุดอีกครั้ง'), () => { if (last) saveDownload(safeCSV(last.items, last.columns), last.name); }); repeat.disabled = true;
    const result = h('div', '');
    panel.append(note('Exports include only permitted, filtered customer fields. Download in batches of up to 100 records; no full database is loaded into your browser. Keep downloaded customer files in approved private storage.', 'ส่งออกเฉพาะข้อมูลลูกค้าที่มีสิทธิ์และตรงตัวกรอง ดาวน์โหลดครั้งละไม่เกิน 100 รายการ โดยไม่โหลดฐานทั้งหมดเข้าเบราว์เซอร์ เก็บไฟล์ลูกค้าไว้ในพื้นที่ส่วนตัวที่ได้รับอนุญาต'), h('div', 'p2-filter-grid', field('Record type', 'ชนิดข้อมูล', entity), field('Search within this view', 'ค้นหาในมุมมองนี้', query)), h('div', 'p2-transfer-actions', download, repeat), status, result);
    function resetExport() { generation++; cursor = null; page = 0; finished = false; last = null; repeat.disabled = true; download.disabled = false; download.textContent = T('Download first batch', 'ดาวน์โหลดชุดแรก'); status.textContent = ''; result.replaceChildren(); }
    entity.addEventListener('change', resetExport); query.addEventListener('input', resetExport);
    async function run() {
      if (busy || finished) return;
      const sequence = generation;
      try {
        busy = true; download.disabled = true; status.textContent = T('Preparing permitted records…', 'กำลังเตรียมข้อมูลตามสิทธิ์…');
        const data = await call('export_page', {entity: entity.value, filters: cleanFilters({q: query.value.trim()}), after: cursor || undefined, limit: 100});
        if (!current(panel) || sequence !== generation) return;
        if (!Array.isArray(data.items) || !Array.isArray(data.columns) || data.items.length > 100) throw Error(T('The export could not be prepared. Please try again.', 'ยังเตรียมไฟล์ส่งออกไม่ได้ กรุณาลองอีกครั้ง'));
        page++; const name = 'Aquaverse_CRM_' + entity.value + '_Batch_' + String(page).padStart(4, '0') + '.csv';
        last = {...data, name};
        if (data.items.length) { saveDownload(safeCSV(data.items, data.columns), name); repeat.disabled = false; }
        cursor = data.next_cursor || null; finished = !data.has_more || !cursor;
        status.textContent = count(data.items.length) + T(' records prepared in this batch. ', ' รายการในชุดนี้ ') + (finished ? T('No further batches were reported.', 'ไม่มีชุดถัดไปตามผลเซิร์ฟเวอร์') : T('More results are available. Download the next batch when ready.', 'ยังมีรายการถัดไป กดดาวน์โหลดชุดถัดไปเมื่อพร้อม'));
        result.replaceChildren(h('p', 'muted small', T('CSV formula-like values are escaped for spreadsheet safety. The source and CRM values are unchanged.', 'ค่าที่ดูเหมือนสูตร CSV จะถูกป้องกันเมื่อเปิดในตาราง โดยไม่แก้ค่าต้นฉบับหรือข้อมูลใน CRM')));
        download.textContent = finished ? T('Export batches complete', 'ดาวน์โหลดชุดข้อมูลครบ') : T('Download next batch', 'ดาวน์โหลดชุดถัดไป');
      } catch (err) { if (current(panel)) status.textContent = err.message; }
      finally { busy = false; download.disabled = finished; }
    }
  }
  function attachCustomer(body, companyKey, contactId = '') {
    if (!enabled('history')) return;
    owned(body);
    const sectionNode = section('Preserved customer history', 'ประวัติลูกค้าที่เก็บไว้', h('p', 'muted small', T('Historical records keep their source identity and values. They do not create new payments, bookings or messages. The customer-search text does not restrict this customer’s history.', 'ประวัติคงรหัสและค่าต้นฉบับไว้ โดยไม่สร้างการชำระเงิน การจอง หรือข้อความใหม่ คำค้นที่ใช้หาลูกค้าไม่จำกัดประวัติของลูกค้ารายนี้')));
    const result = h('div', ''), toolbar = h('div', 'p2-filter-grid'); let type = '', q = '', page = 1, request = 0, timer = 0;
    const find = h('input', ''); find.type = 'search'; find.maxLength = 120; find.placeholder = T('Voucher no., name or HubSpot number', 'เลข Voucher ชื่อ หรือรหัส HubSpot');
    find.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { q = find.value.trim(); page = 1; load(); }, 350); });
    const options = [['', T('All historical record types', 'ประวัติทุกชนิด')], ...['deals', 'quotes', 'line_items', 'emails', 'conversations', 'tasks', 'notes', 'calls', 'meetings'].map(key => [key, titleFor(key)])];
    toolbar.append(field('Find in this history', 'ค้นในประวัตินี้', find), field('History type', 'ชนิดประวัติ', select(options, type, val => { type = val; page = 1; load(); })), btn(T('Refresh history', 'รีเฟรชประวัติ'), load));
    sectionNode.append(toolbar, result); body.append(sectionNode);
    if (enabled('recommendations')) attachRecommendations(body, companyKey);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const data = await call('history_list', {company_key: companyKey, contact_id: contactId || undefined, object_type: type || undefined, filters: cleanFilters({q}), page, page_size: 25});
        if (!current(result) || sequence !== request) return;
        result.replaceChildren(filtersNote(data), data.items?.length ? table([['Record', 'รายการ'], ['Date', 'วันที่'], ['Amount / status', 'มูลค่า / สถานะ'], ['Coverage', 'ความครอบคลุม'], ['Actions', 'จัดการ']], data.items.map(row => [h('div', '', h('strong', '', row.title || titleFor(row.object_type)), h('div', 'muted small', [titleFor(row.object_type), row.source_id, row.source_owner].filter(Boolean).join(' · ')), badges(row)), when(row.event_at), h('div', '', row.amount === null || row.amount === undefined ? '—' : Number(row.amount).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ' + (row.currency || ''), h('div', 'muted small', row.stage_label || row.record_status || row.stage_id || row.status || '')), coverageLabel(row.coverage), btn(T('Read history', 'อ่านประวัติ'), () => openHistory(row))])) : empty('No preserved records match this customer and filter yet. This does not establish that no source history exists.', 'ยังไม่มีประวัติที่เก็บไว้ตรงกับลูกค้าและตัวกรองนี้ ไม่ได้ยืนยันว่าต้นฉบับไม่มีประวัติ'), paging(data, p => { page = p; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    load();
  }
  async function openHistory(row) {
    const body = h('div', '', loading()), d = dialog(T('Historical record', 'ข้อมูลประวัติ'), body);
    let propertyPage = 1, request = 0;
    async function load() {
      const sequence = ++request;
      try {
        const data = await call('history_detail', {id: row.id, property_page: propertyPage}); if (!current(body) || !d.open || sequence !== request) return;
        const record = data.record || data;
        const coverage = record.coverage && typeof record.coverage === 'object' ? record.coverage.documents_reconciled === true ? T('Preserved record; check migration audit for full coverage', 'เก็บรายการแล้ว ตรวจความครบถ้วนทั้งหมดที่ผลย้ายข้อมูล') : T('Preserved record; documents or relationships may still be incomplete', 'เก็บรายการแล้ว เอกสารหรือความสัมพันธ์อาจยังไม่ครบ') : textValue(record.coverage);
        body.replaceChildren(h('h3', '', record.title || row.title || titleFor(record.object_type)), badges({...record, historical: true}), h('div', 'detail-grid', cell('Record type', 'ชนิดข้อมูล', titleFor(record.object_type)), cell('Source ID', 'รหัสต้นฉบับ', record.source_id || '—'), cell('Original event date', 'วันเวลาต้นฉบับ', when(record.event_at)), cell('Source owner', 'ผู้ดูแลต้นฉบับ', record.source_owner_id || '—'), cell('Amount', 'มูลค่า', record.amount === null || record.amount === undefined ? '—' : textValue(record.amount) + ' ' + (record.currency || '')), cell('Coverage', 'ความครอบคลุม', coverage)), ...[(data.summary || record.summary) ? h('p', 'p2-record-body', textValue(data.summary || record.summary)) : null].filter(Boolean), ...[(data.body || record.body) ? h('div', 'p2-record-body', textValue(data.body || record.body)) : null].filter(Boolean));
        const properties = data.properties || record.properties || {};
        if (Object.keys(properties).length) body.append(section('Original recorded details', 'รายละเอียดที่บันทึกในต้นฉบับ', table([['Field', 'ข้อมูล'], ['Recorded value', 'ค่าที่บันทึก']], Object.entries(properties).map(([key, value]) => [key, textValue(value)])), data.property_pagination ? paging({...data.property_pagination, items: Object.keys(properties)}, page => { propertyPage = page; load(); }) : null));
        const associations = data.associations || record.associations || [];
        if (associations.length) body.append(section('Preserved relationships', 'ความสัมพันธ์ที่เก็บไว้', table([['Type', 'ชนิด'], ['Source record', 'รายการต้นฉบับ'], ['Relationship', 'ความสัมพันธ์'], ['State', 'สถานะ']], associations.map(edge => { const incoming = edge.to_type === record.object_type && edge.to_id === record.source_id; return [incoming ? edge.from_type : edge.to_type || edge.object_type || edge.target_type || '—', incoming ? edge.from_id : edge.to_id || edge.to_source_id || edge.source_id || edge.target_id || '—', textValue(edge.label || edge.association_type || edge.relation || edge.labels), edge.status || (edge.resolved === false ? T('Unresolved', 'รอเชื่อม') : T('Preserved source relationship', 'ความสัมพันธ์ตามต้นฉบับ'))]; })), data.associations_truncated ? h('p', 'muted small', T('Showing the first 100 relationships. Additional relationships remain in the private archive.', 'แสดงความสัมพันธ์ 100 รายการแรก รายการอื่นยังอยู่ในคลังส่วนตัว')) : null));
        const history = data.property_history || data.history || record.history;
        if (history && Object.keys(history).length) body.append(section('Property history', 'ประวัติค่าข้อมูล', ...Object.entries(history).map(([key, values]) => h('div', 'p2-record-card', h('h4', '', key), ...(Array.isArray(values) ? values : [values]).map(value => h('div', 'activity-item', h('span', 'muted small', when(value.timestamp || value.date)), h('p', '', textValue(value.value ?? value))))))));
        const documents = data.documents || record.documents || [];
        body.append(section('Original documents and attachments', 'เอกสารต้นฉบับและไฟล์แนบ', ...(documents.length ? documents.map(documentCard) : [h('p', 'muted', T('No verified private file has been linked to this record yet.', 'ยังไม่มีไฟล์ส่วนตัวที่ตรวจแล้วเชื่อมกับรายการนี้'))])));
      } catch (err) { if (current(body) && sequence === request) error(body, err, load); }
    }
    await load();
  }
  function documentCard(file) {
    const verified = file.status === 'VERIFIED' || file.status === 'verified';
    const body = h('article', 'p2-file-card', h('div', 'between', h('strong', '', file.filename || file.name || T('Original file', 'ไฟล์ต้นฉบับ')), pill(verified ? T('Bytes preserved and verified', 'เก็บไฟล์และตรวจแล้ว') : T('Preservation not verified', 'ยังไม่ยืนยันการเก็บไฟล์'), verified ? 'present' : 'held')), h('p', 'muted small', [file.content_type, file.bytes === undefined ? null : count(file.bytes) + ' bytes', file.source_version || file.version].filter(Boolean).join(' · ')), file.sha256 ? h('p', 'muted small p2-status', 'SHA-256: ' + file.sha256) : null);
    if (file.delivery === 'company_drive') { body.append(h('p', 'muted small', T('The original is kept in the company’s private Google Drive archive. Ask the CRM administrator for a copy.', 'ต้นฉบับเก็บใน Google Drive ส่วนตัวของบริษัท ขอสำเนาได้จากผู้ดูแลระบบ CRM'))); return body; }
    const status = h('p', 'p2-status'); status.setAttribute('role', 'status');
    const access = btn(T('Open preserved file', 'เปิดไฟล์ที่เก็บไว้'), async () => {
      access.disabled = true; status.textContent = T('Checking document access…', 'กำลังตรวจสิทธิ์ไฟล์…');
      try {
        const data = typeof AQAuth?.fileAccess === 'function' ? await AQAuth.fileAccess(file.id) : await call('file_access', {id: file.id}); if (!current(body)) return;
        if (!data.download_url) { status.textContent = T('The file receipt is available, but authenticated file delivery has not been connected. No original file was opened.', 'มีผลเก็บไฟล์แล้ว แต่ยังไม่เชื่อมระบบส่งไฟล์แบบตรวจสิทธิ์ จึงยังไม่ได้เปิดต้นฉบับ'); return; }
        const url = new URL(data.download_url);
        if (url.protocol !== 'https:' || url.origin !== 'https://bmwcmfsraixtmjnjzhtz.supabase.co' || !url.pathname.startsWith('/storage/v1/object/sign/aq-crm-documents/') || url.username || url.password) throw Error(T('Unrecognized private file URL.', 'ปลายทางไฟล์ส่วนตัวไม่ตรงกับที่กำหนด'));
        const link = h('a', 'btn primary', T('Download verified file', 'ดาวน์โหลดไฟล์ที่ตรวจแล้ว')); link.href = url.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.referrerPolicy = 'no-referrer';
        status.replaceChildren(link, h('span', 'muted small', T(' · This private link expires.', ' · ลิงก์ส่วนตัวนี้มีเวลาหมดอายุ')));
      } catch (err) { if (current(body)) status.textContent = err.message; }
      finally { access.disabled = !verified; }
    });
    access.disabled = !verified || !file.id; body.append(access, status);
    if (!verified) body.append(h('p', 'muted small', file.reason || T('A reference or URL alone is not an archived file.', 'การมีข้อมูลอ้างอิงหรือ URL อย่างเดียวไม่ใช่การเก็บไฟล์แล้ว')));
    return body;
  }
  function attachRecommendations(body, companyKey) {
    let objective = 'corporate_outing', page = 1, request = 0;
    const result = h('div', ''), container = section('Find the right existing contact', 'เลือกผู้ติดต่อที่ตรงงาน', note('Suggestions use recorded roles and available evidence. Verify current responsibility and contact permission before outreach.', 'ข้อเสนออิงหน้าที่และหลักฐานที่บันทึก ตรวจหน้าที่ปัจจุบันและสิทธิ์ติดต่อก่อนเริ่มคุย'));
    container.append(field('Sales objective', 'เป้าหมายการขาย', select([['corporate_outing', T('Corporate outing', 'กิจกรรมองค์กร')], ['school_visit', T('School visit', 'ทัศนศึกษา')], ['agent', T('Travel agent partnership', 'พันธมิตรบริษัททัวร์')], ['hotel', T('Hotel partnership', 'พันธมิตรโรงแรม')]], objective, value => { objective = value; page = 1; load(); })), result); body.append(container);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const data = await call('recommendations', {company_key: companyKey, objective, page, page_size: 10}); if (!current(result) || sequence !== request) return;
        result.replaceChildren(...(data.items?.length ? data.items.map(item => { const c = item.contact || {}; return h('article', 'p2-recommendation', h('div', 'between', h('strong', '', c.name || [c.firstname, c.lastname].filter(Boolean).join(' ') || T('Name not recorded', 'ไม่มีชื่อในข้อมูล')), pill(confidenceLabel(item.confidence))), h('p', 'muted small', [c.job_title || c.jobtitle, c.department, c.email, c.phone].filter(Boolean).join(' · ')), h('ul', '', ...(item.reasons || []).map(reason => h('li', '', textValue(reason)))), h('p', 'muted small', T('Evidence: ', 'หลักฐาน: ') + (Array.isArray(item.evidence) ? item.evidence : Object.entries(item.evidence || {}).map(([key, value]) => key + ': ' + textValue(value))).map(textValue).join(' · ')), h('p', 'muted small', T('Uncertainty: ', 'ข้อที่ยังไม่ทราบ: ') + (Array.isArray(item.uncertainty) ? item.uncertainty.map(textValue).join(' · ') : textValue(item.uncertainty))), c.id ? btn(T('Open existing contact', 'เปิดผู้ติดต่อที่มีอยู่'), () => openContact(c.id)) : null); }) : [empty('No evidence-based contact recommendation is available for this objective.', 'ยังไม่มีหลักฐานพอแนะนำผู้ติดต่อสำหรับเป้าหมายนี้')]), paging(data, p => { page = p; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    load();
  }
  function attachContactTools(body, contactId) {
    if (!contactId || !enabled('recommendations')) return;
    body.append(h('div', 'chips rowgap', btn(T('Review company match', 'ตรวจบริษัทที่ตรงกัน'), () => matchingSuggestions(contactId))));
  }
  async function matchingSuggestions(contactId) {
    const body = h('div', '', loading()), d = dialog(T('Company matching evidence', 'หลักฐานบริษัทที่อาจตรงกัน'), body);
    async function load() {
      try {
        const data = await call('matching_suggestions', {contact_id: contactId, page: 1, page_size: 25});
        if (!current(body) || !d.open) return;
        body.replaceChildren(note('These are candidates from recorded evidence, not a verified employer relationship. Check the company, subsidiary and current employment before making a local correction. No records are merged here.', 'รายการเหล่านี้เป็นบริษัทที่อาจตรงตามหลักฐาน ยังไม่ใช่สังกัดที่ยืนยัน ตรวจบริษัท บริษัทลูก และงานปัจจุบันก่อนแก้ข้อมูลใน CRM หน้านี้ไม่รวมรายการเข้าด้วยกัน'));
        for (const item of data.items || []) {
          const card = h('article', 'p2-record-card', h('h3', '', item.company_name || item.company_key), pill(T('Needs human review', 'ต้องให้คนตรวจ')), h('p', 'muted small', T('Evidence: ', 'หลักฐาน: ') + textValue(item.evidence)), btn(T('Open company record', 'เปิดข้อมูลบริษัท'), () => { d.close(); openCompany(item.company_key); }));
          if (enabled('matching_review') && (manager() || data.can_review === true)) card.append(btn(T('Add to review queue', 'เพิ่มเข้าคิวตรวจ'), () => formDialog(T('Request company association review', 'ขอตรวจความสัมพันธ์บริษัท'), [h('p', '', item.company_name || item.company_key), field('Evidence and question for reviewer', 'หลักฐานและประเด็นให้ผู้ตรวจ', crmInput('reason', '', 'textarea', true))], fd => ({action: 'matching_review', contact_id: contactId, company_key: item.company_key, reason: String(fd.get('reason') || '').trim()}), () => { card.append(pill(T('Review request recorded · no association changed', 'บันทึกคำขอตรวจแล้ว · ยังไม่เปลี่ยนความสัมพันธ์'), 'present')); })));
          body.append(card);
        }
        if (!(data.items || []).length) body.append(empty('No supported business-domain match is available. Keep the current association until further evidence is reviewed.', 'ยังไม่มีบริษัทที่ตรงจากโดเมนธุรกิจตามหลักฐาน ให้คงความสัมพันธ์เดิมจนกว่าจะตรวจหลักฐานเพิ่ม'));
        if (data.truncated) body.append(h('p', 'muted small', T('Showing up to 25 candidates. This is not a complete identity review.', 'แสดงบริษัทที่อาจตรงกันไม่เกิน 25 รายการ ยังไม่ใช่การตรวจตัวตนครบถ้วน')));
        body.append(h('p', 'muted small', T('Current suggestions use recorded exact business-domain evidence. Public email providers do not identify a company; name, parent-company and research evidence still need review.', 'ข้อเสนอปัจจุบันใช้โดเมนธุรกิจที่บันทึกและตรงกัน อีเมลสาธารณะไม่ระบุบริษัท ส่วนชื่อ บริษัทแม่ และข้อมูลค้นคว้ายังต้องตรวจเพิ่ม')));
      } catch (err) { if (current(body)) error(body, err, load); }
    }
    await load();
  }
  async function renderScopedRecords(panel, module) {
    owned(panel);
    let page = 1, request = 0, mode = module === 'bookings' ? 'calendar' : 'list', q = scope().q || '', activityStatus = '';
    const controls = h('div', 'between rowgap'), result = h('div', '');
    if (module === 'activities') {
      const outcomes = [['', 'All outcomes', 'ทุกผลการติดต่อ'], ['contacted', 'Contacted', 'ติดต่อแล้ว'], ['no_answer', 'No answer', 'ยังไม่รับสาย / ยังไม่ตอบ'], ['response', 'Responded', 'ตอบกลับแล้ว'], ['interested', 'Interested', 'สนใจ'], ['not_interested', 'Not interested', 'ไม่สนใจ'], ['deal', 'Deal won', 'ได้ดีล'], ['follow_up', 'Follow-up completed', 'ติดตามแล้ว'], ['note', 'Internal note', 'บันทึกภายใน']];
      controls.append(h('div', 'p2-filter-grid', field('Customer search', 'ค้นหาลูกค้า', searchInput(q, value => { q = value; page = 1; load(); }, T('Customer, company or email', 'ลูกค้า บริษัท หรืออีเมล')), 'p2-search'), field('Activity outcome', 'ผลการติดต่อ', select(outcomes.map(([value, en, th]) => [value, T(en, th)]), activityStatus, value => { activityStatus = value; page = 1; load(); }))), h('div', 'chips', btn(T('+ Log call', '+ บันทึกโทรศัพท์'), () => AQSalesWorkspace.activity(undefined, 'Phone'), 'btn primary'), btn(T('+ Log email / activity', '+ บันทึกอีเมล / กิจกรรม'), () => AQSalesWorkspace.activity(undefined, 'Email'))));
    }
    if (module === 'bookings') {
      const title = h('strong', '');
      const updateMonthTitle = () => { title.textContent = crmMonth.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', {month: 'long', year: 'numeric'}); };
      updateMonthTitle();
      controls.append(title, h('div', 'chips', btn('‹', () => { crmMonth = new Date(crmMonth.getFullYear(), crmMonth.getMonth() - 1, 1); page = 1; updateMonthTitle(); load(); }), btn(T('Today', 'วันนี้'), () => { crmMonth = new Date(); page = 1; updateMonthTitle(); load(); }), btn('›', () => { crmMonth = new Date(crmMonth.getFullYear(), crmMonth.getMonth() + 1, 1); page = 1; updateMonthTitle(); load(); }), field('Booking view', 'มุมมองการจอง', select([['calendar', T('Selected month', 'เดือนที่เลือก')], ['list', T('Filtered list', 'รายการตามตัวกรอง')]], mode, value => { mode = value; page = 1; load(); }))));
    }
    panel.append(controls, result);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const filters = module === 'activities' ? cleanFilters({q, status: activityStatus}, 'activities') : cleanFilters();
        let prefix = '', monthLength = 0;
        if (module === 'bookings' && mode === 'calendar') {
          prefix = crmMonth.getFullYear() + '-' + String(crmMonth.getMonth() + 1).padStart(2, '0'); monthLength = new Date(crmMonth.getFullYear(), crmMonth.getMonth() + 1, 0).getDate();
          const from = prefix + '-01', to = prefix + '-' + monthLength;
          filters.date_from = filters.date_from && filters.date_from > from ? filters.date_from : from;
          filters.date_to = filters.date_to && filters.date_to < to ? filters.date_to : to;
          if (filters.date_from > filters.date_to) { result.replaceChildren(empty('The selected calendar month is outside your date filter.', 'เดือนที่เลือกอยู่นอกช่วงวันที่กรอง')); return; }
        }
        const data = await call('scoped_records', {module, filters, page, page_size: module === 'quotes' ? 50 : 25}); if (!current(result) || sequence !== request) return;
        for (const item of data.customer_cases || []) { const existing = crmLead(item.id); if (existing) Object.assign(existing, item); else crmDemo.leads.push(item); }
        const rows = data.items || [];
        if (module === 'quotes') AQSalesTools.newestFirst(rows); if (Array.isArray(crmDemo[module])) for (const row of rows) { const existing = crmDemo[module].find(x => x.id === row.id); if (existing) Object.assign(existing, row); else crmDemo[module].push(row); }
        result.replaceChildren(module === 'activities' ? h('p', 'p2-caption', T('Date filter: when the activity took place, in Bangkok time. Results include permitted, active records; corrected entries remain in the audit history.', 'วันที่ที่ใช้กรอง: เวลาที่ทำกิจกรรมตามเวลากรุงเทพฯ แสดงรายการปัจจุบันตามสิทธิ์ บันทึกที่ยกเลิกยังเก็บในประวัติการตรวจ')) : filtersNote(data));
        if (module === 'bookings' && mode === 'calendar') {
          const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], th = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
          const grid = h('div', 'calendar-grid', ...days.map((day, i) => h('div', 'calendar-label', T(day, th[i]))));
          const start = new Date(crmMonth.getFullYear(), crmMonth.getMonth(), 1).getDay();
          for (let i = 0; i < start; i++) grid.append(h('div', 'calendar-day blank'));
          for (let day = 1; day <= monthLength; day++) {
            const date = prefix + '-' + String(day).padStart(2, '0');
            grid.append(h('div', 'calendar-day', h('strong', '', day), ...rows.filter(row => row.date === date && row.status !== 'Cancelled').map(row => btn([row.time, crmName(row.lead)].filter(Boolean).join(' '), () => crmBooking(row.lead, row), 'calendar-event'))));
          }
          result.append(h('p', 'p2-caption', T('The calendar shows bookings on the current result page. Use the next page to inspect additional bookings in this month.', 'ปฏิทินแสดงการจองจากหน้ารายการปัจจุบัน ใช้หน้าถัดไปเพื่อตรวจการจองเพิ่มเติมของเดือนนี้')), grid);
        }
        const heading = module === 'activities' ? ['Calls & sales activities', 'การโทรและกิจกรรมฝ่ายขาย'] : module === 'quotes' ? ['Quotations in this view', 'ใบเสนอราคาในมุมมองนี้'] : ['Bookings in this view', 'การจองในมุมมองนี้'];
        const card = module === 'activities' ? AQSalesWorkspace.activityCard : module === 'quotes' ? crmQuoteCard : crmBookingCard;
        result.append(rows.length ? section(...heading, ...rows.map(card)) : empty(), paging(data, p => { page = p; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    await load();
  }
  function pricingEditor(product, after) {
    if (!manager() || !enabled('pricing') || !AQV4Workspace.realActionAllowed()) return;
    const model = crmSelect('pricing_model', [['flat', T('Flat unit price', 'ราคาคงที่ต่อหน่วย')], ['volume', T('Volume · selected band applies to all units', 'ตามจำนวน · ใช้ราคาช่วงเดียวกับทุกหน่วย')], ['tiered', T('Graduated tiers · each band priced separately', 'ขั้นบันได · คิดราคาแยกในแต่ละช่วง')]], ['flat', 'volume', 'tiered'].includes(product.pricing_model) ? product.pricing_model : 'flat');
    const flat = crmNumber('unit_price', product.unit_price ?? '', 0, 100000000, '0.01'); flat.required = true;
    const rows = h('div', ''), approved = h('input', ''); approved.type = 'checkbox'; approved.name = 'approved'; approved.checked = false;
    function addTier(tier = {}) {
      if (rows.children.length >= 20) return;
      const low = crmNumber('min_qty', tier.min_qty ?? 1, 1, 100000, '1'), high = crmNumber('max_qty', tier.max_qty ?? '', 1, 100000, '1'), price = crmNumber('tier_price', tier.unit_price ?? '', 0, 100000000, '0.01'); low.required = price.required = true; high.required = false;
      const row = h('div', 'p2-rule', field('From quantity', 'ตั้งแต่จำนวน', low), field('Through quantity · blank for no upper limit', 'ถึงจำนวน · เว้นว่างหากไม่จำกัด', high), field('Unit price', 'ราคาต่อหน่วย', price));
      row.append(btn(T('Remove', 'เอาออก'), () => row.remove())); rows.append(row);
    }
    for (const row of product.tiers || product.pricing?.tiers || []) addTier(row);
    if (!rows.children.length) addTier();
    const flatField = field('Flat unit price', 'ราคาคงที่ต่อหน่วย', flat), tierBox = h('div', '', rows, btn(T('+ Add quantity band', '+ เพิ่มช่วงจำนวน'), () => addTier()));
    const modelHint = h('p', 'p2-caption');
    function updateModel() {
      flatField.hidden = model.value !== 'flat'; flat.required = model.value === 'flat'; flat.disabled = model.value !== 'flat'; tierBox.hidden = model.value === 'flat';
      for (const input of rows.querySelectorAll('input')) { input.required = model.value !== 'flat' && input.name !== 'max_qty'; input.disabled = model.value === 'flat'; }
      modelHint.textContent = model.value === 'volume' ? T('The price of the matching quantity band applies to every unit. Bands must cover valid quantities without overlap.', 'ใช้ราคาของช่วงจำนวนที่ตรงกับทุกหน่วย ช่วงจำนวนต้องต่อเนื่องและไม่ทับซ้อน') : model.value === 'tiered' ? T('Quantities are split between bands. Each band is calculated separately and the exact total is saved.', 'แบ่งจำนวนตามแต่ละช่วง คำนวณราคาแยกแต่ละช่วงและเก็บยอดรวมจริง') : T('Each unit uses the reviewed flat price.', 'แต่ละหน่วยใช้ราคาคงที่ที่ตรวจแล้ว');
    }
    model.addEventListener('change', updateModel); updateModel();
    formDialog(T('Review current product pricing', 'ตรวจราคาสินค้าปัจจุบัน'), [h('h3', '', product.name || product.sku), h('p', 'muted small', T('Currency: ', 'สกุลเงิน: ') + (product.currency || 'THB')), note('Pricing changes apply to new quotations only. Historical line items and issued documents retain their original amounts.', 'ราคาใหม่ใช้กับใบเสนอราคาใหม่เท่านั้น รายการเก่าและเอกสารที่ออกแล้วยังคงยอดเดิม'), field('Pricing model', 'วิธีคิดราคา', model), modelHint, flatField, tierBox, h('label', 'checkbox-line', approved, T('I confirm these are approved current prices', 'ยืนยันว่าเป็นราคาปัจจุบันที่ได้รับอนุมัติแล้ว')), field('Pricing evidence and reason', 'หลักฐานราคาและเหตุผล', crmInput('reason', '', 'textarea', true))], fd => ({action: 'product_pricing_save', id: product.id, version: product.version, pricing_model: model.value, unit_price: model.value === 'flat' ? String(fd.get('unit_price') || '') : undefined, tiers: model.value === 'flat' ? [] : [...rows.children].map(row => ({min_qty: Number(row.querySelector('[name=min_qty]').value), max_qty: row.querySelector('[name=max_qty]').value === '' ? null : Number(row.querySelector('[name=max_qty]').value), unit_price: row.querySelector('[name=tier_price]').value})), approved: approved.checked, reason: String(fd.get('reason') || '').trim()}), async result => { await AQV4Workspace.start(); await after?.(result); render(); });
  }
  function metadataEditor(product, after) {
    if (!manager() || !enabled('product_metadata') || !AQV4Workspace.realActionAllowed()) return;
    const name = crmInput('name', product.name || '', 'text', true); name.maxLength = 250;
    const sku = crmInput('sku', product.sku || '', 'text'); sku.maxLength = 100;
    const category = crmInput('category', product.category || '', 'text'); category.maxLength = 100;
    const currency = crmInput('currency', product.currency || 'THB', 'text', true); currency.readOnly = true;
    const active = h('input', ''); active.type = 'checkbox'; active.checked = product.active === true;
    formDialog(T('Edit product details', 'แก้ข้อมูลสินค้า'), [field('Product name', 'ชื่อสินค้า', name), field('SKU', 'SKU', sku), field('Category', 'หมวดสินค้า', category), field('Currency', 'สกุลเงิน', currency), h('label', 'checkbox-line', active, T('Active product', 'สินค้าที่ใช้งาน')), h('p', 'muted small', T('This form keeps the approved pricing schedule. Use Review pricing to change prices or tiers. A different currency needs a separate reviewed product.', 'ฟอร์มนี้คงตารางราคาที่อนุมัติ ใช้ตรวจราคาเพื่อเปลี่ยนราคาหรือช่วงจำนวน หากต่างสกุลเงินให้เพิ่มสินค้าแยกและตรวจราคา'))], fd => ({action: 'product_metadata_save', id: product.id, version: product.version, name: String(fd.get('name') || '').trim(), sku: String(fd.get('sku') || '').trim(), category: String(fd.get('category') || '').trim(), currency: product.currency || 'THB', active: active.checked}), async result => { await after?.(result); });
  }
  function renderTeamGroups(panel) {
    if (!manager() || !enabled('team_management')) return;
    const target = section('Sales team groups', 'กลุ่มทีมขาย', note('Groups are used for team filters and conversation assignment. Group membership does not grant access to customers or change account roles.', 'ใช้กลุ่มทีมสำหรับตัวกรองและมอบหมายการสนทนา การอยู่ในกลุ่มไม่เพิ่มสิทธิ์ลูกค้าหรือเปลี่ยนบทบาทบัญชี'), btn(T('+ Add sales group', '+ เพิ่มกลุ่มทีมขาย'), () => editTeam(), 'btn primary'));
    for (const team of config?.teams || []) target.append(h('div', 'activity-item between', h('div', '', h('strong', '', team.name), h('p', 'muted small', (team.members || []).map(item => ownerName(typeof item === 'string' ? item : item.user_id || item.id)).join(', ') || T('No members', 'ยังไม่มีสมาชิก'))), btn(T('Edit group', 'แก้กลุ่ม'), () => editTeam(team))));
    panel.append(target);
    function editTeam(team = {}) {
      if (!AQV4Workspace.realActionAllowed()) return;
      const members = new Set((team.members || []).map(item => typeof item === 'string' ? item : item.user_id || item.id));
      const checks = staff.filter(member => member.active !== false).map(member => { const check = h('input', ''); check.type = 'checkbox'; check.value = member.username; check.checked = members.has(member.username); return {check, label: h('label', 'checkbox-line', check, member.display_name)}; });
      formDialog(T(team.id ? 'Edit sales group' : 'Add sales group', team.id ? 'แก้กลุ่มทีมขาย' : 'เพิ่มกลุ่มทีมขาย'), [field('Group name', 'ชื่อกลุ่ม', crmInput('name', team.name || '', 'text', true)), h('div', 'p2-checkboxes', ...checks.map(item => item.label)), h('p', 'muted small', T('Only active Aquaverse members can be grouped. Imported source owners do not become authorized users.', 'เลือกได้เฉพาะสมาชิก Aquaverse ที่ใช้งานอยู่ ผู้ดูแลจากต้นฉบับไม่ถูกเพิ่มเป็นผู้ใช้ที่ได้รับสิทธิ์'))], fd => ({action: 'team_save', id: team.id, version: team.version, name: String(fd.get('name') || '').trim(), members: checks.filter(item => item.check.checked).map(item => item.check.value)}), async () => { await AQV4Workspace.start(); render(); });
    }
  }
  async function catalogPicker(add) {
    if (!enabled('pricing') || !AQV4Workspace.realActionAllowed()) return;
    let page = 1, q = '', request = 0, busy = false;
    const result = h('div', ''), status = h('p', 'p2-status'); status.setAttribute('role', 'status');
    const qty = crmNumber('catalog_qty', 1, 1, 100000, '1'); qty.required = true;
    const body = h('div', '', h('div', 'p2-filter-grid', field('Search products', 'ค้นหาสินค้า', input(q, value => { q = value; page = 1; load(); }, T('Name or SKU', 'ชื่อหรือ SKU'))), field('Quantity for this quotation', 'จำนวนสำหรับใบเสนอราคานี้', qty)), note('Only approved current THB pricing is available. Quantity bands are calculated by the server before insertion.', 'ใช้เฉพาะราคาปัจจุบันสกุลเงินบาทที่อนุมัติ เซิร์ฟเวอร์คำนวณราคาตามจำนวนก่อนแทรก'), status, result);
    const d = dialog(T('Add from product catalog', 'เพิ่มจากคลังสินค้า'), body);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const data = await call('products', {q, page, page_size: 25, active_only: true}); if (!current(result) || sequence !== request) return;
        result.replaceChildren(...(data.items?.length ? data.items.map(product => {
          const available = product.active && product.approved && product.currency === 'THB' && !product.approval_block_reason;
          const button = btn(T('Calculate & add', 'คำนวณและเพิ่ม'), async () => {
            if (busy || !qty.reportValidity()) return;
            try {
              busy = true; button.disabled = true; status.textContent = T('Calculating approved quantity pricing…', 'กำลังคำนวณราคาตามจำนวนที่อนุมัติ…');
              const data = await call('quote_lines_preview', {lines: [{description: product.name + (product.sku ? ' · ' + product.sku : ''), qty: Number(qty.value), rate: product.unit_price ?? 0, product_id: product.id, discount_pct: 0}], discount: 0, vat: '', tax_mode: 'net_as_quoted', details: {}});
              if (!current(body)) return;
              if (!data.lines?.[0] || data.lines[0].product_id !== product.id) throw Error(T('The selected product price could not be confirmed. Please try again.', 'ยังยืนยันราคาสินค้าที่เลือกไม่ได้ กรุณาลองอีกครั้ง'));
              add(data.lines[0]); d.close();
            } catch (err) { if (current(body)) status.textContent = err.message; }
            finally { busy = false; button.disabled = !available; }
          }, 'btn primary'); button.disabled = !available;
          return h('article', 'activity-item between', h('div', '', h('strong', '', product.name), h('p', 'muted small', [product.sku, product.pricing_model, product.unit_price === null || product.unit_price === undefined ? T('Band price calculated for quantity', 'คำนวณราคาตามจำนวน') : textValue(product.unit_price) + ' ' + product.currency].filter(Boolean).join(' · ')), !product.approved ? h('p', 'muted small', T('Current price approval required', 'ต้องอนุมัติราคาปัจจุบัน')) : null), button);
        }) : [empty()]), paging(data, value => { page = value; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    await load();
  }
  function attachQuoteLine(row, line = {}) {
    if (!enabled('pricing')) return;
    const input = crmNumber('discount_pct', line.discount_pct ?? 0, 0, 100, '0.01'); input.classList.add('p2-line-discount');
    const fieldNode = field('Line discount (%)', 'ส่วนลดรายการ (%)', input); row.insertBefore(fieldNode, row.lastElementChild);
    row.dataset.productId = line.product_id || '';
    if (line.product_id) {
      const rate = row.querySelector('[name=rate]'); rate.readOnly = true; rate.setAttribute('aria-description', T('Calculated from the approved product pricing and quantity.', 'คำนวณจากราคาสินค้าที่อนุมัติและจำนวน'));
      row.classList.add('p2-catalog-line');
      const hint = h('p', 'muted small p2-catalog-hint', T('Approved catalog pricing · recalculated when quantity changes', 'ราคาจากคลังที่อนุมัติ · คำนวณใหม่เมื่อเปลี่ยนจำนวน'));
      row.append(hint);
    } else row.append(AQShared.lineHint());
    row.classList.add('p2-priced-line');
  }
  function readQuoteLine(row) {
    const result = {description: row.querySelector('[name=description]').value.trim(), qty: Number(row.querySelector('[name=qty]').value), rate: row.querySelector('[name=rate]').value};
    const discount = row.querySelector('[name=discount_pct]'); if (discount) result.discount_pct = discount.value || '0';
    if (row.dataset.productId) result.product_id = row.dataset.productId;
    return result;
  }
  const quotePreviews = new WeakMap();
  function enhanceQuoteForm(form, controls) {
    if (!form || !enabled('pricing')) return;
    owned(form);
    const {lines, total, discount, vat, mode} = controls, status = h('p', 'p2-status'); status.setAttribute('role', 'status');
    total.before(status); let request = 0, timer;
    const payload = () => ({lines: [...lines.children].map(readQuoteLine), discount: discount.value, vat: vat.value, tax_mode: mode.value, details: {}});
    const snapshot = () => JSON.stringify(payload());
    function dirty() {
      const signature = snapshot(), previous = quotePreviews.get(form);
      if ((previous?.valid || previous?.pending) && previous.signature === signature) return;
      quotePreviews.set(form, {valid: false, pending: true, signature}); form.dispatchEvent(new Event('aq-quote-pricing')); request++; clearTimeout(timer);
      status.textContent = T('Checking line prices and totals…', 'กำลังตรวจราคารายการและยอดรวม…');
      timer = setTimeout(preview, 250);
    }
    async function preview() {
      if (!current(form)) return;
      const sequence = ++request;
      const input = payload();
      if (!mode.value || !input.lines.length || input.lines.some(line => !line.description || !Number.isInteger(line.qty) || line.qty < 1) || mode.value !== 'net_as_quoted' && vat.value === '') { status.textContent = T('Complete the line descriptions, quantity and pricing treatment to calculate totals.', 'กรอกรายการ จำนวน และวิธีคิดภาษีเพื่อคำนวณยอด'); return; }
      const before = snapshot();
      try {
        const data = await call('quote_lines_preview', input); if (!current(form) || sequence !== request || before !== snapshot()) return;
        if (!Array.isArray(data.lines) || data.lines.length !== lines.children.length || !data.totals) throw Error(T('Unexpected pricing calculation response.', 'รูปแบบผลคำนวณราคาไม่ถูกต้อง'));
        [...lines.children].forEach((row, index) => { if (row.dataset.productId) row.querySelector('[name=rate]').value = data.lines[index].rate; });
        const totals = data.totals; const totalRow = (label, amount) => h('div', 'between', h('span', '', label), h('span', '', amount)); total.replaceChildren(totalRow(T('Gross line amount', 'ยอดรายการก่อนส่วนลด'), crmMoney(totals.gross_subtotal ?? totals.subtotal)), totalRow(T('Line discounts', 'ส่วนลดรายรายการ'), crmMoney(totals.line_discount_total ?? 0)), totalRow(T('Subtotal after line discounts', 'ยอดหลังส่วนลดรายรายการ'), crmMoney(totals.subtotal)), totalRow(T('Document discount', 'ส่วนลดรวมเอกสาร'), crmMoney(totals.discount)), totalRow('VAT', totals.vat === null ? '—' : crmMoney(totals.vat)), h('div', 'between total-line', h('span', '', T('Calculated total', 'ยอดรวมที่คำนวณแล้ว')), h('strong', '', crmMoney(totals.total))));
        quotePreviews.set(form, {valid: true, signature: snapshot(), data: {lines: data.lines, totals: data.totals}}); form.dispatchEvent(new Event('aq-quote-pricing')); status.textContent = T('Price calculation checked. Quotation amounts are checked again when you save.', 'ตรวจผลคำนวณราคาแล้ว ระบบตรวจยอดอีกครั้งเมื่อบันทึก');
      } catch (err) { if (current(form) && sequence === request) { status.textContent = err.message; quotePreviews.set(form, {valid: false, signature: ''}); form.dispatchEvent(new Event('aq-quote-pricing')); } }
    }
    const events = [lines, discount, vat, mode]; for (const node of events) { node.addEventListener('input', dirty); node.addEventListener('change', dirty); }
    const observer = new MutationObserver(dirty); observer.observe(lines, {childList: true});
    const parentDialog = form.closest('dialog');
    // A queued close event for a prior form must not cancel a newly opened form.
    function stopPricing() {
      if (parentDialog?.open && form.isConnected) return;
      observer.disconnect(); clearTimeout(timer); request++;
      parentDialog?.removeEventListener('close', stopPricing);
      quotePreviews.delete(form);
    }
    parentDialog?.addEventListener('close', stopPricing);
    form.aqQuotePricingSignature = snapshot; dirty();
  }
  // Return only the currently validated pricing response; never reuse an outdated result.
  function quotePricingSnapshot(form) {
    const result = quotePreviews.get(form);
    return enabled('pricing') && current(form) && result?.valid && result.signature === form.aqQuotePricingSignature?.() && result.data ? structuredClone(result.data) : null;
  }
  function assertQuotePreview(form) {
    if (!enabled('pricing')) return;
    if (!current(form)) throw Error(T('Your session changed. Reopen the quotation before saving.', 'บัญชีที่ใช้งานเปลี่ยนแล้ว กรุณาเปิดใบเสนอราคาใหม่ก่อนบันทึก'));
    const result = quotePreviews.get(form);
    if (!result?.valid || result.signature !== form.aqQuotePricingSignature?.()) throw Error(T('Wait for the price check and correct any pricing error before saving.', 'รอผลตรวจราคาและแก้ข้อผิดพลาดก่อนบันทึก'));
  }

  function lineOutcome(state) {
    return ({
      accepted: T('Accepted by LINE API', 'LINE API รับคำขอแล้ว'),
      rejected: T('Rejected by LINE', 'LINE ปฏิเสธคำขอ'),
      blocked: T('Blocked before send', 'ระงับก่อนส่ง'),
      sending: T('Sending / checking outcome', 'กำลังส่ง / ตรวจผล'),
      uncertain: T('Outcome unknown — do not resend', 'ยังไม่ทราบผล — อย่าส่งใหม่ซ้ำ')
    })[String(state || '').toLowerCase()] || T('Unknown outcome — review in LINE workspace', 'ไม่ทราบผล — ตรวจในหน้าสนทนา LINE');
  }

  function openLegacyLine(c) {
    if (!enabled('unified_line_inbox') || c.origin !== 'line' || c.supports?.open_legacy !== true) return;
    const id = String(c.legacy_thread_id || '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
    pendingLineThread = {id, account: identity}; salesConversationTab = 'line'; go('conversations');
  }
  function takeLineThread() {
    const pending = pendingLineThread; pendingLineThread = null;
    return pending && pending.account === identity && session?.username === identity ? pending.id : null;
  }

  async function renderInbox(panel) {
    owned(panel);
    let view = inboxPreference.view, channel = inboxPreference.channel, q = scope().q || '', page = 1, listRequest = 0, detailRequest = 0, selectedId = '', conversation = null, updating = false;
    const list = h('div', 'p2-inbox-list'), detail = h('section', 'p2-inbox-detail'), pagebar = h('div', ''), status = h('p', 'p2-status');
    const filters = h('div', 'p2-filter-grid');
    const views = [['all', 'All conversations', 'ทุกการสนทนา'], ['mine', 'My conversations', 'การสนทนาของฉัน'], ['team', 'Team inbox', 'กล่องของทีม'], ['unassigned', 'Unassigned', 'ยังไม่มอบหมาย'], ['open', 'Open', 'ยังเปิดอยู่'], ['closed', 'Closed', 'ปิดแล้ว'], ['unread', 'Unread', 'ยังไม่อ่าน'], ['historical', 'Historical archive', 'คลังประวัติ']];
    filters.append(field('Inbox view', 'มุมมองกล่องข้อความ', select(views.map(([key, en, th]) => [key, T(en, th)]), view, value => { view = value; inboxPreference.view = view; page = 1; load(); })), field('Search conversations', 'ค้นหาการสนทนา', searchInput(q, value => { q = value; page = 1; load(); }, T('Customer or subject', 'ลูกค้าหรือหัวข้อ')), 'p2-search'), btn(T('Refresh inbox', 'รีเฟรชกล่อง'), load));
    if (enabled('unified_line_inbox')) filters.append(field('Conversation channel', 'ช่องทางการสนทนา', select([['', T('All recorded channels', 'ทุกช่องทางที่บันทึก')], ['email', 'Email'], ['line', 'LINE'], ['phone', T('Phone', 'โทรศัพท์')], ['other', T('Other · recorded channel', 'Other · ตามช่องทางที่บันทึก')]], channel, value => { channel = value; inboxPreference.channel = channel; page = 1; load(); })));
    panel.append(filters, status, ...[enabled('unified_line_inbox') ? h('p', 'p2-caption', T('LINE keeps its existing reviewed / unreviewed meaning; reviewed does not mean replied. Open, Closed and Historical views show channels that record those states. Use All or Unread to include live LINE conversations.', 'LINE ใช้สถานะตรวจแล้ว / ยังไม่ตรวจตามเดิม การตรวจแล้วไม่ใช่ตอบแล้ว มุมมองเปิด ปิด และประวัติแสดงช่องทางที่มีสถานะนั้น ใช้ทั้งหมดหรือยังไม่อ่านเพื่อรวมบทสนทนา LINE ปัจจุบัน')) : null].filter(Boolean), h('div', 'p2-inbox-layout', h('div', '', list, pagebar), detail));
    detail.append(empty('Choose a conversation to read its history and customer details.', 'เลือกการสนทนาเพื่ออ่านประวัติและข้อมูลลูกค้า'));
    async function load() {
      const sequence = ++listRequest; list.replaceChildren(loading());
      try {
        const data = await call('inbox', {view, filters: cleanFilters({q, ...(channel ? {channel} : {})}, 'inbox'), page, page_size: 25});
        if (!current(list) || sequence !== listRequest) return;
        const live = data.inbound || config?.inbound || config?.inbound_readiness || {};
        status.textContent = live.verified === true || live.verified_message_received === true ? T('A live inbound receipt has been verified: ', 'มีหลักฐานรับข้อความจริงที่ตรวจแล้ว: ') + when(live.last_seen_at || live.last_verified?.at) + T('. Sending a threaded reply from this inbox is not available yet.', ' ยังตอบกลับเธรดจากกล่องนี้โดยตรงไม่ได้') : T('Live email receiving is not verified in this session. Imported conversations are historical records; check the company mailbox for new replies until the receiving connection is verified.', 'ยังไม่ยืนยันการรับอีเมลจริงในรอบนี้ การสนทนาที่นำเข้าเป็นประวัติ ให้ตรวจคำตอบใหม่ในกล่องบริษัทจนกว่าจะยืนยันระบบรับข้อความ');
        list.replaceChildren(...(data.items?.length ? data.items.map(item => {
          const b = h('button', 'p2-thread' + (item.unread ? ' p2-thread-unread' : ''), h('strong', 'p2-thread-subject', item.subject || T('No subject', 'ไม่มีหัวข้อ')), h('div', 'muted small', item.customer_name || T('Identity needs review', 'รอตรวจตัวตน')), h('div', 'muted small', [item.channel || item.source, when(item.last_message_at)].filter(Boolean).join(' · ')), h('div', 'chips', pill(item.origin === 'line' ? T('LINE conversation', 'บทสนทนา LINE') : item.historical ? T('Historical', 'ประวัติ') : item.status === 'closed' ? T('Closed', 'ปิดแล้ว') : T('Open', 'เปิดอยู่')), item.origin === 'line' ? pill(item.unread ? T('Not reviewed', 'ยังไม่ตรวจ') : T('Reviewed', 'ตรวจแล้ว'), item.unread ? 'held' : '') : null, item.assigned_to ? pill(ownerName(item.assigned_to)) : pill(T('Unassigned', 'ยังไม่มอบหมาย'), 'held')));
          b.type = 'button'; b.dataset.id = item.id; b.setAttribute('aria-current', String(selectedId === item.id));
          b.addEventListener('click', () => { selectedId = item.id; for (const peer of list.querySelectorAll('.p2-thread')) peer.setAttribute('aria-current', String(peer.dataset.id === selectedId)); open(item.id); });
          return b;
        }) : [empty('No permitted conversations match this view.', 'ไม่มีการสนทนาที่มีสิทธิ์ตรงกับมุมมองนี้')]));
        pagebar.replaceChildren(filtersNote(data), paging(data, p => { page = p; load(); }));
        if (selectedId && !(data.items || []).some(item => item.id === selectedId)) { selectedId = ''; detailRequest++; conversation = null; detail.replaceChildren(empty('Choose a conversation in this view.', 'เลือกการสนทนาในมุมมองนี้')); }
      } catch (err) { if (current(list) && sequence === listRequest) error(list, err, load); }
    }
    async function open(id, messagePage = 1) {
      const sequence = ++detailRequest; detail.replaceChildren(loading());
      try {
        const data = await call('inbox_detail', {id, page: messagePage, page_size: 25});
        if (!current(detail) || sequence !== detailRequest || selectedId !== id) return;
        conversation = data.conversation || {}; const c = conversation, isLine = c.origin === 'line';
        const supports = (key, fallback) => Object.prototype.hasOwnProperty.call(c.supports || {}, key) ? c.supports[key] === true : !isLine && fallback;
        const actions = h('div', 'chips rowgap');
        const message = h('p', 'p2-status'); message.setAttribute('role', 'status');
        if (supports('mark_read', true)) actions.append(btn(T(c.unread ? 'Mark as read' : 'Mark unread', c.unread ? 'ทำเครื่องหมายว่าอ่านแล้ว' : 'ทำเครื่องหมายว่ายังไม่อ่าน'), () => update({mark_read: !!c.unread}, message)));
        if (!c.historical && !c.read_only) {
          if (supports('status', true)) actions.append(btn(T(c.status === 'closed' ? 'Reopen conversation' : 'Close conversation', c.status === 'closed' ? 'เปิดการสนทนาอีกครั้ง' : 'ปิดการสนทนา'), () => update({status: c.status === 'closed' ? 'open' : 'closed'}, message)));
          if (manager() && supports('assign', true)) actions.append(btn(T('Assign conversation', 'มอบหมายการสนทนา'), () => assign(c)));
          if (c.lead && c.channel?.toLowerCase() === 'email') actions.append(btn(T('Compose email', 'เขียนอีเมล'), () => AQSalesWorkspace.emailComposer(c.lead)));
        }
        if (supports('note', true)) actions.append(btn(T('Add internal note', 'เพิ่มบันทึกภายใน'), () => formDialog(T('Internal conversation note', 'บันทึกภายในการสนทนา'), [note('This note is stored in Aquaverse and is not sent to the customer.', 'บันทึกนี้เก็บใน Aquaverse และไม่ส่งให้ลูกค้า'), field('Note', 'บันทึก', crmInput('text', '', 'textarea', true))], fd => ({action: 'inbox_note', id: c.id, text: String(fd.get('text') || '').trim()}), () => open(c.id, messagePage))));
        if (supports('open_legacy', false)) actions.append(btn(T('Open in LINE workspace', 'เปิดในหน้าสนทนา LINE'), () => openLegacyLine(c), 'btn primary'));
        const tools = h('section', 'p2-customer-tools', h('h3', '', T('Customer tools', 'เครื่องมือลูกค้า')), h('div', 'detail-grid', cell('Customer', 'ลูกค้า', c.customer_name || T('Identity needs review', 'รอตรวจตัวตน')), cell('Assigned salesperson', 'ผู้รับผิดชอบ', c.assigned_to ? ownerName(c.assigned_to) : T('Unassigned', 'ยังไม่มอบหมาย')), cell('Inbox', 'กล่องข้อความ', c.inbox_name || c.team_name || c.source_inbox_id || '—'), cell('Source', 'ต้นทาง', c.historical ? T('Historical archive', 'คลังประวัติ') : isLine ? T('Existing LINE workspace', 'หน้าสนทนา LINE เดิม') : c.source || '—')));
        if (c.company_key) tools.append(btn(T('Customer 360', 'ภาพรวมลูกค้า 360'), () => AQV4Workspace.openCustomer(c.company_key)));
        else tools.append(h('p', 'muted small', T('The customer has not been linked with sufficient evidence. A similar name or domain is not used to create an association.', 'ยังไม่มีหลักฐานพอเชื่อมลูกค้า ระบบไม่ใช้เพียงชื่อหรือโดเมนที่คล้ายกันสร้างความสัมพันธ์')));
        if (manager() && !c.historical && !c.read_only && supports('assign', true)) tools.append(btn(T('Verify customer link', 'ตรวจและเชื่อมลูกค้า'), () => verifyCustomer(c)));
        if (c.lead && crmLead(c.lead)) tools.append(btn(T('Open customer case', 'เปิดงานขายลูกค้า'), () => crmOpenCase(c.lead)));
        detail.replaceChildren(h('div', 'panel', h('h2', '', c.subject || T('Conversation', 'การสนทนา')), badges(c), isLine ? h('p', 'p2-caption', T('This combined view reads the existing LINE conversation and recorded send attempts. Accepted by LINE API is not proof of delivery or reading. Open the LINE workspace to review unresolved outcomes and use its permitted customer tools.', 'หน้ารวมนี้อ่านบทสนทนา LINE และความพยายามส่งที่บันทึกไว้ LINE API รับคำขอแล้วไม่ได้ยืนยันว่าส่งถึงหรืออ่านแล้ว เปิดหน้าสนทนา LINE เพื่อตรวจผลที่ยังค้างและใช้เครื่องมือตามสิทธิ์')) : null, actions, message, tools));
        const messages = Array.isArray(data.messages) ? {items: data.messages, page: messagePage, page_size: 25, total: data.message_total ?? data.messages.length} : data.messages || {items: []};
        const entries = h('div', 'p2-message-list');
        for (const m of messages.items || []) {
          const internal = String(m.direction).toLowerCase() === 'internal';
          const outboundLine = isLine && String(m.direction).toLowerCase() === 'outbound';
          const lineState = outboundLine ? h('div', 'p2-line-state', pill(lineOutcome(m.state), String(m.state || '').toLowerCase() === 'accepted' ? 'present' : 'held')) : null;
          entries.append(h('article', 'p2-message' + (internal ? ' internal' : ''), h('div', 'between', h('strong', '', internal ? T('Internal note', 'บันทึกภายใน') : m.sender ? textValue(m.sender) : isLine ? String(m.direction).toLowerCase() === 'outbound' ? T('Team', 'ทีมงาน') : T('Customer', 'ลูกค้า') : '—'), h('span', 'muted small', when(m.received_at))), lineState, m.subject ? h('h3', '', m.subject) : null, isLine && m.kind && m.kind !== 'text' ? h('p', 'muted small', T('Content type: ', 'ชนิดเนื้อหา: ') + textValue(m.kind) + (m.content_status ? ' · ' + textValue(m.content_status) : '')) : null, h('p', 'muted small', T('To: ', 'ถึง: ') + (Array.isArray(m.recipients) ? m.recipients.map(textValue).join(', ') : textValue(m.recipients))), h('div', 'p2-message-body', m.body || T('Message body not preserved.', 'ยังไม่มีเนื้อหาข้อความที่เก็บไว้')), m.original_document ? h('section', '', h('h4', '', T('Original email file', 'ไฟล์อีเมลต้นฉบับ')), documentCard(m.original_document)) : null, ...(m.attachments || []).filter(file => file.id !== m.original_document?.id).map(documentCard), m.historical ? h('p', 'muted small', T('Preserved historical message', 'ข้อความประวัติที่เก็บไว้')) : null));
        }
        if (!(messages.items || []).length) entries.append(empty('No message body is available in this page.', 'ยังไม่มีเนื้อหาข้อความในหน้านี้'));
        detail.append(entries, paging(messages, p => open(id, p)), ...[!isLine ? section('Aquaverse internal notes', 'บันทึกภายใน Aquaverse', ...(data.notes?.length ? data.notes.map(item => h('article', 'p2-message internal', h('div', 'muted small', [item.author_name || ownerName(item.staff_id || item.created_by), when(item.created_at)].filter(Boolean).join(' · ')), h('p', 'p2-message-body', item.body || item.text))) : [h('p', 'muted', T('No internal notes yet.', 'ยังไม่มีบันทึกภายใน'))])) : null].filter(Boolean));
      } catch (err) { if (current(detail) && sequence === detailRequest) error(detail, err, () => open(id, messagePage)); }
    }
    async function update(patch, message) {
      if (updating || !conversation || !AQV4Workspace.realActionAllowed()) return;
      const target = conversation;
      try { updating = true; await change('inbox_update', {id: target.id, version: target.version, ...patch}); if (!current(detail) || selectedId !== target.id) return; await load(); if (selectedId === target.id) await open(target.id); }
      catch (err) { if (message.isConnected) message.textContent = err.message; }
      finally { updating = false; }
    }
    function assign(c) {
      const options = [['', T('Unassigned', 'ยังไม่มอบหมาย')], ...staff.filter(s => s.active !== false).map(s => [s.username, s.display_name])];
      const person = crmSelect('assigned_to', options, c.assigned_to || '');
      const teams = crmSelect('team_id', [['', T('No team', 'ไม่ระบุทีม')], ...(config?.teams || []).map(t => [t.id, t.name])], c.team_id || '');
      formDialog(T('Assign conversation', 'มอบหมายการสนทนา'), [field('Salesperson', 'ผู้รับผิดชอบ', person), field('Team', 'ทีม', teams), h('p', 'muted small', T('The assignee must belong to the selected team and have access to this customer.', 'ผู้รับผิดชอบต้องอยู่ในทีมที่เลือกและมีสิทธิ์ดูแลลูกค้ารายนี้'))], fd => ({action: 'inbox_update', id: c.id, version: c.version, assigned_to: fd.get('assigned_to') || null, team_id: fd.get('team_id') || null}), async () => { await load(); if (selectedId === c.id) await open(c.id); });
    }
    function verifyCustomer(c) {
      if (!manager() || !AQV4Workspace.realActionAllowed()) return;
      const cases = crmDemo.leads || [];
      const lead = crmSelect('lead', [['', T('Choose a reviewed customer case', 'เลือกงานขายลูกค้าที่ตรวจแล้ว')], ...cases.map(item => [item.id, [item.name, item.company].filter(Boolean).join(' · ')])], c.lead || ''); lead.required = true;
      const reason = crmInput('reason', '', 'textarea', true); reason.maxLength = 500;
      const assignee = crmSelect('assigned_to', [['', T('Unassigned', 'ยังไม่มอบหมาย')]], '');
      function refreshPeople() { const selected = cases.find(item => item.id === lead.value); const previous = assignee.value || c.assigned_to || ''; const permitted = staff.filter(item => item.active !== false && (item.role === 'manager' || item.username === selected?.owner)); assignee.replaceChildren(...[['', T('Unassigned', 'ยังไม่มอบหมาย')], ...permitted.map(item => [item.username, item.display_name])].map(([value, label]) => { const option = h('option', '', label); option.value = value; return option; })); assignee.value = permitted.some(item => item.username === previous) ? previous : ''; }
      lead.addEventListener('change', refreshPeople); refreshPeople();
      formDialog(T('Verify conversation customer', 'ตรวจลูกค้าของการสนทนา'), [note('Choose an existing local sales case only after checking the sender and evidence. This links the local conversation; it does not change the source contact or any historical record.', 'เลือกงานขายใน CRM หลังตรวจผู้ส่งและหลักฐาน ขั้นตอนนี้เชื่อมการสนทนาในระบบ ไม่แก้ผู้ติดต่อที่ต้นทางหรือประวัติ'), field('Customer case', 'งานขายลูกค้า', lead), field('Assigned salesperson', 'ผู้รับผิดชอบ', assignee), field('Identity evidence and reason', 'หลักฐานตัวตนและเหตุผล', reason), h('p', 'muted small', T('This selector contains the customer cases currently loaded for your account. Open the intended customer case first if it is absent.', 'รายการนี้มีงานขายที่โหลดไว้ตามสิทธิ์ หากไม่พบให้เปิดงานขายลูกค้าที่ต้องการก่อน'))], fd => ({action: 'inbox_update', id: c.id, version: c.version, lead: String(fd.get('lead') || ''), assigned_to: fd.get('assigned_to') || null, reason: String(fd.get('reason') || '').trim()}), async () => { await load(); if (selectedId === c.id) await open(c.id); });
    }
    await load();
  }
  async function renderAudit(panel) {
    let page = 1, request = 0; const result = h('div', '');
    panel.append(h('div', 'between', h('h2', '', T('Migration audit', 'ตรวจการย้ายข้อมูล')), btn(T('Refresh audit', 'รีเฟรชผลตรวจ'), load)), note('Source discovery, archived records and operational records are different stages. Counts alone do not establish complete preservation.', 'การตรวจต้นฉบับ การเก็บลงคลัง และข้อมูลที่พร้อมใช้ใน CRM เป็นคนละขั้น ยอดจำนวนอย่างเดียวไม่ยืนยันว่ารักษาข้อมูลครบ'), result);
    async function load() {
      const sequence = ++request; result.replaceChildren(loading());
      try {
        const data = await call('migration_audit', {page, page_size: 25}); if (!current(result) || sequence !== request) return;
        const types = Array.isArray(data.per_type) ? data.per_type : Object.entries(data.per_type || {}).map(([object_type, v]) => ({object_type, ...(typeof v === 'object' ? v : {stored: v})}));
        const files = data.file_status || {};
        result.replaceChildren(h('div', 'chips', pill(data.complete === true ? T('Reconciliation passed', 'ผ่านการตรวจความครบถ้วน') : T('Not complete', 'ยังไม่ครบ'), data.complete === true ? 'present' : 'held'), pill(T('HubSpot · read-only', 'HubSpot · อ่านอย่างเดียว'))), h('div', 'p2-coverage', ...[['unresolved_edges', 'Unresolved relationships', 'ความสัมพันธ์รอเชื่อม'], ['conflicts', 'Conflicts', 'ข้อมูลรอตรวจ']].map(([key, en, th]) => h('div', 'p2-coverage-card', h('div', 'muted small', T(en, th)), h('div', 'p2-coverage-value', count(typeof data[key] === 'object' ? data[key]?.total : data[key]))))), types.length ? table([['Object type', 'ชนิดข้อมูล'], ['Source observed', 'พบที่ต้นฉบับ'], ['Stored snapshots', 'สำเนาที่เก็บ'], ['Unique source records', 'ต้นฉบับไม่ซ้ำ'], ['Usable history / records', 'ประวัติ / รายการที่แสดงได้'], ['Unlinked history', 'ประวัติรอเชื่อม'], ['Coverage / status', 'ความครอบคลุม / สถานะ']], types.map(row => [titleFor(row.object_type || row.type), count(row.source_count ?? row.expected_count), count(row.raw_snapshots ?? row.stored ?? row.stored_count ?? row.records), count(row.unique_source_ids), count(row.operational_history ?? row.operational ?? row.operational_count ?? row.promoted), count(row.unlinked_history), textValue(row.status || row.coverage || T('Reconciliation pending', 'รอตรวจความครบถ้วน'))])) : empty('No source inventory is available for this run.', 'ยังไม่มีรายการต้นฉบับสำหรับรอบนี้'), section('Original file preservation', 'การเก็บไฟล์ต้นฉบับ', ...Object.entries(files).map(([key, value]) => h('div', 'between activity-item', key, h('strong', '', count(value)))), !Object.keys(files).length ? h('p', 'muted', T('No verified file receipt is reported. A URL alone is not a preserved original.', 'ยังไม่มีผลยืนยันการเก็บไฟล์ การมี URL อย่างเดียวไม่ใช่การเก็บต้นฉบับ')) : null), section('Recent migration runs', 'รอบย้ายข้อมูลล่าสุด', ...(data.recent_runs?.length ? data.recent_runs.map(run => h('div', 'activity-item', h('strong', '', safeLabel(run.id || run.run_id)), h('div', 'muted small', [run.status, when(run.updated_at || run.created_at)].filter(Boolean).join(' · ')))) : [h('p', 'muted', T('No recorded runs.', 'ยังไม่มีรอบที่บันทึก'))])), ...[data.exclusions?.length ? section('Exclusions requiring attention', 'ข้อยกเว้นที่ต้องติดตาม', ...data.exclusions.map(item => h('p', 'p2-status', textValue(item)))) : null].filter(Boolean));
        if (data.source_count_status) result.append(h('p', 'p2-caption', T('Unknown source totals remain blank. Compare the stored snapshots and distinct IDs with the timestamped source manifest; neither count proves full preservation.', 'ยอดต้นฉบับที่ยังไม่ทราบแสดงเป็นขีด ต้องเทียบสำเนาและรหัสไม่ซ้ำกับบัญชีต้นฉบับที่มีเวลาตรวจ ยอดเหล่านี้อย่างเดียวไม่ยืนยันว่าเก็บครบ')));
        if (data.monetary_values?.length) result.append(section('Historical values by original currency', 'มูลค่าประวัติแยกตามสกุลเงินเดิม', h('p', 'muted small', T('Source document values are not received payment, revenue or newly booked business.', 'มูลค่าเอกสารต้นฉบับไม่ใช่เงินรับ รายได้ หรือยอดจองใหม่')), table([['Type', 'ชนิด'], ['Currency', 'สกุลเงิน'], ['Records with value', 'รายการที่มีมูลค่า'], ['Original amount', 'ยอดตามต้นฉบับ']], data.monetary_values.map(row => [titleFor(row.object_type), row.currency || T('Unknown', 'ไม่ทราบ'), count(row.records_with_value), textValue(row.amount)]))));
        if (data.required_gates?.length) result.append(section('Remaining acceptance checks', 'การตรวจรับที่ยังต้องผ่าน', h('ul', '', ...data.required_gates.map(value => h('li', '', textValue(value))))));
        if (data.total !== undefined || data.has_more !== undefined) result.append(paging({...data, items: types}, p => { page = p; load(); }));
      } catch (err) { if (current(result) && sequence === request) error(result, err, load); }
    }
    await load();
  }
  // Module renderers are kept in this file so capability checks and transport remain shared.
  global.AQPhase2Workspace = Object.freeze({VERSION, configure, reset, enabled, scopeCapabilities, scopeExtras, directoryScope, searchInput, renderData, renderInbox, takeLineThread, renderScopedRecords, renderTeamGroups, attachCustomer, attachContactTools, openHistory, pricingEditor, metadataEditor, catalogPicker, attachQuoteLine, readQuoteLine, enhanceQuoteForm, assertQuotePreview, quotePricingSnapshot, parseCSV, validateImportRows, safeCSV});
})(window);
