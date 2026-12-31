'use strict';
const $=id=>document.getElementById(id), q=(s)=>Array.from(document.querySelectorAll(s));
const methods=['CASH','ONLINE TRANSFER','QR PAYMENT','CARD','OTHER'], types=['Full time','Ala Carte','Asrama'], modes=['Physical','Online'];
const PAGE=40, ROSTER_PAGE=100, HISTORY_PAGE=50, LOG_PAGE=100, INDIVIDUAL_SEARCH_PAGE=50;
let individualQuery='', individualOffset=0, nextFeePreview=null, intakePayPreview=null;
let stoppedRows=[], stoppedLoaded='';
let joinedRows=[], joinedLoaded='';
let client, me=null, email='', busy=false, currentView='monthly', rows=[], roster=[], report=null, monthLoaded='', rosterLoaded='', payPage=0, managePage=0, logOffset=0, histOffset=0, selected=null, editStudent=null, editAction='', reverseItem=null, reverseAction='', pending=null, pendingKey='';
const money=v=>'RM '+(Number(v??0)/100).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
const sum=(a,k)=>a.reduce((n,r)=>n+Number(r[k]??0),0);
function myMonth(){const p=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Kuala_Lumpur'}).formatToParts(new Date());return p.find(x=>x.type==='year').value+'-'+p.find(x=>x.type==='month').value;}
function nextMonth(){const [y,m]=myMonth().split('-').map(Number);return m===12?(y+1)+'-01':y+'-'+String(m+1).padStart(2,'0');}
function myDate(v){return v?new Date(v).toLocaleString('en-MY',{timeZone:'Asia/Kuala_Lumpur'}):'—';}
function period(v){if(!/^\d{4}-\d{2}$/.test(v)||v<'1900-01'||v>'2200-12')throw Error('Select valid month');return v+'-01';}
function monthLabel(v){return v?String(v).slice(0,7):'—';}
function sen(v,allowZero=true){const s=String(v).trim();if(!/^\d{1,7}(\.\d{1,2})?$/.test(s))throw Error('Enter a valid RM amount (maximum 2 decimal places)');const [w,d='']=s.split('.');const n=Number(w)*100+Number(d.padEnd(2,'0'));if(n>100000000||(!allowZero&&n===0))throw Error('Amount outside allowed range');return n;}
function el(tag,t,cls){const e=document.createElement(tag);if(t!==undefined&&t!==null)e.textContent=String(t);if(cls)e.className=cls;return e;}
function btn(t,fn,cls){const e=el('button',t,cls);e.type='button';e.addEventListener('click',fn);return e;}
function options(e,values){e.replaceChildren(...values.map(v=>{const o=el('option',v);o.value=v;return o;}));}
function badge(t){return el('span',t,'status '+({PAID:'paid',PARTIAL:'partial',UNPAID:'unpaid'}[t]||'neutral'));}
function table(id,headers,data){const head=el('thead'),tr=el('tr');headers.forEach(h=>tr.append(el('th',h)));head.append(tr);const body=el('tbody');for(const record of data){const r=el('tr');for(const v of record){const td=el('td');if(v instanceof Node)td.append(v);else td.textContent=v??'—';r.append(td);}body.append(r);}if(!data.length){const r=el('tr'),td=el('td','No records');td.colSpan=headers.length;r.append(td);body.append(r);}$(id).replaceChildren(head,body);}
function card(k,v){const d=el('div',null,'card');d.append(el('span',k),el('strong',v));return d;}
function cards(id,pairs){$(id).replaceChildren(...pairs.map(([k,v])=>card(k,v)));}
function group(title,pairs){const section=el('div');section.append(el('div',title,'overview-title'));const grid=el('div',null,'overview-grid');grid.append(...pairs.map(([k,v])=>card(k,v)));section.append(grid);return section;}
function message(t){$('msg').textContent=t||'';}
function err(e){return e?.message||String(e);}
function result(r){if(r.error)throw Error(r.error.message||'Request failed');return r.data;}
async function rpc(name,args={}){return result(await client.rpc('al_sham_'+name,args));}
async function task(fn,label='Loading…'){
 if(busy)return;busy=true;$('busyText').textContent=label;$('busy').hidden=false;
 const controls=q('button,input,select,textarea').filter(e=>!e.disabled);controls.forEach(e=>e.disabled=true);
 try{await fn();}catch(e){const t=err(e);message(t);if(!me)$('loginMsg').textContent=t;if(me&&/access denied|jwt expired|invalid jwt|session.*(missing|expired)/i.test(t)){await client.auth.signOut({scope:'local'}).catch(()=>{});clearUI();$('loginMsg').textContent='Access denied or session expired. Sign in again.';}}
 finally{busy=false;$('busy').hidden=true;controls.forEach(e=>e.disabled=false);obEnable();}
}
function clearUI(){resetCorrection();nextFeePreview=null;intakePayPreview=null;clearStopped();clearJoined();resetOpening();clearIndividualMatches();me=null;email='';rows=[];roster=[];report=null;monthLoaded='';rosterLoaded='';selected=null;editStudent=null;reverseItem=null;pending=null;pendingKey='';$('login').hidden=false;$('app').hidden=true;$('password').value='';$('who').textContent='';$('individualBody').hidden=true;$('studentEditor').hidden=true;$('paymentPanel').hidden=true;$('reversePanel').hidden=true;$('pending').hidden=true;for(const id of ['records','summary','breakdown','studentList','analytics','studentSummary','invoices','history','accounts','logTable','studentFields','enrollTable','feeTable','subjectTable','allocationPreview','splitInputs','intakeFeeSummary'])$(id).replaceChildren();for(const id of ['studentName','studentInfo','manageInfo','pendingInfo','billingNote','msg','intakeFeeStatus'])$(id).textContent='';for(const id of ['sid','search','manageSearch','oldPw','newPw','confirmPw','advanceAmount','note','received','refundAmount','reason','adminUid','adminUsername','adminName'])$(id).value='';$('billingNote').hidden=true;}
function show(view){if(!me)return;if(['admin','logs'].includes(view)&&me.role!=='SUPER ADMIN')throw Error('Access denied');currentView=view;q('.view').forEach(e=>e.hidden=e.id!==view);q('[data-view]').forEach(e=>e.classList.toggle('navactive',e.dataset.view===view));}
function closePanels(){if(!$('paymentPanel').hidden||!$('reversePanel').hidden||!$('studentEditor').hidden){if(!confirm('Close the open editor? Unsaved inputs will be discarded.'))return false;$('paymentPanel').hidden=$('reversePanel').hidden=$('studentEditor').hidden=true;resetOpening();}return true;}
function invalidate(){monthLoaded='';rosterLoaded='';clearStopped();clearJoined();}
async function listAll(name,args){const items=[];let offset=0,stats=null;while(true){const r=await rpc(name,{...args,p_offset:offset,p_limit:500});if(!Array.isArray(r.items))throw Error('Invalid list response');items.push(...r.items);stats=r.stats??stats;if(items.length>=Number(r.total)||!r.items.length)break;offset+=r.items.length;if(offset>50000)throw Error('Pilot list limit exceeded; add server-side search');}const unique=new Set(items.map(r=>r.id));if(unique.size!==items.length)throw Error('Roster changed during paging; refresh data');return {items,stats};}
function status(r){if(!r.billed)return r.active?'NOT BILLED':'INACTIVE';return Number(r.monthly_paid_sen)>=Number(r.monthly_billed_sen)?'PAID':Number(r.monthly_paid_sen)>0?'PARTIAL':'UNPAID';}
function relevant(r){return r.active||r.billed||Number(r.outstanding_sen)>0||Number(r.advance_sen)>0||Number(r.reg_billed_sen)>0;}
function setMonthFilters(future){
 const select=$('filter'),old=select.value;
 const values=future?['PAID','PARTIAL','UNPAID','NO FEE','REVIEW']:['PAID','PARTIAL','UNPAID','NOT BILLED','INACTIVE'];
 options(select,['',...values]);select.options[0].textContent='All statuses';select.value=values.includes(old)?old:'';
 $('prepare').hidden=future;
}
async function loadMonth(){
 $('month').max=nextMonth();
 const m=$('month').value,p=period(m),future=m>myMonth();if(m>nextMonth())throw Error('Only next calendar month can be previewed');
 monthLoaded='';rows=[];report=null;for(const id of ['summary','breakdown','records','payPage'])$(id).replaceChildren();$('billingNote').hidden=true;setMonthFilters(future);
 const t=performance.now();
 if(future){const [a,overview]=await Promise.all([listAll('future_dashboard_v611',{p_period:p}),rpc('financial_overview_v612',{p_period:p})]);rows=a.items;report={future:true,overview};}
 else{const [a,b,overview]=await Promise.all([listAll('portal_rows',{p_period:p}),rpc('finance_month',{p_period:p}),rpc('financial_overview_v612',{p_period:p})]);rows=a.items;report={...b,overview};}
 monthLoaded=m;payPage=0;renderDashboard();renderRows();message('Dashboard loaded in '+((performance.now()-t)/1000).toFixed(2)+'s');
}
function futureSummary(items){
 const active=items.filter(r=>r.active),valid=active.filter(r=>r.status!=='REVIEW'),count=x=>active.filter(r=>r.status===x).length;
 return {active:active.length,paid:count('PAID'),partial:count('PARTIAL'),unpaid:count('UNPAID'),noFee:count('NO FEE'),review:items.filter(r=>r.status==='REVIEW').length,
 expected:sum(valid,'fee_sen'),allocated:sum(valid,'paid_sen'),due:sum(valid,'due_sen')};
}
function renderFutureRows(){
 const q=$('search').value.trim().toLowerCase(),filter=$('filter').value,ty=$('type').value;
 const a=rows.filter(r=>(!q||(r.id+' '+r.name).toLowerCase().includes(q))&&(!filter||r.status===filter)&&(!ty||r.type===ty));
 payPage=Math.max(0,Math.min(payPage,Math.ceil(a.length/PAGE)-1));
 table('records',['Student ID','Student Name','Type','Mode','Monthly Fee','Paid','Outstanding','Status','Billing','Action'],a.slice(payPage*PAGE,(payPage+1)*PAGE).map(r=>[r.id,r.name,r.type,r.mode,r.fee_sen==null?'—':money(r.fee_sen),money(r.paid_sen),r.due_sen==null?'—':money(r.due_sen),badge(r.status),r.review_reason||(r.billed?'Invoice created':'Projected'),btn('Open / Pay',()=>task(async()=>{show('individual');$('sid').value=r.id;await openIndividual(r.id);},'Opening student…'),'gold')]));
 $('payPage').textContent=`${a.length?payPage*PAGE+1:0}–${Math.min(a.length,(payPage+1)*PAGE)} of ${a.length}`;
}
function checkedFinancialOverview(a,m){
 if(!a||String(a.period).slice(0,7)!==m)throw Error('Financial overview period mismatch. Refresh data.');
 const keys=['expected_full_sen','full_students','full_online','full_physical','reg_sen','expected_ala_carte_sen','grand_total_sen','paid_full_sen','unpaid_full_sen','fully_paid_students','unpaid_students','partial_students','no_fee_students','review_count','full_before_billing_floor'];
 const v={};for(const k of keys){if(a[k]===null||a[k]===undefined||!Number.isSafeInteger(Number(a[k]))||Number(a[k])<0)throw Error('Invalid financial overview: '+k);v[k]=Number(a[k]);}
 if(v.grand_total_sen!==v.expected_full_sen+v.reg_sen+v.expected_ala_carte_sen||v.expected_full_sen!==v.paid_full_sen+v.unpaid_full_sen||v.full_online+v.full_physical>v.full_students||v.fully_paid_students+v.unpaid_students+v.no_fee_students>v.full_students||v.partial_students>v.unpaid_students)throw Error('Financial overview totals do not reconcile. Refresh data.');
 return v;
}
function overviewCard(label,value,detail='',cls=''){const d=el('div',null,'finance-metric '+cls);d.append(el('span',label,'finance-label'),el('strong',value,'finance-value'));if(detail)d.append(el('small',detail,'finance-detail'));return d;}
function renderDashboard(){
 const v=checkedFinancialOverview(report?.overview,monthLoaded),future=report.future===true,notes=[];
 if(future)notes.push('Next month preview · Unbilled fees are projected; payments are actual invoice allocations.');
 else if(report.billing_complete_for_month!==true)notes.push('Billing incomplete: '+Number(report.missing_monthly_invoices??0)+' monthly and '+Number(report.missing_registration_invoices??0)+' registration invoices missing. Expected fees include eligible projections; actual payments reflect allocations. Prepare Current Billing if needed.');
 if(v.review_count)notes.push(v.review_count+' fee record(s) require review and are excluded from amounts.');
 if(v.no_fee_students)notes.push(v.no_fee_students+' Full Time student(s) with RM0 fee excluded from paid/unpaid counts.');
 if(v.full_before_billing_floor)notes.push(v.full_before_billing_floor+' active Full Time student(s) are before their billing floor; counted in headcount only.');
 if(v.full_online+v.full_physical!==v.full_students)notes.push('Learning mode not recorded for '+(v.full_students-v.full_online-v.full_physical)+' Full Time student(s).');
 $('billingNote').hidden=!notes.length;$('billingNote').textContent=notes.join(' ');
 const overview=el('section',null,'finance-panel');overview.append(el('h2','Financial Overview','finance-heading'));
 const totals=el('div',null,'finance-overview-grid');
 totals.append(overviewCard('Expected Monthly Fee',money(v.expected_full_sen),'Full Time only'),overviewCard('Expected Full Time Students',String(v.full_students),'Online '+v.full_online+' · Physical '+v.full_physical),overviewCard('Total Reg Fee',money(v.reg_sen),'One-time registration for this billing month'),overviewCard('Total Ala Carte',money(v.expected_ala_carte_sen),'Expected monthly fees'),overviewCard('Grand Total',money(v.grand_total_sen),'Full Time fees + registration + Ala Carte','finance-grand'));
 overview.append(totals);
 const payment=el('section',null,'finance-panel');payment.append(el('h2','Payment Overview · Full Time','finance-heading'));
 const pair=el('div',null,'finance-payment-grid');pair.append(overviewCard('Total Paid',money(v.paid_full_sen),v.fully_paid_students+' fully paid student(s)','finance-paid'),overviewCard('Total Unpaid',money(v.unpaid_full_sen),v.unpaid_students+' student(s) with outstanding fees','finance-unpaid'));
 payment.append(pair,el('p','Monthly fees only. Paid amount includes partial payments; unpaid amount is the remaining balance. Partial students count under Unpaid.','finance-footnote'));
 $('summary').replaceChildren(overview,payment);$('breakdown').replaceChildren();
}
function renderRows(){if(report?.future)return renderFutureRows();const s=$('search').value.trim().toLowerCase(),filter=$('filter').value,ty=$('type').value;const a=rows.filter(r=>relevant(r)&&(!s||(r.id+' '+r.name).toLowerCase().includes(s))&&(!filter||status(r)===filter)&&(!ty||r.type===ty));payPage=Math.max(0,Math.min(payPage,Math.ceil(a.length/PAGE)-1));table('records',['Student ID','Student Name','Age','Intake','Type','Mode','Monthly Fee','Allocated','Status','Reg. Allocated','Outstanding','Advance','Subjects','Action'],a.slice(payPage*PAGE,(payPage+1)*PAGE).map(r=>[r.id,r.name,r.age,monthLabel(r.intake),r.type,r.mode,r.active||r.billed?money(r.billed?r.monthly_billed_sen:r.expected_sen):'—',money(r.monthly_paid_sen),badge(status(r)),money(r.reg_paid_sen),money(r.outstanding_sen),r.advance_sen==null?'—':money(r.advance_sen),(r.subjects||[]).filter(Boolean).join(', '),btn('Open / Pay',()=>task(async()=>{show('individual');$('sid').value=r.id;await openIndividual(r.id);},'Opening student…'),'gold')]));$('payPage').textContent=`${a.length?payPage*PAGE+1:0}–${Math.min(a.length,(payPage+1)*PAGE)} of ${a.length}`;}
async function prepare(){if($('month').value>myMonth())throw Error('Prepare Current Billing is not available for the next month preview');if(pending)throw Error('Resolve unconfirmed transaction first');if(!confirm('Generate missing invoices and apply available credits for ALL students through the current month? Pilot data only. Existing invoices are not changed.'))return;let cursor=null,n=0;do{const r=await rpc('finance_prepare_batch',{p_after:cursor,p_limit:25});n+=r.processed;cursor=r.next_cursor;$('busyText').textContent='Prepared '+n+' students…';}while(cursor!==null);await loadMonth();message('Billing prepared for '+n+' students. '+$('msg').textContent);}
async function openIndividual(id){id=id.trim().toUpperCase();if(!id)throw Error('Student ID required');clearIndividualMatches();clearIndividualSelection();$('sid').value=id;const t=performance.now();const [student,balance]=await Promise.all([rpc('student_get',{p_student_id:id,p_period:period(myMonth())}),rpc('finance_get',{p_student_id:id})]);const h=await rpc('finance_history',{p_student_id:id,p_offset:0,p_limit:HISTORY_PAGE});if(student.id!==id)throw Error('Student identity mismatch. Search again.');selected={student,balance};histOffset=0;$('paymentPanel').hidden=$('reversePanel').hidden=true;$('studentName').textContent=student.name+' | '+student.id;$('studentInfo').textContent=[student.type,student.mode,student.status,'Intake '+monthLabel(student.intake)].join(' · ');$('individualBody').hidden=false;renderBalance();renderHistory(h);await refreshIntakeSummary();invalidate();message('Student opened in '+((performance.now()-t)/1000).toFixed(2)+'s (includes billing preparation).');}
// Individual Dashboard: authenticated roster search; never prepare billing for search results.
function clearIndividualMatches(){individualQuery='';individualOffset=0;$('individualMatches').hidden=true;$('individualMatchInfo').textContent='';$('individualMatchTable').replaceChildren();$('individualPrev').hidden=$('individualNext').hidden=true;}
function clearIndividualSelection(){nextFeePreview=null;intakePayPreview=null;selected=null;reverseItem=null;reverseAction='';histOffset=0;$('individualBody').hidden=$('paymentPanel').hidden=$('reversePanel').hidden=true;}
async function findIndividual(){const query=$('sid').value.trim();if(!query){message('Enter a student name or ID.');return;}if(!closePanels())return;clearIndividualSelection();clearIndividualMatches();individualQuery=query;await loadIndividualMatches(0,true);}
async function loadIndividualMatches(offset,allowExactId=false){
 const query=individualQuery;if(!query)return;
 $('individualMatches').hidden=true;$('individualMatchTable').replaceChildren();
 const r=await rpc('student_list',{p_period:period(myMonth()),p_query:query,p_offset:offset,p_limit:INDIVIDUAL_SEARCH_PAGE});
 if(!Array.isArray(r?.items)||!Number.isSafeInteger(Number(r.total))||Number(r.total)<0)throw Error('Invalid search response. Try again.');
 const total=Number(r.total);if(offset>0&&!r.items.length){return loadIndividualMatches(0);}
 individualOffset=offset;
 if(allowExactId&&total===1&&r.items.length===1&&String(r.items[0].id).toUpperCase()===query.toUpperCase()){await openIndividual(r.items[0].id);return;}
 table('individualMatchTable',['Student ID','Student Name','Type','Mode','Intake','Status','Action'],r.items.map(s=>[s.id,s.name,s.type,s.mode,monthLabel(s.intake),badge(s.status),btn('Open',()=>task(async()=>{if(!closePanels())return;await openIndividual(s.id);},'Opening student…'),'gold')]));
 $('individualMatchInfo').textContent=total?`${offset+1}–${offset+r.items.length} of ${total} matching students. Select the correct name and ID before recording a payment.`:'No matching students. Try a different name or ID.';
 $('individualPrev').hidden=offset===0;$('individualNext').hidden=offset+r.items.length>=total;
 $('individualMatches').hidden=false;message(total?'Select a student from the search results.':'No matching students.');
}
function renderBalance(){const future=monthLabel(selected.student.intake)>myMonth();$('recordPayment').hidden=future;$('recordNextPayment').hidden=future;$('recordIntakePayment').hidden=!future;$('intakeFees').hidden=!future;const b=selected.balance;cards('studentSummary',[['Total Billed',money(b.billed_sen)],['Allocated',money(b.allocated_sen)],['Previous Monthly Due',money(b.previous_outstanding_sen)],['Registration Due',money(b.registration_due_sen)],['Current Monthly Due',money(b.monthly_due_sen)],['Outstanding',money(b.outstanding_sen)],['Advance Credit',money(b.advance_sen)]]);table('invoices',['Month','Kind','Amount','Allocated','Due','Status'],(b.invoices||[]).map(i=>[monthLabel(i.month),i.kind,money(i.amount_sen),money(i.paid_sen),money(i.due_sen),badge(i.status)]));}
async function loadHistory(){if(!selected)return;const h=await rpc('finance_history',{p_student_id:selected.student.id,p_offset:histOffset,p_limit:HISTORY_PAGE});if(!h.items.length&&histOffset>0){histOffset=Math.max(0,histOffset-HISTORY_PAGE);return loadHistory();}renderHistory(h);}
function renderHistory(h){table('history',['Date received / recorded','Event','Amount','Method','Unused credit','Receipt','Note','Payment ID','Request ID','Action'],h.items.map(r=>{const a=el('div',null,'row-actions');if(me.role==='SUPER ADMIN'&&r.event_type==='RECEIPT'){a.append(btn('Void',()=>openReverse(r,'VOID'),'danger'));if(Number(r.unused_credit_sen)>0)a.append(btn('Refund',()=>openReverse(r,'REFUND')));}return [myDate(r.received_at||r.recorded_at),r.event_type,money(r.amount_sen),r.payment_method,r.unused_credit_sen==null?'—':money(r.unused_credit_sen),r.receipt_status||'—',r.note||'',r.id,r.request_id,a];}));$('historyPage').textContent=`${h.total?histOffset+1:0}–${Math.min(h.total,histOffset+HISTORY_PAGE)} of ${h.total}`;}
function splitDetails(){
 if(!selected)throw Error('Open student first');
 const allocations={};let monthly=0,reg=0;
 for(const input of q('#splitInputs input[data-invoice]')){
  const invoice=(selected.balance.invoices||[]).find(x=>x.id===input.dataset.invoice);
  if(!invoice)throw Error('Invoice changed. Reopen student.');
  const value=sen(input.value||'0');if(value>Number(invoice.due_sen))throw Error('Payment exceeds due for '+invoice.kind+' '+monthLabel(invoice.month));
  if(value){allocations[invoice.id]=value;if(invoice.kind==='REGISTRATION')reg+=value;else if(invoice.kind==='MONTHLY')monthly+=value;else throw Error('Invalid fee type');}
 }
 const advance=sen($('advanceAmount').value||'0'),out=Number(selected.balance.outstanding_sen),applied=reg+monthly,total=applied+advance;
 if(advance>0&&applied!==out)throw Error('Settle all outstanding invoices before recording advance credit.');
 if(total>100000000)throw Error('Total exceeds limit.');
 return {allocations,monthly,reg,advance,total,out:out-applied};
}
function previewPayment(){if(!selected)return;try{if(intakePayPreview){const n=intakePaymentDetails(false);cards('allocationPreview',[['Intake',monthLabel(n.period)],['Registration paid',money(n.reg)],['Monthly paid',money(n.monthly)],['Total received',money(n.reg+n.monthly)],['Registration remaining',money(n.regDue-n.reg)],['Monthly remaining',money(n.monthlyDue-n.monthly)]]);return;}if(nextFeePreview){if(Number(nextFeePreview.due_sen)===0){$('allocationPreview').replaceChildren(el('p','Next month fee is fully paid.','muted'));return;}if(!$('nextFeeAmount').value){$('allocationPreview').replaceChildren(el('p','Enter the actual amount received.','muted'));return;}const n=nextPaymentDetails();cards('allocationPreview',[['Target month',monthLabel(n.period)],['Total received',money(n.amount)],['Remaining target month due',money(n.due-n.amount)],['Current outstanding (unchanged)',money(selected.balance.outstanding_sen)]]);return;}const s=splitDetails();cards('allocationPreview',[['Registration Fee Paid',money(s.reg)],['Monthly Fee Paid',money(s.monthly)],['Advance Payment',money(s.advance)],['Total Received',money(s.total)],['Remaining Registration Due',money(Number(selected.balance.registration_due_sen)-s.reg)],['Remaining Monthly Due (all months)',money(Number(selected.balance.outstanding_sen)-Number(selected.balance.registration_due_sen)-s.monthly)],['Remaining Outstanding',money(s.out)]]);}catch(e){$('allocationPreview').replaceChildren(el('p',err(e),'muted'));}}
function renderSplitInputs(){
 const root=$('splitInputs');root.replaceChildren();const invoices=selected.balance.invoices||[];
 for(const [kind,title] of [['REGISTRATION','Registration Fee Payment (RM)'],['MONTHLY','Monthly Fee Payment (RM)']]){
  const section=el('div',null,'split-section');section.append(el('h3',title));const due=invoices.filter(i=>i.kind===kind&&Number(i.due_sen)>0).sort((a,b)=>String(b.month).localeCompare(String(a.month)));
  if(!due.length)section.append(el('p','No outstanding '+(kind==='REGISTRATION'?'registration':'monthly')+' fee.','muted'));
  for(const invoice of due){const line=el('div',null,'split-row'),label=el('label',(kind==='REGISTRATION'?'Registration':'Monthly fee · '+monthLabel(invoice.month))+' — Due '+money(invoice.due_sen)),input=el('input');input.type='number';input.min='0';input.max=(Number(invoice.due_sen)/100).toFixed(2);input.step='0.01';input.value='0';input.dataset.invoice=invoice.id;input.addEventListener('input',previewPayment);label.append(input);line.append(label,btn('Pay full',()=>{input.value=input.max;previewPayment();}));section.append(line);}
  root.append(section);
 }
 root.append(btn('Settle all outstanding',()=>{for(const i of q('#splitInputs input[data-invoice]'))i.value=i.max;previewPayment();},'gold'));
}
function openPay(){if(!selected||pending){message('Resolve unconfirmed transaction first.');return;}nextFeePreview=null;intakePayPreview=null;$('paymentTitle').textContent='Record Payment';$('advanceLabel').hidden=false; $('reversePanel').hidden=true;$('paymentPanel').hidden=false;$('paymentForm').reset();renderSplitInputs();previewPayment();$('paymentPanel').scrollIntoView({block:'nearest'});}
// Future intake projected fees are kept separate from current-month outstanding.
function checkIntakePreview(p,id,intake){
 if(!p||p.student_id!==id||p.period!==period(monthLabel(intake))||monthLabel(p.period)<=myMonth())throw Error('Future intake preview identity mismatch.');
 for(const k of ['registration','monthly']){
  const f=p[k];if(!f||!['fee_sen','paid_sen','due_sen'].every(x=>Number.isSafeInteger(f[x])&&f[x]>=0)||f.fee_sen-f.paid_sen!==f.due_sen)throw Error('Invalid intake fee preview.');
 }
 return p;
}
async function refreshIntakeSummary(){
 const st=selected?.student,root=$('intakeFees');
 if(!st||monthLabel(st.intake)<=myMonth()){root.hidden=true;return;}
 root.hidden=false;$('intakeFeeSummary').replaceChildren();$('intakeFeeStatus').textContent='Loading future intake fees…';
 try{const p=checkIntakePreview(await rpc('future_intake_preview_v614',{p_student_id:st.id}),st.id,st.intake);
  if(selected?.student!==st)return;
  cards('intakeFeeSummary',[['Registration Fee',money(p.registration.fee_sen)],['Registration Paid',money(p.registration.paid_sen)],['Registration Due',money(p.registration.due_sen)],['First Monthly Fee',money(p.monthly.fee_sen)],['Monthly Paid',money(p.monthly.paid_sen)],['Monthly Due',money(p.monthly.due_sen)]]);$('intakeFeeStatus').textContent='Intake '+monthLabel(p.period)+' · Separate from current-month outstanding.';
 }catch(e){if(selected?.student===st)$('intakeFeeStatus').textContent='Future intake fees unavailable: '+err(e);}
}
async function openIntakePay(){
 if(!selected||pending)throw Error('Open student and resolve unconfirmed transaction first.');
 if(!$('paymentPanel').hidden&&!confirm('Switch payment type and discard unsaved inputs?'))return;
 const st=selected.student,p=checkIntakePreview(await rpc('future_intake_preview_v614',{p_student_id:st.id}),st.id,st.intake);
 if(selected?.student!==st)throw Error('Student changed. Reopen.');
 nextFeePreview=null;intakePayPreview=p;
 $('paymentTitle').textContent='Future Intake Payment · '+monthLabel(p.period);
 $('reversePanel').hidden=true;$('paymentPanel').hidden=false;$('paymentForm').reset();$('advanceLabel').hidden=true;
 const root=$('splitInputs');root.replaceChildren();
 for(const [k,label,id] of [['registration','Registration fee','intakeRegAmount'],['monthly','First monthly fee · '+monthLabel(p.period),'intakeMonthlyAmount']]){
  const f=p[k],section=el('div',null,'split-section'),l=el('label','Actual amount received (RM)'),input=el('input');
  input.id=id;input.type='number';input.min='0';input.max=(f.due_sen/100).toFixed(2);input.step='0.01';input.value='0';input.readOnly=f.due_sen===0;input.addEventListener('input',previewPayment);l.append(input);
  section.append(el('h3',label),el('p','Fee '+money(f.fee_sen)+' | Paid '+money(f.paid_sen)+' | Due '+money(f.due_sen)),l);
  if(f.due_sen>0)section.append(btn('Pay full',()=>{input.value=input.max;previewPayment();}));
  root.append(section);
 }
 root.append(el('p','Enter only money actually received. Leave unpaid fees at zero. Payment is allocated to intake month; attendance enrollment is unchanged.','muted'));
 previewPayment();$('paymentPanel').scrollIntoView({block:'nearest'});
}
function intakePaymentDetails(requirePayment=true){
 const p=intakePayPreview;if(!selected||!p||p.student_id!==selected.student.id)throw Error('Reopen future intake payment.');
 const reg=sen($('intakeRegAmount').value||'0'),monthly=sen($('intakeMonthlyAmount').value||'0'),regDue=p.registration.due_sen,monthlyDue=p.monthly.due_sen;
 if(reg>regDue||monthly>monthlyDue||reg+monthly>100000000||(requirePayment&&!reg&&!monthly))throw Error('Enter actual amount received, within the outstanding fee.');
 return {period:p.period,reg,monthly,regDue,monthlyDue};
}
async function submitIntakePayment(){
 const n=intakePaymentDetails(),date=$('received').value?$('received').value+':00+08:00':null;
 if(date&&new Date(date)>new Date())throw Error('Receipt date cannot be in the future');
 if(!confirm('Record '+money(n.reg+n.monthly)+' for '+selected.student.name+' ('+selected.student.id+') intake '+monthLabel(n.period)+'? Registration '+money(n.reg)+', monthly '+money(n.monthly)+'. One official receipt will be queued.'))return;
 await beginPending('finance_receive_intake_v614',{p_student_id:selected.student.id,p_request_id:crypto.randomUUID(),p_period:n.period,p_reg_sen:n.reg,p_monthly_sen:n.monthly,p_expected_reg_due_sen:n.regDue,p_expected_monthly_due_sen:n.monthlyDue,p_method:$('method').value,p_received_at:date,p_note:$('note').value},selected.student.id);
}
async function openNextPay(){
 if(!selected||pending)throw Error('Open student and resolve unconfirmed transaction first.');
 if(!$('paymentPanel').hidden&&!confirm('Switch payment type and discard unsaved inputs?'))return;
 const id=selected.student.id;
 const p=await rpc('next_month_fee_preview_v610',{p_student_id:id});
 if(selected?.student.id!==id||p.student_id!==id||!/^\d{4}-\d{2}-01$/.test(p.period)||!Number.isSafeInteger(Number(p.due_sen))||Number(p.due_sen)<0)throw Error('Next month preview not confirmed.');
 intakePayPreview=null;nextFeePreview=p;$('paymentTitle').textContent='Next Month Fee · '+monthLabel(p.period);
 $('reversePanel').hidden=true;$('paymentPanel').hidden=false;$('paymentForm').reset();$('advanceLabel').hidden=true;
 const root=$('splitInputs');root.replaceChildren();
 const section=el('div',null,'split-section');section.append(el('h3','Monthly fee · '+monthLabel(p.period)),el('p','Billed '+money(p.fee_sen)+' | Paid '+money(p.paid_sen)+' | Due '+money(p.due_sen)));
 const label=el('label','Actual amount received (RM)'),input=el('input');input.id='nextFeeAmount';input.type='number';input.min='0.01';input.max=(Number(p.due_sen)/100).toFixed(2);input.step='0.01';input.value='';input.required=true;input.addEventListener('input',previewPayment);label.append(input);section.append(label,btn('Pay full',()=>{if(Number(p.due_sen)>0){input.value=input.max;previewPayment();}}),el('p','Payment goes only to this month. Earlier outstanding is unchanged.','muted'));root.append(section);previewPayment();$('paymentPanel').scrollIntoView({block:'nearest'});
}
function nextPaymentDetails(){
 if(!selected||!nextFeePreview||nextFeePreview.student_id!==selected.student.id)throw Error('Reopen next month fee.');
 const amount=sen($('nextFeeAmount').value,false),due=Number(nextFeePreview.due_sen);
 if(amount>due)throw Error('Amount exceeds next month outstanding.');
 return {amount,due,period:nextFeePreview.period};
}
async function submitNextPayment(){
 const s=nextPaymentDetails(),date=$('received').value?$('received').value+':00+08:00':null;
 if(date&&new Date(date)>new Date())throw Error('Receipt date cannot be in the future');
 if(!confirm('Record '+money(s.amount)+' for '+selected.student.name+' ('+selected.student.id+') MONTHLY FEE '+monthLabel(s.period)+'? Earlier outstanding will not change. One official receipt will be queued.'))return;
 await beginPending('finance_receive_next_v610',{p_student_id:selected.student.id,p_request_id:crypto.randomUUID(),p_period:s.period,p_amount_sen:s.amount,p_expected_due_sen:s.due,p_method:$('method').value,p_received_at:date,p_note:$('note').value},selected.student.id);
}
function openReverse(r,a){if(pending){message('Resolve unconfirmed transaction first.');return;}reverseItem=r;reverseAction=a;nextFeePreview=null;intakePayPreview=null;$('paymentPanel').hidden=true;$('reversePanel').hidden=false;$('reverseForm').reset();$('reverseTitle').textContent=a==='VOID'?'Void mistaken receipt':'Refund unused credit';$('reverseInfo').textContent=a==='VOID'?'Void full receipt only if it was recorded incorrectly; no cash is returned.':'Refund actual returned funds, up to '+money(r.unused_credit_sen)+' unused credit from this receipt.';$('refundAmountLabel').hidden=$('refundMethodLabel').hidden=a==='VOID';$('refundAmount').required=a==='REFUND';$('reversePanel').scrollIntoView({block:'nearest'});}
function updatePending(){ $('pending').hidden=!pending;$('pendingInfo').textContent=pending?`${pending.name} | Student ${pending.studentId} | Request ${pending.args.p_request_id} — verify history before discarding. Retry reuses the same request ID.`:'';}
function persistPending(p){if(p){sessionStorage.setItem(pendingKey,JSON.stringify(p));pending=p;}else{pending=null;try{sessionStorage.removeItem(pendingKey);}catch{} }updatePending();}
async function submitPending(){if(!pending)return;const p=pending,t=performance.now();let r;try{r=await rpc(p.name,p.args);}catch(e){throw Error('Request not confirmed. Retry same ID or reconcile history first. '+err(e));}const seconds=((performance.now()-t)/1000).toFixed(2);persistPending(null);$('paymentPanel').hidden=$('reversePanel').hidden=true;invalidate();if(p.name==='opening_balance_apply_v64'){resetOpening();$('studentEditor').hidden=true;editStudent=null;selected=null;$('individualBody').hidden=true;const note='Opening balance '+r.status+' | Historical credit '+money(r.credit_sen)+' | Current outstanding '+money(r.balance.outstanding_sen)+'. No new receipt.';try{if(currentView==='manage')await loadRoster();else if(currentView==='monthly')await loadMonth();}catch(e){message(note+' Refresh needed: '+err(e));return;}message(note);return;}const msg=`Transaction ${r.payment_id} ${r.duplicate?'already recorded':'committed'} in ${seconds}s.${p.name==='finance_receive_next_v610'?' Monthly fee '+monthLabel(p.args.p_period)+'.':p.name==='finance_receive_intake_v614'?' Future intake '+monthLabel(p.args.p_period)+'.':''} Receipt delivery is separate.`;nextFeePreview=null;intakePayPreview=null;message(msg);try{if(selected?.student.id===p.studentId){selected.balance=r.balance;renderBalance();histOffset=0;await loadHistory();await refreshIntakeSummary();}else if(currentView==='monthly'){await loadMonth();}}catch(e){message(msg+' Refresh needed: '+err(e));return;}message(msg);}
function beginPending(name,args,studentId){if(pending)throw Error('Resolve existing unconfirmed transaction first');persistPending({name,args,studentId});return submitPending();}
async function loadRoster(){const p=$('analyticsPeriod').value;rosterLoaded='';roster=[];for(const id of ['studentList','analytics','pageInfo'])$(id).replaceChildren();const r=await listAll('student_list',{p_period:period(p),p_query:''});roster=r.items;rosterLoaded=p;managePage=0;const s=r.stats||{};cards('analytics',[['Active',s.active??0],['New Intake',s.intake??0],['Stopped (last active month)',s.stopped??0],['Rejoined',s.rejoined??0],['Total Records',roster.length]]);renderRoster();}
function clearStopped(){
 stoppedRows=[];stoppedLoaded='';
 for(const id of ['stoppedTable','stoppedSummary','stoppedInfo'])$(id).replaceChildren();
 $('stoppedSearch').value='';
}
function stoppedMonthLabel(v){
 if(!/^\d{4}-\d{2}-01$/.test(String(v)))return '—';
 const [y,m]=v.split('-').map(Number);
 return new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,1)));
}
async function loadStopped(){
 const month=$('stoppedPeriod').value;
 const search=$('stoppedSearch').value;
 clearStopped();$('stoppedSearch').value=search;
 const requested=period(month);
 $('stoppedInfo').textContent='Loading stop records…';
 const session=me;
 try{
   const r=await rpc('student_stopped_v66',{p_period:requested});
   if(!session||me!==session)return;
   if(r?.period!==requested||!Array.isArray(r.items)||Number(r.total)!==r.items.length||r.items.some(x=>x.stopped_month!==requested))throw Error('Invalid stopped student report');
   stoppedRows=r.items;stoppedLoaded=month;
   cards('stoppedSummary',[['Total stopped',stoppedRows.length],['Stopped month',stoppedMonthLabel(requested)]]);
   renderStopped();
 }catch(e){if(me!==session)return;$('stoppedInfo').textContent='Unable to load report. Refresh Data to retry.';throw e;}
}
function renderStopped(){
 if(!stoppedLoaded)return;
 const search=$('stoppedSearch').value.trim().toLowerCase();
 const shown=stoppedRows.filter(r=>(r.id+' '+r.name).toLowerCase().includes(search));
 table('stoppedTable',['Student ID','Student Name','Last Active Month','Stopped Month','Stop Reason','Rejoin Month'],shown.map(r=>[
 r.id,r.name,stoppedMonthLabel(r.last_active_month),stoppedMonthLabel(r.stopped_month),r.reason||'—',stoppedMonthLabel(r.rejoin_month)
 ]));
 $('stoppedInfo').textContent=shown.length+' of '+stoppedRows.length+' stop records';
}
function clearJoined(){
 joinedRows=[];joinedLoaded='';
 for(const id of ['joinedTable','joinedSummary','joinedInfo'])$(id).replaceChildren();
 $('joinedSearch').value='';$('joinedType').value='';
}
async function loadJoined(){
 const month=$('joinedPeriod').value,search=$('joinedSearch').value,type=$('joinedType').value;
 clearJoined();$('joinedSearch').value=search;$('joinedType').value=type;
 const requested=period(month);
 $('joinedInfo').textContent='Loading join records…';
 const session=me;
 try{
   const r=await rpc('student_joined_v67',{p_period:requested});
   if(!session||me!==session)return;
   if(r?.period!==requested||!Array.isArray(r.items)||Number(r.total)!==r.items.length||
      r.items.some(x=>x.joined_month!==requested||!['NEW INTAKE','REJOINED'].includes(x.join_type))||
      Number(r.new_intake)!==r.items.filter(x=>x.join_type==='NEW INTAKE').length||
      Number(r.rejoined)!==r.items.filter(x=>x.join_type==='REJOINED').length)throw Error('Invalid joined student report');
   joinedRows=r.items;joinedLoaded=month;
   cards('joinedSummary',[['Total joins',joinedRows.length],['New intake',r.new_intake],['Rejoined',r.rejoined]]);
   renderJoined();
 }catch(e){if(me!==session)return;$('joinedInfo').textContent='Unable to load report. Refresh Data to retry.';throw e;}
}
function renderJoined(){
 if(!joinedLoaded)return;
 const search=$('joinedSearch').value.trim().toLowerCase(),type=$('joinedType').value;
 const shown=joinedRows.filter(r=>(r.id+' '+r.name).toLowerCase().includes(search)&&(!type||r.join_type===type));
 table('joinedTable',['Student ID','Student Name','Joined Month','Join Type','Original Intake','Current Type','Current Mode'],shown.map(r=>[
 r.id,r.name,stoppedMonthLabel(r.joined_month),badge(r.join_type),stoppedMonthLabel(r.intake_month),r.current_type||'—',r.current_mode||'—'
 ]));
 $('joinedInfo').textContent=shown.length+' of '+joinedRows.length+' join records';
}
function renderRoster(){const s=$('manageSearch').value.trim().toLowerCase();const a=roster.filter(r=>(r.id+' '+r.name).toLowerCase().includes(s));managePage=Math.max(0,Math.min(managePage,Math.ceil(a.length/ROSTER_PAGE)-1));table('studentList',['Student ID','Name','Type','Mode','Intake','Status','Action'],a.slice(managePage*ROSTER_PAGE,(managePage+1)*ROSTER_PAGE).map(r=>[r.id,r.name,r.type,r.mode,monthLabel(r.intake),badge(r.status),btn('Manage',()=>task(()=>openStudent(r.id)),'gold')]));$('pageInfo').textContent=`${a.length?managePage*ROSTER_PAGE+1:0}–${Math.min(a.length,(managePage+1)*ROSTER_PAGE)} of ${a.length}`;}
function field(id,label,type,value='',required=false,choices=null,attrs={}){const l=el('label',label),e=el(choices?'select':'input');e.id='f_'+id;if(choices)options(e,choices);else e.type=type;e.required=required;e.value=value??'';Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));l.append(e);$('studentFields').append(l);}
const SUBJECT_CHOICES=['English','Mathematics','Science','MathTrix','Sejarah','Transit','Reading','Bahasa Melayu'];
// Management's subject names use canonical uppercase values. Preserve the exact
// existing value when it is selected, including subjects outside the new list.
function subjectField(i,current){
 const previous=String(current??'');
 const normalized=previous.trim().toUpperCase();
 const l=el('label','Subject '+(i+1)),select=el('select');
 select.id='f_subject'+i;
 const blank=el('option','— No subject —');blank.value='';select.append(blank);
 for(const name of SUBJECT_CHOICES){
   const canonical=name.toUpperCase(),o=el('option',name==='Bahasa Melayu'?'B.Melayu':name);
   o.value=normalized===canonical?previous:canonical;
   select.append(o);
 }
 if(normalized&&!SUBJECT_CHOICES.some(name=>name.toUpperCase()===normalized)){
   const existing=el('option',previous+' (existing subject)');
   existing.value=previous;select.append(existing);
 }
 select.value=normalized?previous:'';
 l.append(select);$('studentFields').append(l);
}
function val(id){return $('f_'+id).value;}
async function openStudent(id){if(!$('studentEditor').hidden&&!confirm('Discard current editor changes?'))return;editStudent=await rpc('student_get',{p_student_id:id,p_period:period(myMonth())});renderEditor('edit');}
let correction=null;
function resetCorrection(){
 correction=null;
 $('intakeReview').hidden=true;
 $('intakeCards').replaceChildren();$('intakeRows').replaceChildren();
 $('intakeNotice').textContent='';
 $('studentSave').textContent=editAction==='correct'?'Preview correction':'Save';
}
function correctionFields(s){
 const first=s.fee_history.find(x=>monthLabel(x.effective_month)===monthLabel(s.intake));
 field('target','Correct intake month','month',monthLabel(s.intake),true,null,{min:'2026-12',max:'2200-12'});
 field('rate','Monthly fee from intake (RM)','number',first?.monthly_fee_sen==null?'':(Number(first.monthly_fee_sen)/100).toFixed(2),true,null,{min:0,max:1000000,step:'0.01'});
 field('reason','Reason for correction','text','',true,null,{maxlength:300});
 for(const id of ['target','rate','reason'])$('f_'+id).oninput=resetCorrection;
}
async function saveCorrection(){
 if(!editStudent||pending)throw Error('Select a student and resolve unconfirmed transactions first.');
 const s=editStudent;
 const params={p_student_id:s.id,p_stamp:s.stamp,p_target:period(val('target')),p_fee_sen:sen(val('rate')),p_reason:val('reason').trim()};
 if(!params.p_reason||!s.stamp)throw Error('Enter a reason and use a freshly opened student record.');
 const old=correction;
 if(old&&JSON.stringify(old.params)!==JSON.stringify(params)){resetCorrection();throw Error('Inputs changed. Preview again.');}
 if(old&&!confirm('Confirm correction for '+s.id+' · '+s.name+'?\nIntake '+monthLabel(s.intake)+' → '+monthLabel(params.p_target)+'\nMonthly fee '+money(params.p_fee_sen)+'\nBalance for listed invoices '+money(old.plan.after_due_sen)+'\nThis saves the changes and records your reason.'))return;
 let plan;
 try{
  plan=await rpc('correct_intake_v615',{...params,p_preview:old?.plan??null});
  if(plan?.student_id!==s.id||plan.target!==params.p_target||Number(plan.fee_sen)!==params.p_fee_sen||!Array.isArray(plan.items)||!Number.isSafeInteger(plan.after_due_sen)||(old?plan.status!=='UPDATED':!!plan.status))throw Error('Unexpected correction response.');
 }catch(ex){
  resetCorrection();
  const note=old?'Save not confirmed. Reopen the student and verify before retrying. ':'Preview unavailable. ';
  $('intakeNotice').textContent=note+err(ex);throw Error(note+err(ex));
 }
 if(!old){
  $('intakeHeading').textContent=s.id+' · '+s.name+' | '+monthLabel(plan.from)+' → '+monthLabel(plan.target);
  cards('intakeCards',[['Monthly rate',money(plan.old_fee_sen)+' → '+money(plan.fee_sen)],['Registration paid',money(plan.reg_paid_sen)],['Invoice balance before',money(plan.before_due_sen)],['Invoice balance after',money(plan.after_due_sen)]]);
  table('intakeRows',['Month','Invoice','Action','Before','After','Paid','Balance'],plan.items.map(x=>[x.action==='MOVE'?monthLabel(plan.from)+' → '+monthLabel(x.month):monthLabel(x.month),x.kind,x.action,money(x.before_sen),money(x.after_sen),money(x.paid_sen),money(x.due_sen)]));
  $('intakeInfo').textContent='The balance includes all listed invoices, including future charges. '+(plan.next_fee?'The next scheduled rate starts '+monthLabel(plan.next_fee)+'. ':'')+'REMOVE cancels an unpaid invoice. MOVE changes the registration billing month. Issued receipts retain their original details.';
  correction={params,plan};$('intakeReview').hidden=false;$('studentSave').textContent='Confirm correction';
  $('intakeReview').scrollIntoView({block:'nearest'});return;
 }
 resetCorrection();invalidate();clearIndividualSelection();$('studentEditor').hidden=true;editStudent=null;
 const note=s.id+' corrected · Intake '+monthLabel(plan.target)+' · Monthly '+money(plan.fee_sen)+' · Listed balance '+money(plan.after_due_sen)+'. Payments and receipts preserved.';
 try{await loadRoster()}catch(ex){message(note+' Refresh needed. '+err(ex));return}
 message(note);
}

