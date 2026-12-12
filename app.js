(() => {
  'use strict';
  const D=window.UikGameData,E=window.UikEngine,KEY='uik-counter-v7',main=document.querySelector('#main'),dialog=document.querySelector('#detail-dialog');
  const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let state=null,search='',compare='',drag=null,suppressClick=false,entering=false,lastOpener=null,renderedVisitor=null;
  try {state=E.restore(JSON.parse(localStorage.getItem(KEY)),D.visitors);}catch{$('#storage-warning').hidden=false;}

  search=state?.searchText||'';
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{$('#storage-warning').hidden=false;}}
  function announce(text){$('#announcer').textContent=text;}
  const icons={arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',book:'<path d="M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zM12 6v15"/>',check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',move:'<path d="M12 2v20M2 12h20m-13-7 3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',zoom:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6M10 7v6"/>'};
  const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[n]||''}</svg>`;
  const btn=(action,label,cls='secondary',extra='')=>`<button class="button ${cls}" data-action="${action}" ${extra}>${label}</button>`;
  const has=e=>state?.events.includes(e);
  const visitor=()=>D.visitors[state.index];
  function sprite(index,label='',cls=''){
    const regional=index>=8, cell=regional?index-8:index;
    return `<span class="sprite ${regional?'regional-sprite':''} ${cls}" style="--col:${cell%4};--row:${Math.floor(cell/4)}" ${label?`role="img" aria-label="${esc(label)}"`:'aria-hidden="true"'}></span>`;
  }
  function go(hash){if(location.hash===hash)render();else location.hash=hash;}
  function transition(action,value){const before=state;state=E.act(state,visitor(),action,value);if(before===state)return;save();renderShift();const last=state.messages.at(-1);if(last)announce(last.text);if(state.phase==='departed'){announce('Приём завершён. Решение сохранено.');window.scrollTo({top:0,behavior:'instant'});$('#next-visitor')?.focus({preventScroll:true});}}
  function home(){
    const active=state&&state.phase!=='complete';
    main.innerHTML=`<section class="welcome"><div class="welcome-copy"><h1>Интерактивный тренажёр УИК</h1><p class="lead">Вы — член участковой избирательной комиссии. За время работы к Вам обратятся 10 избирателей. С учётом их конкретных ситуаций Вы должны принять решение о выдаче избирательного бюллетеня.</p><div class="welcome-actions">${btn(active?'resume':'start',active?'Продолжить игру':`Играть ${icon('arrow')}`,'primary')}${state?btn('restart','Новая игра'):''}${state?.phase==='complete'?btn('results','Посмотреть разбор'):''}</div><p class="quiet">Без таймера. Правильные варианты ответов разбираются после завершения игры.</p></div><div class="welcome-scene"><img src="assets/counter-room.png" alt="Светлый избирательный участок" class="room-image">${sprite(D.visitors[0].sprite,'Первый избиратель','welcome-person')}<span class="welcome-speech">Здравствуйте!</span><div class="welcome-desk"></div></div></section><section class="how"><h2>Рабочий стол оживает</h2><ol><li><b>Получите документ</b><span>Он появится на столе после вашей просьбы. Откройте и рассмотрите его.</span></li><li><b>Сверьте данные и поговорите</b><span>Найдите избирателя в списке. Задайте вопросы и ответьте на его обращение.</span></li><li><b>Выдайте бюллетень или откажите</b><span>Подписи ставятся в списке. Передайте документы кнопкой или перетаскиванием.</span></li></ol></section><p class="prototype-note">Учебная игра. Все люди, адреса и документы вымышлены. Образцы похожи по устройству на документы, но не являются их копиями.</p>`;
  }
  function paperNames(){return {register:'Список избирателей',document:visitor().document.title,helper:'Паспорт помощника',ballot:'Новый бюллетень'};}
  function available(){if(!state||state.phase!=='serving')return [];return ['register',...(has('request')&&!has('document-returned')&&(!has('cancel-spoiled')||state.intent==='decline')?['document']:[]),...(has('helper')&&!has('helper-returned')?['helper']:[]),...(state.intent==='issue'&&!has('ballot-given')?['ballot']:[])];}
  function field(label,value,key=''){return `<div class="doc-field ${compare===key&&key?'comparing':''}"><span>${label}</span><b>${esc(value)}</b></div>`;}
  function docBody(d,zoom=false){
    if(d.kind==='receipt')return `<div class="record-sheet evidence-sheet"><small>МФЦ · учебный образец</small><h3>Расписка о приёме документов</h3>${field('Заявитель',d.name)}${field('Услуга','Замена паспорта')}${field('Номер заявления',d.number)}${field('Принято',d.issued)}${d.residence?field('Сведения об избирателе',d.residence):''}<p>Документы приняты для передачи в подразделение МВД.</p>${btn('second-document','Рассмотреть загранпаспорт','secondary')}</div>`;
    if(d.kind==='spoiled')return `<div class="spoiled-sheet"><div class="folded-ballot"><span>Учебный бюллетень</span><h3>Возвращён для замены</h3><p>Содержание выбора скрыто.</p><span class="fold-line"></span></div><section class="paper-procedure spoiled-actions" aria-label="Оформление испорченного бюллетеня">${procedure('spoiled-note','Сделать запись и подписать','Запись и подпись члена УИК есть')}${procedure('secretary-sign','Передать секретарю на подпись','Секретарь подписал',!has('spoiled-note')?'disabled':'')}${procedure('cancel-spoiled','Погасить бюллетень','Испорченный бюллетень погашен',!has('secretary-sign')?'disabled':'')}</section></div>`;
    return `<div class="identity ${d.kind}"><div class="identity-top"><strong>${esc(d.title)}</strong><span>УЧЕБНЫЙ ОБРАЗЕЦ</span></div><div class="identity-pages"><div class="photo-column"><div class="doc-photo">${sprite(d.portrait,'Фото владельца учебного документа')}</div><span>Личная подпись</span><b class="sample-sign">${esc(d.name.split(' ')[0])}</b></div><div class="identity-fields">${field('Фамилия, имя, отчество',d.name,'name')}${field('Дата рождения',d.birth,'birth')}${d.nationality?field('Гражданство',d.nationality):''}${field('Реквизиты',d.number)}${field('Дата выдачи',d.issued)}${d.expires?field('Действует до',d.expires,'expires'):''}${d.category?field('Категория',d.category):''}</div></div><div class="identity-bottom">${field('Кем выдан',d.authority)}<span>Ярославская область · вымышленные данные · не документ</span></div></div>`;
  }
  function procedure(id,label,done,extra=''){
    const key=['record','voter-sign','member-sign','replacement-note','helper-record'].includes(id)?id+':'+state.selectedVoter:id;
    return `<button class="paper-action ${has(key)?'completed':''}" data-action="procedure" data-id="${id}" ${has(key)?'disabled':''} ${extra}>${has(key)?icon('check'):icon('file')}<span>${has(key)?done:label}</span></button>`;
  }
  function registerRows(){return E.registerRows(state);}
  function registerBooks(){
    return `<div class="register-books" role="group" aria-label="Книга списка">${Object.entries(D.books).map(([id,label])=>`<button data-action="book" data-id="${id}" aria-pressed="${(state.book||'main')===id}">${label}</button>`).join('')}</div>`;
  }
  function commissionPanel(query){
    const v=visitor(), report=E.dossier(v,state.edition);
    if(!has('request')||!report)return '';
    const surname=v.document.name.split(' ')[0].toLocaleLowerCase('ru');
    if(!query.includes(surname))return '';
    if(v.review==='chosen' && !has('case:decision') && state.book!=='location')return `<div class="list-notice"><p>Проверьте список избирателей, голосующих по месту нахождения.</p>${btn('book','Открыть список по месту нахождения','secondary','data-id="location"')}</div>`;
    if(v.review==='home'&&!has('case:registry')&&state.book!=='main')return `<div class="list-notice"><p>Сначала проверьте вычеркнутую запись в основном списке.</p>${btn('book','Открыть основной список','secondary','data-id="main"')}</div>`;
    const done=report.steps.filter(step=>has('case:'+step.id));
    const next=report.steps[done.length];
    return `<section class="commission-note"><h3>Обращение в УИК</h3><p>${esc(v.document.name)}</p>${done.map(step=>`<div class="case-reply"><b>${esc(step.label)}</b><p>${esc(step.text)}</p></div>`).join('')}${next?btn('case-step',esc(next.label),'secondary',`data-id="${next.id}"`):''}</section>`;
  }
  function recordBody(){
    const v=visitor(),r=registerRows().find(r=>r.id===state.selectedVoter);
    if(!r)return `${registerBooks()}<form id="voter-search"><label for="surname">Найти избирателя по фамилии</label><div><input id="surname" name="surname" placeholder="Введите фамилию" autocomplete="off" value="${esc(search)}"><button type="submit" class="search-button">Найти</button></div></form><div id="voter-matches">${voterMatches()}</div>`;
    const ready=has('request')?'':'disabled';
    return `<div class="record-sheet"><button class="text-button" data-action="search-again">К поиску в списке</button><p class="record-book-label">${esc(D.books[r.book])}</p>${field('Фамилия, имя, отчество',r.name,'name')}<div class="record-person">${field('Дата рождения',r.birth,'birth')}${field(r.noResidence?'Место жительства':'Адрес',r.noResidence?'Регистрации нет':r.address)}</div>
    ${r.note?`<div class="list-notice"><b>Особые отметки</b><p>${esc(r.note)}</p>${r.id===v.id&&v.certificate?btn('inspect-stay',has('certificate')?'Посмотреть свидетельство ещё раз':'Запросить свидетельство','secondary'):''}</div>`:''}
    ${r.received?'<p class="receipt-status">Бюллетень уже получен. Реквизиты и обе подписи есть.</p>':''}
    <div class="record-entry"><span>Реквизиты документа</span>${has('record:'+r.id)?`<b>${esc(v.document.number)}</b>`:r.received?'<b>Заполнены при первой выдаче</b>':procedure('record','Внести реквизиты документа','Реквизиты внесены',ready)}</div>
    <div class="record-entry"><span>Подпись избирателя</span>${has('voter-sign:'+r.id)?`<b class="written-sign">${esc(r.name.split(' ')[0])}</b>`:r.received?'<b class="written-sign">Подпись есть</b>':procedure('voter-sign','Попросить избирателя расписаться','Избиратель расписался',!has('record:'+r.id)?'disabled':'')}</div>
    <div class="record-entry"><span>Подпись члена УИК</span>${has('member-sign:'+r.id)?'<b class="written-sign">Учебная подпись</b>':r.received?'<b class="written-sign">Подпись есть</b>':procedure('member-sign','Подписать выдачу как член УИК','Вы подписали выдачу',!has('voter-sign:'+r.id)?'disabled':'')}</div>
    ${v.replacement?`<section class="paper-procedure"><h3>Замена бюллетеня</h3>${procedure('replacement-note','Отметить выдачу взамен испорченного','Выдан бюллетень взамен испорченного',ready)}</section>`:''}
    ${v.helper?`<section class="paper-procedure"><h3>Сведения о помощнике</h3>${has('helper-record:'+r.id)?`<p class="helper-entry">${esc(v.helper.name)}<br>${esc(v.helper.number)}</p>`:`${!has('helper-check')?'<p class="record-action-hint">Сначала запросите и проверьте паспорт в блоке «Помощник» внутри диалога.</p>':''}${procedure('helper-record','Внести ФИО и реквизиты помощника в список','Данные помощника внесены',!has('helper-check')?'disabled':'')}`}</section>`:''}</div>`;
  }
  function voterMatches(){
    const query=search.toLocaleLowerCase('ru').trim();
    const rows=registerRows().filter(r=>r.book===(state.book||'main')&&r.name.toLocaleLowerCase('ru').includes(query));
    const matches=rows.map(r=>r.excluded?`<article class="excluded-voter"><b><s>${esc(r.name)}</s></b><p>${esc(r.note)}</p><small>Документ-основание: ${esc(r.basis)}</small></article>`:`<button data-action="select-voter" data-id="${r.id}"><b>${esc(r.name)}</b><span>${esc(r.birth)} · ${esc(r.noResidence?'Нет регистрации по месту жительства':r.address)}</span></button>`).join('');
    return `<p class="search-count">${query?'Найдено':'Записей в этой книге'}: ${rows.length}</p><div class="voter-list">${matches||'<p>Запись в этой книге не найдена.</p>'}</div>${commissionPanel(query)}`;
  }
  function inspectStay(){
    const v=visitor(), c=v.certificate;
    if(!c || state.selectedVoter!==v.id)return;
    modal(c.title,`<div class="evidence-sheet">${field('ФИО',v.document.name)}${field('Место пребывания',v.address)}${field('Начало регистрации',c.start)}${field('Окончание',c.end)}${field('Отметка списка',v.note)}</div>${btn('confirm-stay','Сверил адрес и даты','primary')}`);
  }
  function paper(id){
    const v=visitor(),open=state.opened.includes(id)||id==='ballot',name=paperNames()[id],pos=state.positions[id]||{x:id==='register'?.96:id==='ballot'?.6:.03,y:id==='register'?.6:id==='helper'?1:0};
    let body='';
    if(!open)body=`<button class="paper-cover ${id==='register'?'register-cover':''}" data-action="open-paper" data-id="${id}">${icon(id==='register'?'book':'file')}<b>${esc(name)}</b><span>Открыть ${icon('arrow')}</span></button>`;
    else if(id==='register')body=recordBody();
    else if(id==='ballot')body=`<div class="new-ballot"><strong>БЮЛЛЕТЕНЬ</strong><span>Учебный образец</span><p>${v.replacement?'Взамен испорченного':'Для личного голосования'}</p></div>`;
    else body=docBody(id==='helper'?v.helper:v.document);
    const canGive=state.intent&&id!=='register'&&!(id==='document'&&v.replacement&&state.intent==='issue');
    return `<article class="movable-paper ${id} ${open?'opened':'closed'} ${state.focusPaper===id?'front':''}" data-paper="${id}" style="--px:${pos.x};--py:${pos.y}"><div class="paper-handle"><button class="drag-handle" data-drag="${id}" aria-label="Переместить: ${esc(name)}" aria-describedby="drag-help">${icon('move')}<span>${id==='register'?'Список':id==='ballot'?'Бюллетень':id==='helper'?'Помощник':'Документ'}</span></button>${id!=='ballot'?`<button class="paper-tool" data-action="open-paper" data-id="${id}" aria-label="${open?'Свернуть':'Открыть'}: ${esc(name)}">${icon(open?'close':'book')}</button>`:''}${id!=='register'&&id!=='ballot'?`<button class="paper-tool" data-action="zoom" data-id="${id}" aria-label="Увеличить: ${esc(name)}">${icon('zoom')}</button>`:''}</div><div class="paper-content">${body}</div>${canGive?`<button class="give-paper" data-action="give" data-id="${id}">${id==='ballot'?'Передать бюллетень':'Вернуть документ'} ${icon('arrow')}</button>`:''}</article>`;
  }
  function conversation(){
    const v=visitor();
    const line=m=>m.who==='request'?
      `<div class="dialogue-request" id="visitor-question"><p><span>${esc(v.name.split(' ')[0])} · вопрос к вам</span><strong>${esc(m.text)}</strong></p><div role="group" aria-label="Ответить избирателю">${v.request.answers.map(a=>`<button class="reply-choice" data-action="answer" data-id="${a.id}" aria-pressed="${state.answers.request===a.id}">${esc(a.label)}${state.answers.request===a.id?icon('check'):''}</button>`).join('')}</div><small>${state.answers.request?'Ваш ответ записан. Его можно изменить до завершения приёма.':'Выберите реплику. Оценка — после завершения игры.'}</small></div>`:
      `<p class="${m.who==='you'?'said-by-you':'said-by-visitor'}"><span>${m.who==='you'?'Вы':esc(v.name.split(' ')[0])}</span>${esc(m.text)}</p>`;
    return `<aside class="talk-panel" aria-label="Разговор с избирателем"><div class="talk-heading"><span class="avatar-crop">${sprite(v.sprite)}</span><div><h2>${esc(v.name)}</h2><span>${state.phase==='departed'?'Приём завершён':'Разговор члена УИК и избирателя'}</span></div></div>${state.phase==='departed'?`<p class="neutral-receipt">Вы решили: <b>${state.intent==='issue'?'выдать':'не выдавать'}</b>. Оценка — после завершения игры.</p>`:`<div class="conversation-log" aria-label="Единая лента разговора">${state.messages.length?state.messages.map(line).join(''):line({who:'visitor',text:v.greeting})}</div>${!has('greet')?btn('greet','Здравствуйте! Предъявите, пожалуйста, Ваш паспорт!','primary'):!has('request')?btn('request',v.replacement?'Покажите испорченный бюллетень':'Ваш паспорт, пожалуйста','primary'):`<button class="text-button question-jump" data-action="question-jump">К вопросу избирателя${state.answers.request?' · ответ дан':''}</button>${v.questions.some(q=>q.id!=='helper')?`<details class="ask-menu"><summary>Уточнить у избирателя <span>${v.questions.filter(q=>q.id!=='helper'&&has('ask:'+q.id)).length} / ${v.questions.filter(q=>q.id!=='helper').length}</span></summary>${v.questions.filter(q=>q.id!=='helper').map(q=>`<button class="question" data-action="ask" data-id="${q.id}" ${q.id==='helper'&&!has('choose-helper')?'disabled':''}>${esc(q.label)} ${has('ask:'+q.id)?icon('check'):icon('arrow')}</button>`).join('')}</details>`:''}${helperFlow()}${v.settlerProof?`<div class="dialogue-procedure"><p>Проверьте документы, подтверждающие статус и регистрацию по месту пребывания.</p>${btn('inspect-settler',has('settler-proof')?'Посмотреть документы ещё раз':'Запросить удостоверение и регистрацию','secondary')}</div>`:''}` }`}</aside>`;
  }
  function calendar(){
    const [d,m,y]=D.date.split('.'),dt=new Date(Date.UTC(+y,+m-1,+d)),month=new Intl.DateTimeFormat('ru-RU',{month:'long',timeZone:'UTC'}).format(dt),weekday=new Intl.DateTimeFormat('ru-RU',{weekday:'long',timeZone:'UTC'}).format(dt);
    return `<aside class="desk-calendar" aria-label="Календарь игры: ${D.date}"><time datetime="${y}-${m}-${d}"><b>${d}</b><span>${month} ${y}<small>${weekday}</small></span></time><span>Учебная дата игры</span></aside>`;
  }
  function workspace(){return '';}
  function helperFlow(){
    const v=visitor();
    if(!v.helper||!has('request'))return '';
    let text='',control='';
    if(state.answers.request!==v.request.correct){text='Сначала ответьте на вопрос о наблюдателе. Затем продолжите работу с помощником здесь, в диалоге.';control=btn('question-jump','К вопросу об оказании помощи','secondary');}
    else if(!has('choose-helper')){text='Уточните, кого избиратель выбирает помощником.';control=btn('choose-helper','Кого Вы выбираете помощником?','primary');}
    else if(!has('helper')){text='Виктор выбрал дочь Марию. Уточните её статус и попросите документ.';control=btn('helper-prepare','Уточнить статус и попросить паспорт','primary');}
    else if(!has('helper-check')){text='Паспорт Марии получен. Осмотрите его и подтвердите проверку.';control=btn('inspect-helper','Осмотреть паспорт помощника','primary');}
    else if(!has('helper-record:'+v.id)){text='Документ проверен. Внесите ФИО и реквизиты помощника прямо в запись Виктора в основном списке.';control=btn('helper-register','Открыть запись Виктора','primary');}
    else text='ФИО и реквизиты помощника внесены. Оформите выдачу и верните оба паспорта.';
    return `<section class="helper-flow" aria-label="Работа с помощником"><h3>Помощник</h3><p>${text}</p>${control}</section>`;
  }
  function inspectSettler(){
    const v=visitor(),p=v.settlerProof;
    if(!p||!has('request'))return;
    modal('Документы вынужденного переселенца',`<div class="evidence-sheet"><h3>Удостоверение вынужденного переселенца</h3><p>Учебный образец</p>${field('ФИО',v.document.name)}${field('Гражданство','Российская Федерация')}${field('Номер',p.number)}${field('Дата выдачи',p.issued)}<h3>Регистрация по месту пребывания</h3>${field('Адрес',v.address)}${field('Начало регистрации',p.registrationStart)}${field('Окончание регистрации',p.registrationEnd)}</div><p class="inspection-note">Сверьте ФИО с паспортом, статус и сведения о регистрации.</p>${btn('confirm-settler','Документы проверены','primary')}`,'document-zoom');
  }

  function inspectHelper(){
    const d=visitor().helper;
    if(!d||!has('helper')||has('helper-returned'))return;
    modal('Паспорт помощника',docBody(d,true)+`<p class="inspection-note">Сверьте ФИО, фотографию и реквизиты. После осмотра подтвердите проверку; внесение данных в список — отдельное действие.</p>${btn('helper-check',has('helper-check')?'Документ проверен':'Документ проверен','primary')}`,'document-zoom');
  }
  function instruction(){if(!has('greet'))return 'Начните с приветствия.';if(!has('request'))return 'Попросите документ — он появится на столе.';if(visitor().review&&!E.dossier(visitor(),state.edition).steps.every(step=>has('case:'+step.id)))return 'Найдите фамилию в списке и оформите обращение прямо на его странице.';if(!state.intent)return 'Сверьте документ со списком и ответьте избирателю.';if(state.intent==='decline')return 'Верните документы избирателю, чтобы завершить приём.';return 'Оформите запись в списке, передайте бюллетень и верните документы.';}
  function renderShift(){
    if(!state){home();return;}if(state.phase==='complete'){debrief();return;}
    const sameVisitor=renderedVisitor===state.index,questionOpen=sameVisitor&&!!$('.ask-menu')?.open;
    const scrolls=sameVisitor?Object.fromEntries([...document.querySelectorAll('[data-paper]')].map(p=>[p.dataset.paper,p.querySelector('.paper-content').scrollTop])):{};
    renderedVisitor=state.index;
    const v=visitor(),papers=available(), pendingReview=v.review&&!E.dossier(v,state.edition).steps.every(step=>has('case:'+step.id));
    main.innerHTML=`<section class="counter-game"><div class="shift-heading"><div><h1>Интерактивный тренажёр УИК</h1><span class="shift-date">УИК № 101 · Ярославль · Учебная дата: <b>${D.date}</b></span></div><div class="queue"><span>Избиратель <b>${state.index+1}</b> / ${D.visitors.length}</span><div class="queue-dots">${D.visitors.map((_,i)=>`<i class="${i<state.records.length?'done':i===state.index?'current':''}"></i>`).join('')}</div></div></div><div class="play-grid"><div class="counter-scene ${entering?'arriving':''} ${state.phase==='departed'?'is-departed':''}"><img src="assets/counter-room.png" alt="" class="room-image">${sprite(v.sprite,v.name,'counter-person')}${state.phase==='departed'?`<div class="visit-finished"><h2>Следующий, пожалуйста.</h2><p>Приём завершён. Решение сохранено.</p>${btn('next',state.index===D.visitors.length-1?'Завершить игру':`Пригласить следующего ${icon('arrow')}`,'primary','id="next-visitor"')}</div>`:''}</div>${conversation()}<section class="table-section" aria-label="Рабочий стол"><div class="table-toolbar"><div class="paper-tabs">${papers.map(id=>`<button data-action="focus-paper" data-id="${id}" aria-pressed="${state.focusPaper===id}">${id==='register'?'Список':id==='helper'?'Помощник':id==='ballot'?'Бюллетень':'Документ'}</button>`).join('')}</div>${papers.length?`<button class="text-button" data-action="arrange">Разложить</button>`:''}${calendar()}</div><div class="workdesk" id="workdesk"><div class="handover-zone ${state.intent?'ready':''}" aria-label="Передать избирателю"><span>${icon('arrow')} Избирателю</span><small>${state.intent?'Перетащите документ сюда':'После решения о выдаче'}</small></div>${!has('request')?'<div class="waiting-document">Здесь появится документ,<br>когда вы попросите его у избирателя.</div>':''}${papers.map(paper).join('')}</div><div class="desk-help" id="drag-help">Перетаскивайте за верхний край. С клавиатуры: стрелки на кнопке перемещения; Enter — другое место. Кнопка «Передать» заменяет перетаскивание.</div>${has('request')&&state.phase==='serving'?`<div class="compare-tools"><span>Сопоставить поля:</span><button data-action="compare" data-id="name" aria-pressed="${compare==='name'}">ФИО</button><button data-action="compare" data-id="birth" aria-pressed="${compare==='birth'}">Дата рождения</button>${v.document.expires?`<button data-action="compare" data-id="expires" aria-pressed="${compare==='expires'}">Срок действия</button>`:''}</div>`:''}${workspace()}</section><section class="decision-dock" aria-label="Решение о выдаче"><div><h2>${state.intent?`Решение: ${state.intent==='issue'?'выдать':'не выдавать'}`:'Решение о бюллетене'}</h2><p>${state.phase==='departed'?'Приём завершён.':instruction()}</p></div>${pendingReview&&has('request')?btn('register-find','Открыть список','secondary'):''}<div class="decision-buttons">${btn('intent','Выдать','issue-button',`data-id="issue" aria-pressed="${state.intent==='issue'}" ${pendingReview||!has('request')||state.phase!=='serving'||has('ballot-given')||has('document-returned')?'disabled':''}`)}${btn('intent','Не выдавать','decline-button',`data-id="decline" aria-pressed="${state.intent==='decline'}" ${pendingReview||!has('request')||state.phase!=='serving'||has('ballot-given')||has('document-returned')?'disabled':''}`)}</div></section></div><div class="shift-bottom"><span>${state.records.length} из ${D.visitors.length} приёмов завершено · сохраняется автоматически</span><button class="text-button" data-action="pause">Пауза / выйти</button></div></section>`;
    entering=false;
    if(questionOpen&&$('.ask-menu'))$('.ask-menu').open=true;
    for(const p of document.querySelectorAll('[data-paper]'))p.querySelector('.paper-content').scrollTop=scrolls[p.dataset.paper]||0;
    const log=$('.conversation-log');if(log)log.scrollTop=log.scrollHeight;
  }

  function eventLabel(e,v){
    const labels={'settler-proof':'Проверили удостоверение вынужденного переселенца и регистрацию',chair:'Передали вопрос о списке председателю','helper-check':'Осмотрели паспорт помощника',greet:'Поздоровались',request:'Получили документ',list:'Открыли запись в списке',helper:'Получили документ помощника','ballot-given':'Передали бюллетень','document-returned':'Вернули документ','helper-returned':'Вернули паспорт помощника','spoiled-note':'Сделали запись и подписали испорченный бюллетень','secretary-sign':'Получили подпись секретаря','cancel-spoiled':'Погасили испорченный бюллетень'};
    if(labels[e])return labels[e];
    const [type,id]=e.split(':');
    if(type==='case')return E.dossier(v,state.edition)?.steps.find(step=>step.id===id)?.label||'Решение УИК';
    if(type==='certificate')return 'Сверили свидетельство о регистрации';
    if(type==='choose-helper')return 'Избиратель выбрал дочь помощником';
    if(type==='search')return 'Поиск в списке: '+id;
    if(type==='ask')return 'Вопрос: '+(v.questions.find(q=>q.id===id)?.label||id);
    const actions={record:'Внесли реквизиты','voter-sign':'Получили подпись избирателя','member-sign':'Подписали выдачу','replacement-note':'Отметили замену','helper-record':'Внесли данные помощника'};
    return `${actions[type]||type} · ${D.visitors.find(r=>r.id===id)?.document.name||id}`;
  }
  function debrief(){
    const result=state&&E.results(state,D.visitors);
    if(!result){main.innerHTML=`<section class="empty-results"><h1>Разбор — после завершения игры</h1><p>Примите всех 10 избирателей. До завершения игры правильность решений не показывается.</p>${btn(state?'resume':'start',state?'Продолжить игру':'Играть','primary')}</section>`;return;}
    main.innerHTML=`<section class="debrief"><div class="results-heading"><div><h1>${result.errors?'Игра завершена.<br>Разберём решения.':'Игра без ошибок.'}</h1><p>Проверяем выдачу, ответы избирателям и записи в документах.</p></div>${btn('restart','Новая игра','primary')}</div><div class="score-strip"><div><strong>${result.perfect}<span> / ${D.visitors.length}</span></strong><span>приёмов без ошибок</span></div><div><strong>${result.decisions}<span> / ${D.visitors.length}</span></strong><span>верных решений о выдаче</span></div><div><strong>${result.errors}</strong><span>ошибки и пропущенные действия</span></div></div><p class="result-explainer">Один приём может содержать несколько ошибок. Ответ избирателю оценивается отдельно от решения о выдаче.</p><div class="review-list">${result.rows.map(({visitor:v,record:r,checks},i)=>{const errors=checks.filter(c=>!c.ok).length;return `<details class="review" ${errors?'open':''}><summary><span class="review-number">${i+1}</span><span><b>${esc(v.name)}</b><span>${esc(v.topic)}</span></span><span class="review-status ${errors?'needs-review':'good'}">${errors?`Ошибок: ${errors}`:'Без ошибок'}</span></summary><div class="review-content"><p class="chosen"><b>Вы решили:</b> ${r.decision==='issue'?'выдать':'не выдавать'}.</p><p class="chosen"><b>На вопрос избирателя:</b> ${esc(v.request.answers.find(a=>a.id===r.answers.request)?.label||'Ответа не было.')}</p><ul class="checks">${checks.map(c=>`<li class="${c.ok?'good':'needs-review'}"><span>${icon(c.ok?'check':'close')}</span><div><b>${esc(c.label)} · ${c.ok?'верно':'нужно исправить'}</b><p>${esc(c.explanation)}</p></div></li>`).join('')}</ul><details class="action-history"><summary>История действий (${r.events.length})</summary><ol>${r.events.map(e=>`<li>${esc(eventLabel(e,v))}</li>`).join('')}</ol></details><a href="${v.sourceUrl}" target="_blank" rel="noopener noreferrer" class="source-link">${esc(v.source)} ${icon('arrow')}</a></div></details>`;}).join('')}</div><p class="prototype-note">Авторский учебный прототип. Общие правила очного голосования. Нормативная сверка: 09.11.2026; перед реальным обучением нужна предметная экспертиза.</p></section>`;
  }
  function modal(title,body,cls=''){
    lastOpener=document.activeElement;
    dialog.className='detail-dialog '+cls;
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="detail-title">${title}</h2><button class="icon-button" data-action="close" aria-label="Закрыть">${icon('close')}</button></div>${body}`;
    dialog.showModal();
  }
  function guide(){modal('Справочник тренажёра',`<div class="guide-content"><h3>Как работает стол</h3><p>Попросите документ. Перемещайте его за верхнюю полоску. Кнопки над столом поднимают выбранный предмет; «Разложить» возвращает предметы на места. На кнопке перемещения работают стрелки и Enter. Чтобы рассмотреть мелкие детали, нажмите лупу.</p><p>В раскрытом списке найдите фамилию и выберите запись. Реквизиты и подписи оформляются прямо в списке, у соответствующих полей. Здесь же вносятся данные помощника. Работа с помощником проходит последовательно в блоке «Помощник» внутри диалога. Нажатие «Выдать» кладёт бюллетень на стол; затем передайте его избирателю и верните документы. Перетаскивание в область «Избирателю» и кнопка «Передать» делают одно и то же.</p><h3>Документ и выдача</h3><p>Проверьте вид документа, принадлежность предъявителю, сведения и срок действия. Действующее временное удостоверение личности на период оформления паспорта входит в предусмотренный законом перечень. В первом приёме на расписке МФЦ есть кнопка для осмотра второго документа.</p><p>Бюллетень выдаётся лично включённому в список избирателю по надлежащему документу. Запись оформляется реквизитами и подписями избирателя и члена УИК.</p><h3>Кабинка и помощь</h3><p>Советоваться вдвоём в кабинке нельзя. Если избиратель не может самостоятельно расписаться или заполнить бюллетень, допускается помощь другого избирателя. Помощник не должен быть членом комиссии, кандидатом, наблюдателем, уполномоченным представителем избирательного объединения, членом или уполномоченным представителем инициативной группы референдума, уполномоченным представителем по финансовым вопросам, доверенным лицом кандидата или избирательного объединения. В панели «Помощник» уточните статус, запросите паспорт, осмотрите его и подтвердите проверку. Затем внесите ФИО и реквизиты в выбранную запись списка.</p><h3>Календарь и список</h3><p>Календарь показывает условную дату учебных выборов губернатора Ярославской области. При продолжении она сохраняется. Сверьте срок регистрации с датой, указанной в особой отметке. Если фамилии нет в списке, проверьте написание и обратитесь к председателю для уточнения. До разрешения вопроса выдача не производится; это не окончательный отказ в праве голосовать.</p><h3>Голосование по месту нахождения</h3><p>Проверьте список избирателей, голосующих по месту нахождения. После положительного решения УИК новая запись появляется в дополнительном вкладном листе. По особой отметке откройте свидетельство о регистрации. Обращение об отсутствующей записи оформляется в списке после поиска по фамилии. Получите ответ комиссии и исполните решение. В разных играх результат проверки может различаться.</p><h3>Источники</h3><p><a href="${D.mobile}" target="_blank" rel="noopener noreferrer">Порядок ЦИК № 87/728-8, раздел 3</a><br><a href="${D.act4}" target="_blank" rel="noopener noreferrer">67-ФЗ, статья 4</a><br><a href="${D.act17}" target="_blank" rel="noopener noreferrer">67-ФЗ, статья 17</a><br><a href="https://base.garant.ru/24585856/d83dadc1d9eb82a4be83885f2efeee52/" target="_blank" rel="noopener noreferrer">Закон Ярославской области № 27-з, статья 36</a></p><p><a href="${D.law}" target="_blank" rel="noopener noreferrer">67-ФЗ, статья 64</a><br><a href="${D.documents}" target="_blank" rel="noopener noreferrer">67-ФЗ, статья 2, пункт 16</a><br><a href="https://www.rcoit.ru/education/" target="_blank" rel="noopener noreferrer">Учебные материалы РЦОИТ</a></p><p class="quiet">Сверено 09.11.2026. Игра работает локально, изменения закона автоматически не загружаются.</p></div>`);}
  function render(){if(location.hash==='#shift')renderShift();else if(['#debrief','#progress'].includes(location.hash))debrief();else home();document.querySelectorAll('[data-nav]').forEach(n=>n.setAttribute('aria-current',n.dataset.nav===(location.hash==='#debrief'?'progress':'home')?'page':'false'));}
  function start(){state=E.fresh(D.date,state?(state.edition+1)%6:0);save();search='';compare='';entering=true;go('#shift');}
  function refocus(action,id){let selector=`[data-action="${action}"]${id?`[data-id="${id}"]`:''}`;const node=main.querySelector(selector);if(node&&!node.disabled)node.focus({preventScroll:true});}
  function raise(id){state.focusPaper=id;document.querySelectorAll('[data-paper]').forEach(el=>el.classList.toggle('front',el.dataset.paper===id));document.querySelectorAll('[data-action="focus-paper"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.id===id)));save();}
  function openPaper(id){state.opened=state.opened.includes(id)?state.opened.filter(x=>x!==id):[...state.opened,id];state.focusPaper=id;save();renderShift();refocus('open-paper',id);}
  document.addEventListener('click',event=>{
    if(suppressClick){event.preventDefault();return;}
    if(event.target.closest('a.skip')){event.preventDefault();main.focus();return;}
    const target=event.target.closest('[data-action]');if(!target)return;
    const {action,id}=target.dataset;
    if(action==='start'){if(state)askRestart();else start();}
    else if(action==='restart')askRestart();
    else if(action==='confirm-restart'){dialog.close();start();}
    else if(action==='resume'){entering=true;go('#shift');}
    else if(action==='pause')go('#home');
    else if(action==='results')go('#debrief');
    else if(action==='guide')guide();
    else if(action==='close')dialog.close();
    else if(action==='about')modal('О проекте',`<p>10 вымышленных избирателей, перемещаемые документы, диалоги и разбор после завершения игры. Иллюстрации созданы с помощью ИИ, документы — авторские учебные макеты.</p><p>Это не официальный продукт ЦИК и не аттестация. Данные хранятся только в этом браузере. Прогресс прошлых версий не удалён. Хостинг не требуется.</p>`);
    else if(action==='next'&&state?.phase==='departed'){state=E.next(state,D.visitors.length);save();search='';compare='';entering=true;if(state.phase==='complete')go('#debrief');else {renderShift();window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});}}
    else if(state?.phase==='serving'&&location.hash==='#shift'){
      if(action==='book'){
        state.book=D.books[id]?id:'main';state.selectedVoter=null;save();renderShift();refocus('book',state.book);
      } else if(action==='case-step'){
        transition(action,id);
        if(id==='decision'&&E.dossier(visitor(),state.edition).admitted){state.book='supplement';state.selectedVoter=null;save();renderShift();}
        const box=main.querySelector('.commission-note');
        const target=box?.querySelector('button')||main.querySelector('[data-action="select-voter"]')||main.querySelector('[data-action="intent"]');
        target?.focus();
        announce(E.dossier(visitor(),state.edition).steps.find(step=>step.id===id)?.text||'');
      } else if(action==='second-document'){
        const second=visitor().secondDocument;
        if(second){
          if(dialog.open){dialog.querySelector('#detail-title').textContent=second.title;dialog.querySelector('.evidence-sheet').outerHTML=docBody(second,true);}
          else modal(second.title,docBody(second,true),'document-zoom');
        }
      } else if(action==='inspect-settler')inspectSettler();
      else if(action==='confirm-settler'){dialog.close();transition('settler-proof');refocus('inspect-settler');}
      else if(action==='helper-prepare'){transition('helper-prepare');inspectHelper();}
      else if(action==='helper-register'){state.book='main';state.opened=[...new Set([...state.opened,'register'])];transition('select',visitor().id);raise('register');main.querySelector('[data-id="helper-record"]')?.focus();}
      else if(action==='inspect-stay')inspectStay();
      else if(action==='confirm-stay'){dialog.close();transition('certificate');refocus('inspect-stay');}
      else if(['greet','request','ask','answer','helper','choose-helper','chair'].includes(action)){transition(action,id);if(action==='greet')refocus('answer');else refocus(action,id);}
      else if(action==='select-voter'){transition('select',id);main.querySelector('[data-paper="register"] .paper-content')?.scrollTo(0,0);refocus('search-again');}
      else if(action==='procedure'){
        const zoomed=dialog.open&&!!target.closest('.spoiled-sheet');
        transition(id);
        if(zoomed){if(id==='cancel-spoiled')dialog.close();else dialog.querySelector('.spoiled-sheet').outerHTML=docBody(visitor().document,true);}
        const next={'record':'voter-sign','voter-sign':'member-sign','spoiled-note':'secretary-sign','secretary-sign':'cancel-spoiled'}[id];
        const scope=zoomed&&dialog.open?dialog:main;
        const node=next?scope.querySelector('[data-action="procedure"][data-id="'+next+'"]'):main.querySelector('[data-action="intent"]');
        if(node&&!node.disabled)node.focus();
        if(id==='cancel-spoiled')announce('Испорченный бюллетень погашен.');
      }
      else if(action==='register-find'){state.opened=[...new Set([...state.opened,'register'])];state.focusPaper='register';save();renderShift();const target=$('#surname')||main.querySelector('[data-drag="register"]');target?.focus();}
      else if(action==='question-jump'){const q=$('#visitor-question'),log=$('.conversation-log');if(q&&log){log.scrollTop=q.offsetTop;q.querySelector('button')?.focus({preventScroll:true});}}
      else if(action==='inspect-helper')inspectHelper();
      else if(action==='helper-check'){dialog.close();transition('helper-check');refocus('helper-register');announce('Проверка отмечена. Откройте запись Виктора и внесите данные помощника.');}
      else if(action==='intent'){transition('intent',id);announce(id==='issue'?'Бюллетень на столе. Оформите запись и передайте его избирателю.':'Решение записано. Верните документ избирателю.');refocus('intent',id);}
      else if(action==='give'){transition('give',id);if(state.phase==='serving')announce('Передано. Завершите передачу остальных документов.');}
      else if(action==='open-paper')openPaper(id);
      else if(action==='focus-paper'){raise(id);main.querySelector(`[data-paper="${id}"] .drag-handle`)?.focus({preventScroll:true});}
      else if(action==='zoom'&&id==='helper')inspectHelper();
      else if(action==='zoom'){raise(id);const d=id==='helper'?visitor().helper:visitor().document;modal(esc(d.title),docBody(d,true),'document-zoom');}
      else if(action==='arrange'){state.positions={};save();renderShift();refocus('arrange');announce('Предметы разложены на исходные места.');}
      else if(action==='compare'){compare=compare===id?'':id;renderShift();refocus('compare',id);announce('Поля выделены синим для сопоставления. Совпадение оцените самостоятельно.');}
      else if(action==='search-again'){state.selectedVoter=null;save();renderShift();$('#surname')?.focus({preventScroll:true});}
    }
  });
  function askRestart(){modal('Начать новую игру?',`<p>Результат этой игровой версии будет заменён. Предыдущие версии прогресса останутся в браузере.</p><div class="button-row">${btn('close','Продолжить текущую')}${btn('confirm-restart','Начать заново','primary')}</div>`);}
  document.addEventListener('submit',event=>{if(event.target.id==='voter-search'){event.preventDefault();search=$('#surname').value;state.searchText=search;state=E.act(state,visitor(),'search',search);save();renderShift();$('#surname')?.focus({preventScroll:true});announce($('.search-count')?.textContent||'Поиск завершён');}});
  dialog.addEventListener('close',()=>{if(lastOpener?.isConnected)lastOpener.focus({preventScroll:true});});
  // Pointer capture keeps mouse and touch drags bounded to the tabletop.
  document.addEventListener('pointerdown',event=>{
    if(event.button!==0||state?.phase!=='serving')return;
    const el=event.target.closest('[data-paper]');if(!el)return;
    raise(el.dataset.paper);
    const handle=event.target.closest('[data-drag]');if(!handle)return;
    event.preventDefault();const board=$('#workdesk').getBoundingClientRect(),rect=el.getBoundingClientRect();
    drag={id:el.dataset.paper,el,handle,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,left:rect.left-board.left,top:rect.top-board.top,board,width:rect.width,height:rect.height,original:state.positions[el.dataset.paper],moved:false};
    handle.setPointerCapture(event.pointerId);el.classList.add('dragging');
  });
  document.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.pointer)return;
    const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
    if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;
    const x=Math.max(8,Math.min(drag.board.width-drag.width-8,drag.left+dx)),y=Math.max(8,Math.min(drag.board.height-drag.height-8,drag.top+dy));
    drag.el.style.left=x+'px';drag.el.style.top=y+'px';
    const zone=$('.handover-zone').getBoundingClientRect();$('.handover-zone').classList.toggle('over',event.clientX>=zone.left&&event.clientX<=zone.right&&event.clientY>=zone.top&&event.clientY<=zone.bottom);
  });
  function endDrag(event,cancel=false){
    if(!drag||event.pointerId!==drag.pointer)return;
    const current=drag;drag=null;current.el.classList.remove('dragging');$('.handover-zone')?.classList.remove('over');
    try{current.handle.releasePointerCapture(event.pointerId);}catch{}
    if(cancel){renderShift();announce('Перемещение отменено.');return;}
    if(current.moved){
      suppressClick=true;setTimeout(()=>{suppressClick=false;},0);
      const r=current.el.getBoundingClientRect(),b=current.board;
      state.positions[current.id]=E.position((r.left-b.left-8)/Math.max(1,b.width-r.width-16),(r.top-b.top-8)/Math.max(1,b.height-r.height-16));save();
      const zone=$('.handover-zone').getBoundingClientRect(),dropped=event.clientX>=zone.left&&event.clientX<=zone.right&&event.clientY>=zone.top&&event.clientY<=zone.bottom;
      if(dropped&&current.id!=='register'){
        if(state.intent){transition('give',current.id);if(state.phase==='serving')announce('Передача обработана. Проверьте оставшиеся предметы на столе.');}
        else {renderShift();announce('Сначала выберите «Выдать» или «Не выдавать». Документ остаётся на столе.');}
      }else {renderShift();announce('Документ перемещён.');}
      main.querySelector(`[data-drag="${current.id}"]`)?.focus({preventScroll:true});
    }
  }
  document.addEventListener('pointerup',event=>endDrag(event));
  document.addEventListener('pointercancel',event=>endDrag(event,true));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&drag){endDrag({pointerId:drag.pointer},true);return;}
    const handle=event.target.closest('[data-drag]');if(!handle||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(event.key)||state?.phase!=='serving')return;
    event.preventDefault();const id=handle.dataset.drag,el=handle.closest('[data-paper]'),b=$('#workdesk').getBoundingClientRect(),r=el.getBoundingClientRect();let x=(r.left-b.left-8)/Math.max(1,b.width-r.width-16),y=(r.top-b.top-8)/Math.max(1,b.height-r.height-16);const step=event.shiftKey?.2:.07;
    if(event.key==='ArrowLeft')x-=step;if(event.key==='ArrowRight')x+=step;if(event.key==='ArrowUp')y-=step;if(event.key==='ArrowDown')y+=step;if(['Enter',' '].includes(event.key)){x=x>.5?0:1;y=y>.5?0:1;}
    state.positions[id]=E.position(x,y);state.focusPaper=id;save();renderShift();main.querySelector(`[data-drag="${id}"]`)?.focus({preventScroll:true});announce('Документ перемещён.');
  });
  window.addEventListener('hashchange',()=>{drag=null;render();window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});});
  render();
})();
