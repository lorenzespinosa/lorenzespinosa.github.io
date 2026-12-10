// Law firm automation assessment: one question per step, scored per workflow area, all in the browser.
// Nothing is sent anywhere unless WEBHOOK_URL is set (e.g. an n8n webhook) and the visitor chooses to send.
(function(){
  'use strict';
  const WEBHOOK_URL=''; // optional: https://<your-n8n>/webhook/assessment
  const EMAIL='renzespinosa13@gmail.com';

  const root=document.getElementById('assess');
  if(!root)return;

  // Each option carries pain points (0 none, 3 high) for the area the question measures.
  const Q=[
    {id:'size',area:null,q:'How many people work at the firm?',opts:[['Just me',0],['2 to 5',0],['6 to 20',0],['21 or more',0]]},
    {id:'tools',area:null,multi:true,q:'Which tools does the firm use today?',hint:'Pick all that apply.',
      opts:[['Clio'],['Filevine'],['Lawmatics'],['Quo (OpenPhone)'],['Microsoft 365'],['Google Workspace'],['Airtable'],['Something else']]},
    {id:'volume',area:null,q:'About how many new inquiries come in each week?',opts:[['Fewer than 5',0],['5 to 20',1],['20 to 50',2],['More than 50',3]]},
    {id:'intake',area:'intake',q:'How does a new inquiry get into your case or CRM system?',
      opts:[['Someone types it in by hand',3],['A form creates part of it, staff finish the rest',2],['Mostly automatic, with some cleanup',1],['Fully automatic, checked for duplicates',0]]},
    {id:'speed',area:'speed',q:'How quickly does a new inquiry usually get a first reply?',
      opts:[['Within 15 minutes',0],['Within a few hours',1],['Same or next business day',2],['It depends who sees it',3]]},
    {id:'stage',area:'stage',q:'When a matter moves to its next stage, how are the next tasks created?',
      opts:[['From memory',3],['From a checklist, by hand',2],['From templates someone applies',1],['Automatically',0]]},
    {id:'comms',area:'comms',q:'Are calls and texts logged against the right contact or matter?',
      opts:[['Rarely',3],['Sometimes, by hand',2],['Always, by hand',1],['Automatically',0]]},
    {id:'docs',area:'docs',q:'How do clients get document requests and reminders?',
      opts:[['Whoever remembers sends them',3],['Calendar reminders for staff',2],['Templates, sent by hand',1],['On an automatic schedule',0]]},
    {id:'report',area:'report',q:'How do you see new leads, open tasks and stuck matters?',
      opts:[['We don’t have one view',3],['A spreadsheet someone updates',2],['Built-in reports, run by hand',1],['A live dashboard',0]]},
    {id:'pain',area:null,q:'Which of these costs the firm the most right now?',
      opts:[['Leads slipping through','intake'],['Slow first replies','speed'],['Missed next steps on matters','stage'],['Calls and texts not on file','comms'],['Chasing clients for documents','docs'],['Not knowing what’s stuck','report']]}
  ];

  const AREAS={
    intake:{name:'Client intake',hrs:[0,1,2.5,4],
      fix:t=>`Send web forms, calls and emails straight into ${t.crm} as a contact and matter, with required fields checked and duplicates caught before saving.`},
    speed:{name:'First reply to new inquiries',hrs:[0,.5,1.5,2.5],
      fix:t=>`Reply to every new inquiry within minutes${t.phone?' by text and email':' by email'}, and alert the right person, so no lead waits in one inbox.`},
    stage:{name:'Matter stage tasks',hrs:[0,1,2,3.5],
      fix:t=>`When a matter changes stage in ${t.cm}, create the next tasks, deadlines and notifications for the people who own them.`},
    comms:{name:'Call and text records',hrs:[0,.5,1.5,2.5],
      fix:t=>t.phone?`Log every Quo call, text and voicemail against the matching contact and matter in ${t.cm}.`:`Log calls and texts from your business phone against the matching contact and matter in ${t.cm}.`},
    docs:{name:'Document requests and reminders',hrs:[0,.5,1.5,3],
      fix:t=>`Send document requests and follow-up reminders to clients on a schedule, and stop them as soon as the file arrives.`},
    report:{name:'Reporting',hrs:[0,.5,1,2],
      fix:t=>`Pull new leads, open tasks and stuck matters into one live view${t.airtable?' in Airtable':''}, refreshed automatically.`}
  };

  const ans={};
  let step=0;
  const body=root.querySelector('.as-body'),bar=root.querySelector('.as-bar i'),count=root.querySelector('.as-count');
  const back=root.querySelector('[data-back]'),next=root.querySelector('[data-next]'),live=root.querySelector('.as-live');

  function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}

  function render(){
    const q=Q[step];
    count.textContent=`Question ${step+1} of ${Q.length}`;
    bar.style.width=((step)/Q.length*100)+'%';
    const type=q.multi?'checkbox':'radio';
    const cur=ans[q.id];
    body.innerHTML=`<fieldset class="as-q"><legend><span class="as-qt">${esc(q.q)}</span>${q.hint?`<span class="as-hint">${esc(q.hint)}</span>`:''}</legend>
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
    if(q.multi){ans[q.id]=[...body.querySelectorAll('input:checked')].map(x=>+x.value);}
    else ans[q.id]=i;
    sync();
  });
  next.addEventListener('click',()=>{
    if(next.disabled)return;
    if(step<Q.length-1){step++;render();body.querySelector('legend').focus();}
    else results();
  });
  back.addEventListener('click',()=>{if(step>0){step--;render();body.querySelector('legend').focus();}});

  function toolCtx(){
    const t=(ans.tools||[]).map(i=>Q[1].opts[i][0]);
    const has=n=>t.includes(n);
    const cm=has('Filevine')?'Filevine':has('Clio')?'Clio':'your case management system';
    const crm=has('Lawmatics')?'Lawmatics':cm;
    return {list:t,cm,crm,phone:has('Quo (OpenPhone)'),airtable:has('Airtable')};
  }

  function score(){
    const vol=Q[2].opts[ans.volume][1];       // 0..3
    const painArea=Q[9].opts[ans.pain][1];
    const rows=Object.keys(AREAS).map(k=>{
      const q=Q.find(x=>x.area===k),p=q.opts[ans[q.id]][1];
      let w=p;
      if(k==='intake'||k==='speed')w+=p?vol*.5:0;    // lead volume amplifies intake gaps
      if(k===painArea)w+=p?1:.5;                      // what they feel most
      // rough weekly staff hours tied up, scaled by lead volume for intake/speed
      let hrs=AREAS[k].hrs[p]*((k==='intake'||k==='speed')?[.5,1,2,3][vol]:1);
      const sizeMul=[.6,1,1.6,2.4][ans.size];
      if(k!=='intake'&&k!=='speed')hrs*=sizeMul;
      return {k,p,w,hrs};
    });
    rows.sort((a,b)=>b.w-a.w||b.hrs-a.hrs);
    const total=rows.reduce((s,r)=>s+r.p,0);          // 0..18
    const ready=Math.round(100-total/18*100);
    const hrs=rows.reduce((s,r)=>s+r.hrs,0);
    return {rows,ready,hrs};
  }

  function band(n){
    if(n>=75)return ['Well automated','Most of the routine work already runs itself. The gains now are in the edge cases and in reporting.'];
    if(n>=45)return ['Partly automated','Some handoffs run on their own, but staff still carry several steps by hand. One or two workflows would remove most of it.'];
    return ['Mostly manual','Much of the routine work depends on people remembering and retyping. That is where the fastest wins are.'];
  }

  function results(){
    const t=toolCtx(),s=score(),[lbl,txt]=band(s.ready);
    const top=s.rows.filter(r=>r.p>0).slice(0,3);
    const hrs=Math.max(0,Math.round(s.hrs));
    bar.style.width='100%';
    count.textContent='Your results';
    root.querySelector('.as-nav').hidden=true;
    const summary=[
      'Automation assessment results',
      `Score: ${s.ready}/100 (${lbl})`,
      `Firm size: ${Q[0].opts[ans.size][0]}`,
      `New inquiries per week: ${Q[2].opts[ans.volume][0]}`,
      `Tools: ${t.list.join(', ')||'not given'}`,
      `Biggest cost: ${Q[9].opts[ans.pain][0]}`,
      `Estimated staff time on these steps: about ${hrs} hours a week`,
      'Top areas:',...top.map((r,i)=>`${i+1}. ${AREAS[r.k].name}`)
    ].join('\n');
    const mailBody=`Hi Lorenz,\n\nI took the automation assessment on your site.\n\n${summary}\n\nThe process I'd like to improve first: ${top[0]?AREAS[top[0].k].name:''}\nSystems/tools involved: ${t.list.join(', ')}\nTimeline:\n\nPlease keep this initial message general and leave out client names, matter details, or confidential information.\n`;
    const mail=`mailto:${EMAIL}?subject=${encodeURIComponent('Automation assessment: '+s.ready+'/100')}&body=${encodeURIComponent(mailBody)}`;

    body.innerHTML=`<div class="as-res">
      <div class="as-score"><span class="as-num">${s.ready}</span><span class="as-of">/100</span></div>
      <div><p class="as-band">${lbl}</p><p class="as-txt">${txt}</p></div>
    </div>
    ${hrs?`<p class="as-hrs">These steps likely tie up <b>about ${hrs} staff hours a week</b>. This is a rough planning estimate from your answers, not a promise of savings.</p>`:''}
    ${top.length?`<h3 class="as-h">Where I'd start</h3><ol class="as-recs">${top.map(r=>`<li><b>${esc(AREAS[r.k].name)}</b><span>${esc(AREAS[r.k].fix(t))}</span></li>`).join('')}</ol>`
      :`<p class="as-txt">No obvious gaps from these answers. A review of your exceptions and failure handling is the usual next step.</p>`}
    <div class="as-cta">
      <a class="btn btn-primary" href="${mail}">Send me your results</a>
      ${WEBHOOK_URL?'<button type="button" class="btn btn-ghost" data-send>Send without email</button>':''}
      <button type="button" class="btn btn-ghost" data-copy>Copy summary</button>
      <button type="button" class="btn btn-ghost" data-restart>Start over</button>
    </div>
    <p class="cta-micro">The email opens in your own mail app with your answers filled in, so you can edit it before sending. Nothing leaves this page until you send it.</p>`;
    live.textContent=`Your score is ${s.ready} out of 100, ${lbl}.`;
    const h=body.querySelector('.as-res');h.setAttribute('tabindex','-1');h.focus();
    body.querySelector('[data-copy]').addEventListener('click',e=>{
      navigator.clipboard.writeText(summary).then(()=>{e.target.textContent='Copied';live.textContent='Summary copied';});
    });
    body.querySelector('[data-restart]').addEventListener('click',()=>{
      for(const k in ans)delete ans[k];step=0;root.querySelector('.as-nav').hidden=false;render();body.querySelector('legend').focus();
    });
    const send=body.querySelector('[data-send]');
    if(send)send.addEventListener('click',()=>{
      send.disabled=true;send.textContent='Sending…';
      fetch(WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({score:s.ready,band:lbl,hours:hrs,size:Q[0].opts[ans.size][0],volume:Q[2].opts[ans.volume][0],
          tools:t.list,pain:Q[9].opts[ans.pain][0],top:top.map(r=>AREAS[r.k].name),answers:ans})})
        .then(r=>{if(!r.ok)throw 0;send.textContent='Sent';live.textContent='Results sent';})
        .catch(()=>{send.disabled=false;send.textContent='Try again';live.textContent='Could not send. Use the email button instead.';});
    });
  }

  render();
})();