function renderEditor(action){resetOpening();$('studentForm').hidden=false;editAction=action;resetCorrection();const add=action==='add',s=add?{}:editStudent;if(!add&&!s)throw Error('Select student');$('studentEditor').hidden=false;$('studentActions').hidden=add;$('studentFields').replaceChildren();$('editorTitle').textContent=({correct:'Correct Intake',add:'Add Student',edit:'Edit Profile',stop:'Stop Student',rejoin:'Rejoin Student',fee:'Change Monthly Fee',regfee:'Change Registration Fee',subjects:'Change Subjects'})[action];$('manageInfo').textContent=add?'Create a new student record.':`${s.id} | ${s.name} | ${s.status} | Intake ${monthLabel(s.intake)}`;
 if(add)field('id','Student ID','text','',true,null,{maxlength:40,pattern:'[A-Za-z0-9][A-Za-z0-9_\\-]{0,39}'});
 if(add||action==='edit'){field('name','Student name','text',s.name,true,null,{maxlength:160});field('age','Age in current year','number',s.age,true,null,{min:0,max:120,step:1});field('parent','Parent name','text',s.parent,false,null,{maxlength:160});field('contact','Parent contact','tel',s.contact,false,null,{maxlength:50});field('email','Parent email','email',s.email,false,null,{maxlength:200});field('type','Type','',s.type||types[0],true,types);field('mode','Learning mode','',s.mode||modes[0],true,modes);}
 if(action==='correct')correctionFields(s);
 else if(action!=='edit'&&action!=='regfee')field('period',add?'Intake month':action==='stop'?'Last active month':action==='rejoin'?'Rejoin month':'Effective month','month',myMonth(),true);
 if(add||action==='fee')field('fee','Monthly fee (RM)','number',s.monthly_fee_sen==null?'':Number(s.monthly_fee_sen)/100,true,null,{min:0,max:1000000,step:'0.01'});
 if(add)field('reg','Registration fee (RM)','number','0',true,null,{min:0,max:1000000,step:'0.01'});
 if(action==='regfee'){
   if(s.registration_fee_sen==null)throw Error('Registration fee unavailable; reopen student.');
   $('manageInfo').textContent+=' | Current registration fee '+money(s.registration_fee_sen);
   field('reg','New registration fee (RM)','number',(Number(s.registration_fee_sen)/100).toFixed(2),true,null,{min:0,max:1000000,step:'0.01'});
   field('reason','Adjustment reason','text','',true,null,{maxlength:300});
 }
 if(add||action==='subjects')for(let i=0;i<5;i++)subjectField(i,s.subjects?.[i]);
 if(action==='stop')field('reason','Stop reason','text','',false,null,{maxlength:300});
 $('actionHint').textContent=action==='correct'?'Review the intake month and initial rate before saving. This rate applies until the next scheduled change. Enter a reason, then preview all invoices.':action==='stop'?'Last active month is inclusive. The stopped dashboard lists the following month. Existing payment records may require financial review.':action==='fee'?'Fee changes use server-side reconciliation when V6.3 is installed. Existing payment and receipt records remain subject to financial integrity checks.':action==='regfee'?'Only the registration fee changes. Existing monthly fees, payments, allocations and receipts are preserved. New fee cannot be below the amount already allocated.':action==='rejoin'?'Original intake and ID are retained. No duplicate registration fee.':'Changes are committed to PostgreSQL with audit and sync queue.';
 $('studentHist').hidden=$('studentHistTitle').hidden=add;if(!add){table('enrollTable',['Start','Stop (inclusive)','Reason'],s.enrollments.map(x=>[monthLabel(x.start),monthLabel(x.stop),x.reason]));table('feeTable',['Effective','Monthly Fee'],s.fee_history.map(x=>[monthLabel(x.effective_month),money(x.monthly_fee_sen)]));table('subjectTable',['Effective','Subjects'],s.subject_history.map(x=>[monthLabel(x.effective_month),(x.subjects||[]).filter(Boolean).join(', ')]));}$('studentEditor').scrollIntoView({block:'nearest'});}
