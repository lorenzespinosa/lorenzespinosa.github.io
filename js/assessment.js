// Business automation assessment: one question per step, scored per workflow area, all in the browser.
// Nothing is sent anywhere unless WEBHOOK_URL is set (e.g. an n8n webhook) and the visitor chooses to send.
(function(){
  'use strict';
  const WEBHOOK_URL=''; // optional: https://<your-n8n>/webhook/assessment
  const SEND_TIMEOUT_MS=10000;
  const EMAIL='renzespinosa13@gmail.com';

  const root=document.getElementById('assess');
  if(!root)return;

  // Industry sets the nouns used in later questions and in the results.
  const IND=[
    ['Law firm or legal services',{rec:'matter',cust:'client',lead:'inquiry'}],
    ['Agency or professional services',{rec:'project',cust:'client',lead:'lead'}],
    ['Healthcare or clinic',{rec:'patient record',cust:'patient',lead:'inquiry'}],
    ['Real estate or property',{rec:'deal',cust:'client',lead:'lead'}],
    ['Trades or field services',{rec:'job',cust:'customer',lead:'request'}],
    ['E-commerce or retail',{rec:'order',cust:'customer',lead:'inquiry'}],
    ['Something else',{rec:'record',cust:'customer',lead:'lead'}]
  ];
  const noun=()=>IND[ans.industry===undefined?6:ans.industry][1];

  // Each option carries pain points (0 none, 3 high) for the area the question measures; null = not applicable, not scored.
  const NA=['Not applicable',null];
  const Q=[
    {id:'industry',area:null,q:'What kind of business is it?',opts:IND.map(i=>[i[0]])},
    {id:'size',area:null,q:'How many people are on the team?',opts:[['Just me',0],['2 to 5',0],['6 to 20',0],['21 or more',0]]},
    {id:'tools',area:null,multi:true,q:'Which tools do you use today?',hint:'Pick all that apply.',
      opts:[['Microsoft 365'],['Google Workspace'],['A CRM (HubSpot, Salesforce or similar)'],['Clio, Filevine or Lawmatics'],['Airtable'],['Quo (OpenPhone) or another business phone'],['Slack or Teams'],['Mostly spreadsheets and email'],['None of these','only'],['Other','only']]}, // 'only' = cannot be combined
    {id:'volume',area:null,q:()=>`About how many new ${noun().lead==='inquiry'?'inquiries':noun().lead+'s'} come in each week?`,opts:[['Fewer than 5',0],['5 to 20',1],['21 to 50',2],['More than 50',3]]},
    {id:'intake',area:'intake',q:()=>`How does a new ${noun().lead} get into your CRM or main system?`,
      opts:[['Someone types it in by hand',3],['A form creates part of it, staff finish the rest',2],['Mostly automatic, with some cleanup',1],['Fully automatic, checked for duplicates',0],NA]},
    {id:'speed',area:null, // informational only: elapsed reply time is not manual work, so it is not scored
      q:()=>`How quickly does a new ${noun().lead} usually get a first reply?`,
      opts:[['Within 15 minutes'],['Within a few hours'],['Same or next business day'],['It depends who sees it']]},
    {id:'stage',area:'stage',q:()=>`When a ${noun().rec} moves to its next step, how are the next tasks created?`,
      opts:[['From memory',3],['From a checklist, by hand',2],['From templates someone applies',1],['Automatically',0],NA]},
    {id:'comms',area:'comms',q:()=>`Are calls, texts and emails logged against the right ${noun().cust} or ${noun().rec}?`,
      opts:[['Rarely',3],['Sometimes, by hand',2],['Always, by hand',1],['Automatically',0],NA]},
    {id:'docs',area:'docs',q:()=>`How do you collect documents, forms or details from ${noun().cust}s?`,
      opts:[['Whoever remembers chases them',3],['Calendar reminders for staff',2],['Templates, sent by hand',1],['Automatic requests and reminders',0],NA]},
    {id:'report',area:'report',q:()=>`How do you see new ${noun().lead==='inquiry'?'inquiries':noun().lead+'s'}, open tasks and stuck ${noun().rec}s?`,
      opts:[['We don’t have one view',3],['A spreadsheet someone updates',2],['Built-in reports, run by hand',1],['A live dashboard',0],NA]},
    {id:'pain',area:null,q:'Which of these costs you the most right now?',
      opts:[['Leads slipping through','intake'],['Slow first replies','speed'],['Missed next steps','stage'],['Conversations not on file','comms'],['Chasing people for documents','docs'],['Not knowing what’s stuck','report']]}
  ];
  const Qi=id=>Q.find(q=>q.id===id);
  const txt=v=>typeof v==='function'?v():v;

  const AREAS={
    intake:{name:'Lead and request intake',hrs:[0,1,2.5,4],
      fix:t=>`Send web forms, calls and emails straight into ${t.sys} as a contact and ${t.w.rec}, with required fields checked and duplicates caught before saving.`},
    stage:{name:'Handoffs between steps',hrs:[0,1,2,3.5],
      fix:t=>`When a ${t.w.rec} moves to its next step in ${t.sys}, create the next tasks, deadlines and notifications for the people who own them${t.chat?', with an alert in your team chat':''}.`},
    comms:{name:'Call, text and email records',hrs:[0,.5,1.5,2.5],
      fix:t=>`Log every call, text and email against the matching ${t.w.cust} and ${t.w.rec} in ${t.sys}, so anyone can see the full history.`},
    docs:{name:'Collecting documents and details',hrs:[0,.5,1.5,3],
      fix:t=>`Send requests and follow-up reminders to ${t.w.cust}s on a schedule, file what comes back in the right place, and stop reminding as soon as it arrives.`},
    report:{name:'Reporting',hrs:[0,.5,1,2],
      fix:t=>`Pull new ${t.w.lead==='inquiry'?'inquiries':t.w.lead+'s'}, open tasks and stuck ${t.w.rec}s into one live view${t.airtable?' in Airtable':''}, refreshed automatically.`}
  };

  const ans={};
  let step=0;
  const body=root.querySelector('.as-body'),bar=root.querySelector('.as-bar i'),count=root.querySelector('.as-count');
  const back=root.querySelector('[data-back]'),next=root.querySelector('[data-next]'),live=root.querySelector('.as-live');

  function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

  function focusAndReveal(el){
    el.focus({preventScroll:true});
    if(typeof window==='undefined')return;
    const nav=document.querySelector('.site-nav');
    const navRect=nav?nav.getBoundingClientRect():null;
    document.documentElement.style.scrollPaddingTop=`${(navRect?navRect.height:0)+12}px`;
    const viewport=window.visualViewport;
    const visibleTop=viewport?viewport.offsetTop:0;
    const visibleBottom=visibleTop+(viewport?viewport.height:window.innerHeight);
    const revealTop=Math.max(visibleTop,navRect?navRect.bottom:visibleTop)+12;
    const r=el.getBoundingClientRect();
    const available=Math.max(0,visibleBottom-revealTop);
    if(r.top<revealTop||r.top>=visibleBottom||(r.height<=available&&r.bottom>visibleBottom)){
      el.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
    }
  }

  function render(){
    const q=Q[step];
    count.textContent=`Question ${step+1} of ${Q.length}`;
    bar.style.transform=`scaleX(${step/Q.length})`;
    const type=q.multi?'checkbox':'radio';
    const cur=ans[q.id];
    body.innerHTML=`<fieldset class="as-q"><legend><span class="as-qt">${esc(txt(q.q))}</span>${q.hint?`<span class="as-hint">${esc(q.hint)}</span>`:''}</legend>
      <div class="as-opts">${q.opts.map((o,i)=>{
        const on=q.multi?(cur||[]).includes(i):cur===i;
        return `<label class="as-opt"><input type="${type}" name="${q.id}" value="${i}"${on?' checked':''}><span>${esc(o[0])}</span></label>`;}).join('')}</div></fieldset>`;
    back.hidden=step===0;
    next.textContent=step===Q.length-1?'See my results':'Next';
    sync();
    body.querySelector('legend').setAttribute('tabindex','-1');
  }
  function sync(){
    const q=Q[step],v=ans[q.id];
    next.disabled=q.multi?!(v&&v.length):v===undefined;
  }
  body.addEventListener('change',e=>{
    const q=Q[step],i=+e.target.value;
    if(q.multi){
      const only=x=>q.opts[+x.value][1]==='only';
      if(e.target.checked)body.querySelectorAll('input').forEach(x=>{if(x!==e.target&&(only(x)||only(e.target)))x.checked=false;});
      ans[q.id]=[...body.querySelectorAll('input:checked')].map(x=>+x.value);
    }
    else ans[q.id]=i;
    sync();
  });
  next.addEventListener('click',()=>{
    if(next.disabled)return;
    if(step<Q.length-1){step++;render();focusAndReveal(body.querySelector('legend'));}
    else results();
  });
  back.addEventListener('click',()=>{if(step>0){step--;render();focusAndReveal(body.querySelector('legend'));}});

  function toolCtx(){
    const t=(ans.tools||[]).map(i=>Qi('tools').opts[i][0]);
    const has=n=>t.some(x=>x.startsWith(n));
    const sys=has('Clio')?'your case management system':has('A CRM')?'your CRM':has('Airtable')?'Airtable':'one shared system';
    return {list:t,sys,w:noun(),airtable:has('Airtable'),chat:has('Slack')};
  }

  function score(){
    const vol=Qi('volume').opts[ans.volume][1];       // 0..3
    const painArea=Qi('pain').opts[ans.pain][1];
    const points=k=>{const q=Q.find(x=>x.area===k);return q.opts[ans[q.id]][1];};
    const rows=Object.keys(AREAS).filter(k=>points(k)!==null).map(k=>{
      const p=points(k);
      let w=p;
      if(k==='intake')w+=p?vol*.5:0;                 // lead volume amplifies intake gaps
      if(k===painArea)w+=p?1:.5;                      // what they feel most
      // rough weekly staff hours tied up: intake scales with lead volume, the rest with team size
      const hrs=AREAS[k].hrs[p]*(k==='intake'?[.5,1,2,3][vol]:[.6,1,1.6,2.4][ans.size]);
      return {k,p,w,hrs};
    });
    rows.sort((a,b)=>b.w-a.w||b.hrs-a.hrs);
    const total=rows.reduce((s,r)=>s+r.p,0);
    if(!rows.length)return {rows,ready:null,hrs:null};
    const ready=Math.round(100-total/(rows.length*3)*100);
    const hrs=rows.reduce((s,r)=>s+r.hrs,0);
    return {rows,ready,hrs};
  }

  function band(n){
    if(n>=75)return ['Well automated','Check how exceptions are flagged and who follows up.'];
    if(n>=45)return ['Partly automated','Look for a handoff that still needs someone to move information or check progress.'];
    return ['Mostly manual','Start with one repeated task and check how often someone has to step in.'];
  }

  function results(){
    const t=toolCtx(),s=score(),scored=s.ready!==null;
    const [lbl,txt]=scored?band(s.ready):[
      'Not enough applicable answers to score',
      'Start over and answer for at least one workflow your team uses.'
    ];
    const guidance=lbl+'. '+txt;
    const top=s.rows.filter(r=>r.p>0).slice(0,3);
    const scope=`Based on ${s.rows.length} applicable workflow${s.rows.length===1?'':'s'}.`;
    const hrs=scored?(s.hrs<1?Number(s.hrs.toFixed(2)):Math.round(s.hrs)):null;
    const estimate=!scored?'':hrs===0?'0 staff hours a week':hrs<1
      ?`about ${Math.round(hrs*60)} minutes a week`
      :`about ${hrs} staff hour${hrs===1?'':'s'} a week`;
    bar.style.transform='scaleX(1)';
    count.textContent='Your results';
    root.querySelector('.as-nav').hidden=true;
    const summary=[
      'Automation assessment results',
      scored?`Score: ${s.ready}/100 (${lbl})\n${scope}`:guidance,
      `Industry: ${Qi('industry').opts[ans.industry][0]}`,
      `Team size: ${Qi('size').opts[ans.size][0]}`,
      `New leads per week: ${Qi('volume').opts[ans.volume][0]}`,
      `Tools: ${t.list.join(', ')||'not given'}`,
      `Biggest cost: ${Qi('pain').opts[ans.pain][0]}`,
      ...(scored?[`Estimated staff time on these steps: ${estimate}`]:[]),
      ...(top.length?['Top areas:']:[]),...top.map((r,i)=>`${i+1}. ${AREAS[r.k].name}`)
    ].join('\n');
    const mailBody=`Hi Lorenz,\n\nI took the automation assessment on your site.\n\n${summary}\n\nThe process I'd like to improve first: ${top[0]?AREAS[top[0].k].name:''}\nSystems/tools involved: ${t.list.join(', ')}\nTimeline:\n\nPlease keep this initial message general and leave out client names, matter details, or confidential information.\n`;
    const mail=`mailto:${EMAIL}?subject=${encodeURIComponent('Automation assessment: '+(scored?s.ready+'/100':guidance))}&body=${encodeURIComponent(mailBody)}`;

    // Recommendation text is escaped above; scores and band copy are local constants.
    body.innerHTML=`<div class="as-res">
      ${scored?`<div class="as-score"><span class="as-num">${s.ready}</span><span class="as-of">/100</span></div>`:''}
      <div><p class="as-band">${lbl}</p><p class="as-txt">${scored?scope+' ':''}${txt}</p></div>
    </div>
    ${scored?`<p class="as-hrs">Estimated staff time on these steps: <b>${estimate}</b>. This is a rough planning estimate from your answers, not a promise of savings.</p>`:''}
    <div class="as-cta">
      <a class="btn btn-primary" href="${mail}">Email my results to Lorenz</a>
      ${scored&&WEBHOOK_URL?'<button type="button" class="btn btn-ghost" data-send>Send without email</button>':''}
      <button type="button" class="btn btn-ghost" data-copy>Copy summary</button>
      <button type="button" class="btn btn-ghost" data-restart>Start over</button>
    </div>
    <div class="as-copy" hidden>
      <p class="as-copy-msg">Couldn’t copy automatically. Select the text below and copy it.</p>
      <textarea readonly rows="10" aria-label="Assessment summary"></textarea>
    </div>
    <p class="cta-micro">The email opens in your own mail app with your answers filled in, so you can edit it before sending. Nothing leaves this page until you send it.</p>
    ${!scored?'':top.length?`<h3 class="as-h">Where I'd start</h3><ol class="as-recs">${top.map(r=>`<li><b>${esc(AREAS[r.k].name)}</b><span>${esc(AREAS[r.k].fix(t))}</span></li>`).join('')}</ol>`
      :`<p class="as-txt">No obvious gaps from these answers. A review of your exceptions and failure handling is the usual next step.</p>`}`;
    live.textContent=scored?`Your score is ${s.ready} out of 100, ${lbl}. ${scope} Estimated staff time: ${estimate}.`:guidance;
    const h=body.querySelector('.as-res');h.setAttribute('tabindex','-1');focusAndReveal(h);
    const copy=body.querySelector('[data-copy]'),box=body.querySelector('.as-copy'),area=body.querySelector('.as-copy textarea');
    const copied=()=>{box.hidden=true;area.value='';copy.textContent='Copied';live.textContent='Summary copied';};
    // Older route: copy from a selected textarea. If that fails too, it stays on screen to copy by hand.
    const copyByHand=()=>{
      box.hidden=false;area.value=summary;area.focus();area.select();
      let ok=false;
      try{ok=document.execCommand('copy');}catch(_){ok=false;}
      if(ok){copied();copy.focus();}
      else{copy.textContent='Copy summary';live.textContent='Could not copy automatically. Select the summary text and copy it.';}
    };
    copy.addEventListener('click',async()=>{
      // A missing clipboard API throws here too, so both cases reach the fallback.
      try{await navigator.clipboard.writeText(summary);copied();}
      catch(_){copyByHand();}
    });
    body.querySelector('[data-restart]').addEventListener('click',()=>{
      for(const k in ans)delete ans[k];step=0;live.textContent='';root.querySelector('.as-nav').hidden=false;render();focusAndReveal(body.querySelector('legend'));
    });
    const send=body.querySelector('[data-send]');
    if(send)send.addEventListener('click',async()=>{
      send.disabled=true;send.textContent='Sending…';
      let abort,timer;
      try{
        abort=new AbortController();timer=setTimeout(()=>abort.abort(),SEND_TIMEOUT_MS);
        const r=await fetch(WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},signal:abort.signal,
          body:JSON.stringify({score:s.ready,industry:Qi('industry').opts[ans.industry][0],band:lbl,hours:hrs,size:Qi('size').opts[ans.size][0],volume:Qi('volume').opts[ans.volume][0],
            tools:t.list,pain:Qi('pain').opts[ans.pain][0],top:top.map(r=>AREAS[r.k].name),answers:ans})});
        if(!r.ok)throw 0;
        send.textContent='Sent';live.textContent='Results sent';
      }catch(_){
        send.disabled=false;send.textContent='Try again';live.textContent='Could not send. Use the email button instead.';
      }finally{
        if(timer!==undefined)clearTimeout(timer);
      }
    });
  }

  render();
})();
