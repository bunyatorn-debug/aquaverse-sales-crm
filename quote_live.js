'use strict';
/* V4.1.4: local draft-only live preview. No persistence or transport. */
(function (global) {
  function attach(form, options) {
    if (!form || !global.AQQuoteDocument?.preparePreview) return;
    const {quote, lines, detailKeys, leadFor, ownerName, account} = options;
    const dialog = form.closest('dialog');
    const header = form.querySelector('.modal-title'), footer = form.querySelector('.modal-actions');
    const formError = form.querySelector('.form-error');
    if (!dialog || !header || !footer || !formError) return;
    const t = (en, th) => options.language === 'th' ? th : en;
    const element = (tag, cls, text) => {const n = document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
    const button = (label, fn) => {const n=element('button','btn',label);n.type='button';n.addEventListener('click',fn);return n;};
    const select = (label, choices, val) => {const n=element('select','');n.setAttribute('aria-label',label);for(const [v,l] of choices){const o=element('option','',l);o.value=v;n.append(o);}n.value=val;return n;};
    const body = element('div','aq-live-body'), editor = element('section','aq-live-editor');
    editor.setAttribute('aria-label',t('Edit quotation','แก้ไขใบเสนอราคา'));
    const preview = element('section','aq-live-preview');preview.setAttribute('aria-label',t('A4 quotation preview','ตัวอย่างใบเสนอราคา A4'));
    const toolbar=element('div','aq-live-toolbar');
    const previewTitle=element('strong','',t('Live document preview','ตัวอย่างเอกสารแบบทันที'));
    const language=select(t('Document language','ภาษาเอกสาร'),[['en','English'],['th','ไทย']],options.language==='th'?'th':'en');
    const zoom=select(t('Preview zoom','ขนาดตัวอย่าง'),[['fit',t('Fit width','พอดีความกว้าง')],['75','75%'],['100','100%'],['125','125%']], 'fit');
    const status=element('p','aq-live-status',t('Preparing draft preview…','กำลังเตรียมตัวอย่างร่าง…'));status.setAttribute('role','status');
    const sheet=element('div','aq-live-sheet');
    const canvas=element('canvas','aq-live-canvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label',t('Quotation page','หน้าใบเสนอราคา'));canvas.hidden=true;
    const transcript=element('div','aq-live-sr');transcript.id='aq-live-page-text';canvas.setAttribute('aria-describedby',transcript.id);
    const placeholder=element('p','aq-live-placeholder',t('Preparing preview…','กำลังเตรียมตัวอย่าง…'));
    sheet.append(placeholder,canvas,transcript);
    const nav=element('div','aq-live-pages'), pageCount=element('span','','—');pageCount.setAttribute('aria-live','polite');
    let prepared=null, page=0, timer, generation=0, destroyed=false;
    const prev=button(t('Previous','ก่อนหน้า'),()=>turnPage(-1)),next=button(t('Next','ถัดไป'),()=>turnPage(1));prev.disabled=next.disabled=true;
    nav.append(prev,pageCount,next);toolbar.append(previewTitle,language,zoom);preview.append(toolbar,status,sheet,nav);
    const tabs=element('div','aq-live-mobile-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label',t('Editor view','มุมมอง'));
    const editTab=button(t('Edit','แก้ไข'),()=>setView('edit')),previewTab=button(t('Preview','ตัวอย่าง'),()=>setView('preview'));
    const setView=v=>{body.dataset.mobileView=v;editTab.setAttribute('aria-pressed',String(v==='edit'));previewTab.setAttribute('aria-pressed',String(v==='preview'));};
    tabs.append(editTab,previewTab);setView('edit');
    const expand=button(t('Fullscreen','เต็มหน้าจอ'),()=>{const active=dialog.classList.toggle('aq-quote-live-expanded');expand.textContent=active?t('Restore size','ย่อหน้าต่าง'):t('Fullscreen','เต็มหน้าจอ');expand.setAttribute('aria-pressed',String(active));});expand.setAttribute('aria-pressed','false');
    const headActions=element('div','aq-live-head-actions');const close=header.lastElementChild;headActions.append(expand,close);header.append(headActions);
    // Move existing controls without cloning them: validation, listeners, FormData and save action stay intact.
    for(const child of [...form.children])if(child!==header&&child!==footer&&child!==formError)editor.append(child);
    body.append(editor,preview);const bottom=element('div','aq-live-footer');bottom.append(formError,footer);
    form.append(tabs,body,bottom);form.classList.add('aq-live-form');dialog.classList.add('aq-quote-live-dialog');
    function active(){return !destroyed&&dialog.open&&form.isConnected&&session?.username===account;}
    function fields(){
      const fd=new FormData(form), get=k=>String(fd.get(k)??'').trim();
      const details=Object.fromEntries(detailKeys.map(k=>[k,get(k)]));for(const k of ['terms_style','signature_mode'])if(get(k))details[k]=get(k);
      const actual=[...lines.children].map(row=>global.AQPhase2Workspace?.readQuoteLine(row)||{description:row.querySelector('[name=description]').value.trim(),qty:Number(row.querySelector('[name=qty]').value),rate:row.querySelector('[name=rate]').value});
      const tax_mode=get('tax_mode'),vat=get('vat'),discount=get('discount');
      const validNum=(v,min,max)=>String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;
      const validLine=(x,i)=>!!x.description&&Number.isInteger(x.qty)&&x.qty>=1&&x.qty<=100000&&validNum(x.rate,0,100000000)&&validNum(x.discount_pct??'0',0,100)&&[...lines.children[i].querySelectorAll('input')].every(n=>n.validity.valid);
      const ready=actual.length>0&&actual.length<=100&&actual.every(validLine)&&['net_as_quoted','inclusive','exclusive'].includes(tax_mode)&&validNum(discount,0,100)&&(tax_mode==='net_as_quoted'||validNum(vat,0,100));
      const checked=ready?global.AQPhase2Workspace?.quotePricingSnapshot?.(form):null;
      const catalog=actual.some(x=>x.product_id);
      const checkedOK=!!checked&&Array.isArray(checked.lines)&&checked.lines.length===actual.length&&checked.totals?.total!=null;
      const pending=!ready||(catalog&&!checkedOK);
      const q={...quote,number:quote.number||'PREVIEW',issued_at:null,status:'Draft',recipient:get('recipient'),address:get('address'),date:get('date'),external_ref:get('external_ref'),details,lines:actual.map(x=>({...x,qty:Number.isInteger(x.qty)&&x.qty>=1&&x.qty<=100000?x.qty:1,rate:validNum(x.rate,0,100000000)?Number(x.rate):0,discount_pct:validNum(x.discount_pct??'0',0,100)?Number(x.discount_pct||0):0})),discount:validNum(discount,0,100)?Number(discount):0,vat:validNum(vat,0,100)?Number(vat):null,tax_mode:['net_as_quoted','inclusive','exclusive'].includes(tax_mode)?tax_mode:'net_as_quoted'};
      if(!q.lines.length)q.lines=[{description:'',qty:1,rate:0,discount_pct:0}];
      delete q.totals; // Never inherit an older saved total.
      if(pending) q.totals={subtotal:0,discount:0,net:null,vat:null,total:0};
      else if(checkedOK){q.lines=checked.lines.map((x,i)=>({...actual[i],...x}));q.totals=checked.totals;}
      else q.totals=crmQuoteTotals(q);
      const lead=leadFor(get('lead'))||{};
      return {q,context:{lead,ownerName,language:language.value,previewPending:pending,previewQuantities:actual.map(x=>Number.isInteger(x.qty)&&x.qty>=1&&x.qty<=100000?x.qty:'')},pending,checked:checkedOK,catalog};
    }
    function paint(){
      if(!prepared||!active())return;
      prepared.draw(canvas,page);canvas.hidden=false;placeholder.hidden=true;
      canvas.setAttribute('aria-label',t('Quotation page ','หน้าใบเสนอราคา ')+(page+1)+' / '+prepared.pageCount);
      transcript.textContent=prepared.pageText(page);pageCount.textContent=(page+1)+' / '+prepared.pageCount;prev.disabled=page<=0;next.disabled=page>=prepared.pageCount-1;
      canvas.style.width=zoom.value==='fit'?'min(100%, 794px)':(794*Number(zoom.value)/100)+'px';
    }
    function turnPage(delta){if(!prepared)return;page=Math.max(0,Math.min(prepared.pageCount-1,page+delta));paint();sheet.scrollTop=0;}
    function fail(error){prepared=null;canvas.hidden=true;canvas.width=canvas.height=0;transcript.textContent='';placeholder.hidden=false;placeholder.textContent=t('Preview unavailable. Check the entered values.','ยังแสดงตัวอย่างไม่ได้ กรุณาตรวจข้อมูล');status.textContent=t('Preview unavailable: ','แสดงตัวอย่างไม่ได้: ')+(error?.message||'');pageCount.textContent='—';prev.disabled=next.disabled=true;}
    function schedule(){
      if(!active())return;const id=++generation;clearTimeout(timer);status.textContent=t('Updating unsaved preview…','กำลังอัปเดตตัวอย่างที่ยังไม่บันทึก…');preview.classList.add('aq-live-updating');
      timer=setTimeout(async()=>{
        if(!active()||id!==generation)return;
        try{const draft=fields();const result=await global.AQQuoteDocument.preparePreview(draft.q,draft.context);if(!active()||id!==generation)return;
          prepared=result;page=Math.min(page,result.pageCount-1);paint();
          status.textContent=draft.pending?(draft.catalog?t('Unsaved draft · Waiting for confirmed catalog prices. Amounts hidden.','ร่างยังไม่บันทึก · รอยืนยันราคาคลังสินค้า จึงยังไม่แสดงยอด'):t('Unsaved draft · Complete pricing fields. Amounts hidden.','ร่างยังไม่บันทึก · กรุณากรอกข้อมูลราคาให้ครบ ยังไม่แสดงยอด')):draft.checked?t('Unsaved draft · Server price check passed; save revalidates.','ร่างยังไม่บันทึก · ตรวจราคาแล้ว ระบบตรวจอีกครั้งเมื่อบันทึก'):t('Unsaved draft · Estimated totals; server validates on save.','ร่างยังไม่บันทึก · ยอดประมาณการ ระบบตรวจเมื่อบันทึก');
        }catch(e){if(active()&&id===generation)fail(e);}finally{if(active()&&id===generation)preview.classList.remove('aq-live-updating');}
      },70);
    }
    // Native validity must be able to focus a visible field on mobile.
    form.addEventListener('invalid',()=>setView('edit'),true);
    footer.querySelector('button[type=submit]')?.addEventListener('click',()=>{if(matchMedia('(max-width:900px)').matches)setView('edit');});
    form.addEventListener('input',schedule);form.addEventListener('change',e=>{if(e.target!==zoom)schedule();});form.addEventListener('aq-quote-pricing',schedule);
    zoom.addEventListener('change',paint);language.addEventListener('change',schedule);
    const observer=new MutationObserver(schedule);observer.observe(lines,{childList:true});
    function dispose(){if(destroyed)return;destroyed=true;generation++;clearTimeout(timer);observer.disconnect();prepared=null;canvas.width=canvas.height=0;transcript.textContent='';dialog.removeEventListener('close',closed);form.removeEventListener('input',schedule);form.removeEventListener('aq-quote-pricing',schedule);if(!dialog.open||form.isConnected)dialog.classList.remove('aq-quote-live-dialog','aq-quote-live-expanded');}
    function closed(){if(dialog.open&&form.isConnected)return;dispose();}
    dialog.addEventListener('close',closed);schedule();
  }
  global.AQQuoteLive=Object.freeze({attach});
})(window);