async function saveRegistrationFee(){
 if(!editStudent||pending)throw Error('Select a student and resolve any unconfirmed transaction first.');
 const s=editStudent,fee=sen(val('reg')),reason=val('reason').trim();
 if(!reason)throw Error('Enter the adjustment reason.');
 if(!confirm('Change registration fee for '+s.name+' ('+s.id+') from '+money(s.registration_fee_sen)+' to '+money(fee)+'? Existing payments and receipts will not change.'))return;
 const r=await rpc('registration_fee_adjust_v68',{p_student_id:s.id,p_new_fee_sen:fee,p_reason:reason,p_stamp:s.stamp});
 if(r?.student_id!==s.id||Number(r.registration_fee_sen)!==fee||!['UPDATED','NO_CHANGE'].includes(r.status))throw Error('Adjustment response not confirmed. Reopen student to verify before retrying.');
 invalidate();clearIndividualSelection();$('studentEditor').hidden=true;editStudent=null;
 const note='Registration fee '+(r.status==='UPDATED'?'updated':'unchanged')+' | Fee '+money(fee)+' | Allocated '+money(r.registration_paid_sen)+' | Registration balance '+money(r.registration_due_sen)+(r.invoice_exists?'':' (invoice not yet generated)')+'. No new payment or receipt.';
 try{await loadRoster();}catch(e){message(note+' Refresh needed: '+err(e));return;}
 message(note);
}
async function saveStudent(){if(editAction==='correct')return saveCorrection();if(editAction==='regfee')return saveRegistrationFee();const a=editAction,add=a==='add',d={};if(add||a==='edit')Object.assign(d,{name:val('name'),age:Number(val('age')),parent:val('parent'),contact:val('contact'),email:val('email'),type:val('type'),mode:val('mode')});if(a!=='edit')d.period=period(val('period'));if(add||a==='fee')d.fee_sen=sen(val('fee'));if(add)d.reg_sen=sen(val('reg'));if(add||a==='subjects')d.subjects=Array.from({length:5},(_,i)=>val('subject'+i));if(a==='stop')d.reason=val('reason');const id=add?val('id').trim().toUpperCase():editStudent.id;const t=performance.now();const s=await rpc('student_manage',{p_action:a,p_student_id:id,p_data:d,p_stamp:add?null:editStudent.stamp});const seconds=((performance.now()-t)/1000).toFixed(2);invalidate();$('studentEditor').hidden=true;editStudent=null;message('Student '+a+' committed in '+seconds+'s.');try{await loadRoster();}catch(e){message('Student '+a+' committed in '+seconds+'s. Refresh needed: '+err(e));return;}message('Student '+a+' committed in '+seconds+'s.');}
async function loadAdmins(){const a=await rpc('admin_list');table('accounts',['Username','Name','Email','Role','Status','Last Auth sign-in','Action'],a.map(r=>[r.username,r.display_name,r.email,r.role,badge(r.active?'ACTIVE':'DISABLED'),myDate(r.last_sign_in_at),r.role==='ADMIN'?btn(r.active?'Disable':'Enable',()=>task(async()=>{if(!confirm(`${r.active?'Disable':'Enable'} ${r.username}?`))return;await rpc('admin_status',{p_uid:r.user_id,p_active:!r.active});await loadAdmins();message('Admin status updated.');}),r.active?'danger':'gold'):'Protected']));}
async function loadLogs(){const a=await rpc('portal_logs',{p_offset:logOffset,p_limit:LOG_PAGE});if(!a.items.length&&logOffset>0){logOffset=Math.max(0,logOffset-LOG_PAGE);return loadLogs();}table('logTable',['Time (MY)','Actor','Action','Entity','Entity ID','Details'],a.items.map(r=>[myDate(r.recorded_at),r.actor,r.action,r.entity_type,r.entity_id,el('div',JSON.stringify(r.details),'detail')]));$('logPage').textContent=`${a.total?logOffset+1:0}–${Math.min(a.total,logOffset+LOG_PAGE)} of ${a.total}`;}
function form(id,fn){$(id).addEventListener('submit',e=>{e.preventDefault();task(fn);});}
function click(id,fn){$(id).addEventListener('click',()=>task(fn));}

let obPreview=null;
function resetOpening(){obPreview=null;$('openingPanel').hidden=true;$('obReview').hidden=true;$('obMetrics').replaceChildren();$('obBills').replaceChildren();$('obIdentity').textContent='';$('obEligibility').textContent='';$('obReason').value='';$('obConfirmed').checked=false;$('obApply').disabled=true;$('obTarget').value='0.00';}
function clearObReview(){obPreview=null;$('obReview').hidden=true;$('obReason').value='';$('obConfirmed').checked=false;$('obApply').disabled=true;}
function obEnable(){ $('obApply').disabled=!obPreview?.can_apply||!$('obConfirmed').checked||$('obReason').value.trim().length<10||!!pending; }
function openOpening(){resetCorrection();if(!editStudent||pending)throw Error('Select a student and resolve unconfirmed transactions first.');if(!confirm('Switch to Opening Balance? Unsaved profile edits will be discarded.'))return;resetOpening();$('studentForm').hidden=true;$('openingPanel').hidden=false;$('obIdentity').textContent=editStudent.id+' | '+editStudent.name+' | Intake '+monthLabel(editStudent.intake);$('openingPanel').scrollIntoView({block:'nearest'});}
async function previewOpening(){if(!editStudent||pending)throw Error('Select a student and resolve pending transactions first.');clearObReview();const id=editStudent.id,target=sen($('obTarget').value);const p=await rpc('opening_balance_preview_v64',{p_student_id:id,p_target_sen:target});if(p.student_id!==id||Number(p.target_sen)!==target)throw Error('Preview identity mismatch');obPreview=p;cards('obMetrics',[['Historical outstanding',money(p.historical_outstanding_sen)],['Historical balance after',money(p.target_sen)],['Legacy credit',money(p.credit_sen)],['Current outstanding after',money(p.after_outstanding_sen)],['Existing advance',money(p.advance_sen)],['New cash collection',money(0)]]);const m=new Map(p.plan.map(x=>[x.invoice_id,Number(x.credit_sen)]));table('obBills',['Month','Invoice','Billed','Already paid','Legacy credit','Remaining'],p.invoices.map(i=>{const c=m.get(i.id)||0;return [monthLabel(i.month),i.kind,money(i.amount_sen),money(i.paid_sen),money(c),money(Number(i.due_sen)-c)];}));$('obEligibility').textContent=p.already_adjusted?'Already adjusted. Contact Super Admin for corrections.':Number(p.advance_sen)>0?'Existing advance credit requires review.':Number(p.credit_sen)===0?'No adjustment required.':'Verify the proposed allocation before applying.';$('obReview').hidden=false;obEnable();message('Opening balance preview loaded. No records changed.');}
async function applyOpening(){const p=obPreview;if(!p?.can_apply||!editStudent||editStudent.id!==p.student_id||!$('obConfirmed').checked||pending)throw Error('A valid verified preview is required.');const reason=$('obReason').value.trim();if(reason.length<10||reason.length>500||sen($('obTarget').value)!==Number(p.target_sen))throw Error('Verify the remark and preview again.');if(!confirm('Apply '+money(p.credit_sen)+' historical credit to '+p.student_id+'? No new receipt will be issued.'))return;await beginPending('opening_balance_apply_v64',{p_student_id:p.student_id,p_target_sen:p.target_sen,p_preview_token:p.preview_token,p_reason:reason,p_request_id:crypto.randomUUID()},p.student_id);}
function installOpening(){click('openOpening',openOpening);$('obClose').onclick=()=>{renderEditor('edit');};$('obTarget').oninput=clearObReview;$('obReason').oninput=obEnable;$('obConfirmed').onchange=obEnable;form('obPreviewForm',previewOpening);form('obApplyForm',applyOpening);}

function install(){const c=window.AL_SHAM_CONFIG||{};if(!window.supabase?.createClient||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(c.url||'')||!c.key||c.key.includes('PASTE_')||c.key.startsWith('sb_secret_')){$('loginMsg').textContent='Set the project URL and publishable key in config.js. Never use a secret/service_role key. If already configured, check internet connection.';return;}
 // Legacy JWT keys are accepted only if the public role is anon.
 if(!c.key.startsWith('sb_publishable_')){try{const payload=JSON.parse(atob(c.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role!=='anon')throw Error();}catch{$('loginMsg').textContent='Only a publishable key or legacy anon key is allowed.';return;}}
 client=window.supabase.createClient(c.url,c.key,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
 client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')clearUI();});
 installOpening();$('joinedPeriod').value=myMonth();click('joinedRefresh',loadJoined);$('joinedPeriod').onchange=()=>task(loadJoined);$('joinedSearch').oninput=renderJoined;$('joinedType').onchange=renderJoined;$('stoppedPeriod').value=myMonth();click('stoppedRefresh',loadStopped);$('stoppedPeriod').onchange=()=>task(loadStopped);$('stoppedSearch').oninput=renderStopped;options($('method'),methods);options($('refundMethod'),methods);$('month').max=nextMonth();$('month').value=$('analyticsPeriod').value=myMonth();
 form('loginForm',async()=>{const t=performance.now();email=$('email').value.trim();result(await client.auth.signInWithPassword({email,password:$('password').value}));$('password').value='';let a;try{a=await rpc('me');if(a.length!==1)throw Error('No authorized active admin profile.');}catch(e){await client.auth.signOut({scope:'local'});throw e;}me=a[0];email=$('email').value.trim();pendingKey='al-sham-v6:'+c.url+':'+me.user_id;try{const s=sessionStorage.getItem(pendingKey);pending=s?JSON.parse(s):null;}catch{pending=null;}updatePending();$('login').hidden=true;$('app').hidden=false;$('loginMsg').textContent='';$('who').textContent=me.display_name+' | '+me.role;q('.super').forEach(x=>x.hidden=me.role!=='SUPER ADMIN');$('month').value=$('analyticsPeriod').value=myMonth();$('stoppedPeriod').value=myMonth();$('joinedPeriod').value=myMonth();show('monthly');const loginSeconds=((performance.now()-t)/1000).toFixed(2);try{await rpc('portal_login_log');}catch(e){message('Login audit not confirmed: '+err(e));}await loadMonth();message('Signed in '+loginSeconds+'s. '+$('msg').textContent);});
 q('[data-view]').forEach(e=>e.addEventListener('click',()=>task(async()=>{if(!closePanels())return;show(e.dataset.view);if(currentView==='monthly'&&monthLoaded!==$('month').value)await loadMonth();if(currentView==='manage'&&rosterLoaded!==$('analyticsPeriod').value)await loadRoster();if(currentView==='stopped')await loadStopped();if(currentView==='joined')await loadJoined();if(currentView==='admin')await loadAdmins();if(currentView==='logs'){logOffset=0;await loadLogs();}})));
 click('logout',async()=>{result(await client.auth.signOut({scope:'local'}));clearUI();});
 click('refresh',loadMonth);$('month').onchange=()=>task(loadMonth);click('prepare',prepare);['search','filter','type'].forEach(id=>$(id).addEventListener(id==='search'?'input':'change',()=>{payPage=0;renderRows();}));$('payPrev').onclick=()=>{payPage--;renderRows();};$('payNext').onclick=()=>{payPage++;renderRows();};
 form('findForm',findIndividual);$('sid').addEventListener('input',()=>{clearIndividualMatches();if($('paymentPanel').hidden&&$('reversePanel').hidden)clearIndividualSelection();});click('individualPrev',()=>loadIndividualMatches(Math.max(0,individualOffset-INDIVIDUAL_SEARCH_PAGE)));click('individualNext',()=>loadIndividualMatches(individualOffset+INDIVIDUAL_SEARCH_PAGE));$('recordPayment').onclick=openPay;click('recordNextPayment',openNextPay);click('recordIntakePayment',openIntakePay);$('cancelPay').onclick=()=>{$('paymentPanel').hidden=true;nextFeePreview=null;intakePayPreview=null;};$('cancelReverse').onclick=()=>$('reversePanel').hidden=true;$('advanceAmount').oninput=previewPayment;
 form('paymentForm',async()=>{if(intakePayPreview)return submitIntakePayment();if(nextFeePreview)return submitNextPayment();if(!selected)throw Error('Open student first');const s=splitDetails(),date=$('received').value?$('received').value+':00+08:00':null;if(!s.total)throw Error('Enter actual payment received.');if(date&&new Date(date)>new Date())throw Error('Receipt date cannot be in the future');if(!confirm('Record '+money(s.total)+' for '+selected.student.name+' ('+selected.student.id+')?\nRegistration: '+money(s.reg)+'\nMonthly: '+money(s.monthly)+'\nAdvance: '+money(s.advance)+'\nOne official receipt will be queued.'))return;await beginPending('finance_receive_explicit',{p_student_id:selected.student.id,p_request_id:crypto.randomUUID(),p_allocations:s.allocations,p_advance_sen:s.advance,p_method:$('method').value,p_received_at:date,p_note:$('note').value},selected.student.id);});
 form('reverseForm',async()=>{if(me.role!=='SUPER ADMIN'||!reverseItem||!selected)throw Error('Access denied');const reason=$('reason').value.trim();if(!reason)throw Error('Reason required');const isRefund=reverseAction==='REFUND',amount=isRefund?sen($('refundAmount').value,false):null;if(isRefund&&amount>Number(reverseItem.unused_credit_sen))throw Error('Refund exceeds unused credit');if(!confirm(isRefund?'Confirm actual money has been returned?':'Confirm this is a mistaken receipt, not a cash refund?'))return;await beginPending('finance_reverse',{p_payment_id:reverseItem.id,p_request_id:crypto.randomUUID(),p_action:reverseAction,p_reason:reason,p_amount_sen:amount,p_method:isRefund?$('refundMethod').value:null},selected.student.id);});
 click('retry',submitPending);$('discardPending').onclick=()=>{if(confirm('Only discard after verifying transaction history and confirming this request is not needed. Discard locally?'))persistPending(null);};click('historyPrev',async()=>{histOffset=Math.max(0,histOffset-HISTORY_PAGE);await loadHistory();});click('historyNext',async()=>{histOffset+=HISTORY_PAGE;await loadHistory();});
 click('manageRefresh',loadRoster);$('analyticsPeriod').onchange=()=>task(loadRoster);$('manageSearch').oninput=()=>{managePage=0;renderRoster();};$('prevPage').onclick=()=>{managePage--;renderRoster();};$('nextPage').onclick=()=>{managePage++;renderRoster();};$('addBtn').onclick=()=>{if(closePanels()){editStudent=null;renderEditor('add');}};$('cancelStudent').onclick=()=>{resetCorrection();$('studentEditor').hidden=true;editStudent=null;resetOpening();};q('[data-action]').forEach(e=>e.onclick=()=>{if(confirm('Switch student action? Unsaved inputs will be discarded.'))renderEditor(e.dataset.action);});form('studentForm',saveStudent);
 click('adminRefresh',loadAdmins);form('adminForm',async()=>{await rpc('admin_link',{p_uid:$('adminUid').value.trim(),p_username:$('adminUsername').value.trim(),p_name:$('adminName').value.trim()});$('adminForm').reset();await loadAdmins();message('Admin linked.');});click('logsRefresh',async()=>{logOffset=0;await loadLogs();});click('logPrev',async()=>{logOffset=Math.max(0,logOffset-LOG_PAGE);await loadLogs();});click('logNext',async()=>{logOffset+=LOG_PAGE;await loadLogs();});
 form('pwForm',async()=>{const p=$('newPw').value;if(p.length<12||p!==$('confirmPw').value)throw Error('Passwords must match and have at least 12 characters');result(await client.auth.signInWithPassword({email,password:$('oldPw').value}));result(await client.auth.updateUser({password:p}));$('pwForm').reset();message('Password changed. Sign in again.');await client.auth.signOut({scope:'local'});clearUI();$('loginMsg').textContent='Password changed. Sign in again.';});
}
q('[data-eye]').forEach(b=>b.onclick=()=>{const e=$(b.dataset.eye);e.type=e.type==='password'?'text':'password';b.textContent=e.type==='password'?'Show':'Hide';});
install();

let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('installApp').hidden=false;});$('installApp').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$('installApp').hidden=true;}};window.addEventListener('appinstalled',()=>{$('installApp').hidden=true;installPrompt=null;});if('serviceWorker' in navigator)window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(e=>console.warn('PWA registration failed',e));});
