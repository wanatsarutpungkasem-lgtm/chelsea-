(() => {
  'use strict';
  const config = window.OM_CHAT_CONFIG;
  if (!config || !window.HTMLDialogElement) return;

  const robotMarkup = '<span class="robot3d" aria-hidden="true"><span class="robot3d-face"><i></i><i></i></span></span>';
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'nav-chat-button';
  launcher.setAttribute('aria-label', 'เปิดแชท Bot Chelsea');
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-controls', 'om-chat-dialog');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.innerHTML = robotMarkup + '<span class="chat-launcher-copy"><b>Bot Chelsea</b><small>FOOTBALL COMPANION</small></span><span class="chat-ready-dot" aria-hidden="true"></span>';
  const nav = document.querySelector('.nav') || document.querySelector('.mc-nav');
  if (!nav) return;
  if (nav.classList.contains('mc-nav')) launcher.classList.add('mc-chat-button');
  const oldSocial = nav.querySelector('.nav-social');
  if (oldSocial) oldSocial.replaceWith(launcher); else nav.append(launcher);
  document.querySelector('header')?.classList.add('chat-site-header');

  const dialog = document.createElement('dialog');
  dialog.id = 'om-chat-dialog';
  dialog.className = 'chat-dialog';
  dialog.setAttribute('aria-labelledby', 'om-chat-title');
  dialog.setAttribute('aria-describedby', 'om-chat-privacy');
  dialog.innerHTML = `
    <header class="chat-dialog-header">${robotMarkup}<div class="chat-dialog-title"><h2 id="om-chat-title"></h2><p>BOT CHELSEA · เรื่องโอห์มและฟุตบอล</p></div><button type="button" class="chat-close" aria-label="ปิดแชท" autofocus>×</button></header>
    <div class="chat-privacy" id="om-chat-privacy"><span aria-hidden="true">◈</span> ไม่บันทึกประวัติ · ข้อความหายเมื่อรีเฟรชหรือเปลี่ยนหน้า</div>
    <div class="chat-tools"><span>โปรแกรมและสกอร์จริง · เชลซีอัปเดตอัตโนมัติระหว่างเกม</span><button type="button" class="chat-reset">เริ่มใหม่</button></div>
    <div class="chat-messages" role="log" aria-label="บทสนทนากับผู้ช่วย" aria-live="polite" aria-relevant="additions"></div>
    <p class="chat-prompt-caption">ลองถาม “เชลซีสัปดาห์นี้เตะวันไหน” หรือ “ผลบอลเมื่อวาน”</p>
    <form class="chat-compose"><label class="sr-only" for="om-chat-input">ข้อความถึงผู้ช่วย</label><input id="om-chat-input" name="message" type="text" placeholder="พิมพ์คำถามของคุณ…" autocomplete="off" maxlength="500" required><button type="submit" aria-label="ส่งข้อความ">↗</button></form>
    <p class="chat-footer">ไม่เก็บประวัติแชท · คำค้นฟุตบอลใช้ดึงข้อมูลผ่านผู้ให้บริการ</p>`;
  document.body.append(dialog);
  dialog.querySelector('#om-chat-title').textContent = 'Bot Chelsea';
  const log = dialog.querySelector('.chat-messages');
  const form = dialog.querySelector('form');
  const input = dialog.querySelector('input');
  const send = form.querySelector('button');
  const closeButton = dialog.querySelector('.chat-close');
  const touch = window.matchMedia('(pointer: coarse)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let opened = false;
  let busy = false;
  let lastFixtureId = null;
  let footballAbort = null;
  const footballModule = import('./football-query.mjs');
  let epoch = 0;
  let knowledge = new Map(config.fallback.map(item => [item.slug, item]));

  // Deliberately keep the conversation only in this page's DOM: no storage,
  // Auth sessions, message insert calls, analytics, or outbound AI requests.
  function scrollToLatest() { log.scrollTop = log.scrollHeight; }
  function revealReply(reply, currentEpoch, moveFocus) {
    if (!reply) return;
    window.requestAnimationFrame(() => {
      if (!dialog.open || epoch !== currentEpoch || !log.contains(reply)) return;
      if (moveFocus && (document.activeElement === document.body || document.activeElement === dialog)) {
        reply.tabIndex = -1;
        reply.focus({ preventScroll:true });
      }
      const view = log.getBoundingClientRect();
      const answer = reply.getBoundingClientRect();
      const padding = 8;
      if (answer.top >= view.top + padding && answer.bottom <= view.bottom - padding) return;
      const top = answer.height > view.height - 2 * padding || answer.top < view.top + padding
        ? log.scrollTop + answer.top - view.top - padding
        : log.scrollTop + answer.bottom - view.bottom + padding;
      log.scrollTo({top:Math.max(0,top),behavior:reducedMotion.matches ? 'auto' : 'smooth'});
    });
  }
  function appendTextWithLinks(target, text) {
    const urlPattern = /https:\/\/[^\s<]+/g;
    let last = 0;
    for (const match of text.matchAll(urlPattern)) {
      target.append(document.createTextNode(text.slice(last, match.index)));
      const link = document.createElement('a');
      link.href = match[0];
      link.textContent = match[0];
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      target.append(link);
      last = match.index + match[0].length;
    }
    target.append(document.createTextNode(text.slice(last)));
  }
  function message(role, text, autoScroll = true) {
    const row = document.createElement('div');
    row.className = 'chat-message' + (role === 'user' ? ' chat-message-user' : '');
    const label = document.createElement('span');
    label.className = 'chat-message-label';
    label.textContent = role === 'user' ? 'คุณ' : 'BOT CHELSEA · ตอบอัตโนมัติ';
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    appendTextWithLinks(bubble, text);
    row.append(label, bubble);
    log.append(row);
    // Bound this transient DOM, including in unusually long conversations.
    while (log.childElementCount > 60) log.firstElementChild.remove();
    if (autoScroll) scrollToLatest();
    return row;
  }
  const featuredTopics = [
    ['football-chelsea-week','เชลซี 7 วัน'], ['football-live','● กำลังแข่ง']
  ];
  const otherTopics = [
    ['ฟุตบอล', [['football-today','บอลวันนี้'],['football-upcoming','คู่ยังไม่เริ่ม'],['football-finished','คู่จบแล้ว'],['football-yesterday','ผลบอลเมื่อวาน']]],
    ['เกี่ยวกับโอห์ม', [['about-om','ตัวตนของโอห์ม'],['favorite-players','นักเตะที่ชอบ'],['favorite-coaches','โค้ชที่ชอบ'],['stamford-dream','ความฝันของโอห์ม'],['contact-om','ช่องทางติดต่อ']]]
  ];
  let topicsExpanded = false;
  function topicButtons(parent, topics) {
    for(const [slug, title] of topics) {
      const button = element('button','',title);
      button.type = 'button';
      button.addEventListener('click', () => respond(title, slug));
      parent.append(button);
    }
  }
  function showQuickReplies(autoScroll = true) {
    log.querySelector('.chat-quick-replies')?.remove();
    const choices = element('div','chat-quick-replies');
    choices.setAttribute('aria-label', 'คำถามที่แนะนำ');
    const row = element('div','chat-quick-primary');
    topicButtons(row, featuredTopics);
    const more = element('details','chat-quick-more');
    more.open = topicsExpanded;
    more.addEventListener('toggle',()=>{topicsExpanded=more.open;});
    more.append(element('summary','','คำถามเพิ่มเติม'));
    for(const [heading,topics] of otherTopics){
      const group=element('section','chat-quick-group');
      group.setAttribute('aria-label', heading);
      group.append(element('h3','chat-quick-heading',heading));
      const buttons=element('div','chat-quick-group-buttons');
      topicButtons(buttons,topics);
      group.append(buttons);
      more.append(group);
    }
    choices.append(row,more);
    log.append(choices);
    if (autoScroll) scrollToLatest();
  }
  function reset() {
    topicsExpanded = false;
    epoch++;
    footballAbort?.abort();
    lastFixtureId = null;
    busy = false;
    send.disabled = false;
    log.replaceChildren();
    input.value = '';
    message('bot', `สวัสดีครับ 💙 ยินดีต้อนรับสู่ ${config.brand}\nผมคือ Bot Chelsea ผู้ช่วยเรื่องโอห์มและฟุตบอล เลือกดูโปรแกรมและผลการแข่งขันได้ครับ โปรแกรมเชลซี 7 วันใช้ตารางสโมสร ส่วนสกอร์และไลน์อัปใช้ข้อมูลจาก API-Football`);
    showQuickReplies();
  }
  function matchTopic(text) {
    const q = text.toLowerCase().replace(/\s+/g, ' ').trim();
    if (/(?:บอต|bot).*(?:ชื่อ|ใคร)|ชื่อ.*(?:บอต|bot)|^bot\s*chelsea$/i.test(q)) return 'bot-name';
    if (/(เก็บ|บันทึก|ประวัติ(?:แชท|สนทนา)|privacy|ข้อมูลส่วนตัว)/.test(q)) return 'privacy';
    if (/(ฝากข้อความ|คุยกับ.*โดยตรง|คนจริง|แอดมิน|ทักโอ|ทักโอม)/.test(q)) return 'handoff';
    if (/(ติดต่อ|ติดตาม|เฟซ|เฟส|facebook|tiktok|ติ๊ก|ติ้ก|โซเชียล|social)/.test(q)) return 'contact-om';
    if (/(โค้ช|โค๊ช|ทูเคิล|อลอนโซ|coach|tuchel|alonso)/.test(q)) return 'favorite-coaches';
    if (/(นักเตะ|ดร็อก|ดรอก|อาซาร์|อาซา|เทอร์รี|เทอรี่|hazard|drogba|terry|player)/.test(q)) return 'favorite-players';
    if (/(ฝัน|สแตม|สนาม|ลอนดอน|stamford|dream|london)/.test(q)) return 'stamford-dream';
    if (/(อายุ|กี่ปี|ตั้งแต่|เมื่อไหร่|เริ่มเชียร์|รู้จัก|ประวัติ|ใคร|เกี่ยวกับ|about|age)/.test(q)) return 'about-om';
    if (/(สวัสดี|หวัดดี|hello|hi\b|ดีครับ|ดีค่ะ|ทักทาย)/.test(q)) return 'greeting';
    if (/(ขอบคุณ|thank)/.test(q)) return 'thanks';
    return null;
  }
  function getAnswer(topic) {
    if (topic === 'bot-name') return 'ผมชื่อ Bot Chelsea ครับ 💙 เป็นผู้ช่วยอัตโนมัติของอ้ายโอห์ม ตอบข้อมูลเกี่ยวกับโอห์ม และค้นโปรแกรมและสกอร์จากแหล่งข้อมูลฟุตบอลครับ';
    if (topic === 'privacy') return 'เวอร์ชันนี้ไม่บันทึกประวัติแชทครับ ข้อความอยู่เฉพาะหน้าที่เปิดอยู่และจะหายเมื่อรีเฟรชหรือเปลี่ยนหน้า ไม่มีการเก็บข้อความลง Supabase ครับ สำหรับคำถามฟุตบอล ระบบส่งเฉพาะวัน ชื่อทีม และรหัสคู่ที่เลือกไปยังบริการข้อมูลเพื่อค้นสกอร์ โดยไม่ส่งบทสนทนาทั้งหมดและไม่เรียกโมเดล AI ครับ';
    if (topic === 'handoff') return 'ตอนนี้เป็นโหมดตอบคำถามทั่วไป ยังรับฝากข้อความไม่ได้ครับ หากอยากคุยกับโอห์มโดยตรง แวะไปที่ Facebook: https://www.facebook.com/wanatsarutcp/ หรือ TikTok: https://www.tiktok.com/@ohmwntsrut ได้เลยครับ 💙';
    if (topic === 'greeting') return 'สวัสดีครับ 💙 ผมคือ Bot Chelsea ผู้ช่วยของอ้ายโอห์ม อยากเกี่ยวกับตัวตนของโอห์ม หรือถามเรื่องนักเตะ โค้ช และความฝันได้เลยครับ';
    if (topic === 'thanks') return 'ยินดีครับ 💙 มีเรื่องไหนอยากรู้เกี่ยวกับโอห์ม เลือกคำถามด้านล่างได้เลยนะครับ';
    if (topic && knowledge.has(topic)) return knowledge.get(topic).answer;
    return 'ลองถามเรื่องโอห์ม หรือดูฟุตบอลด้วยคำว่า “บอลวันนี้”, “ผลบอลเมื่อวาน” และ “เชลซี vs อาร์เซนอล YYYY-MM-DD” ได้ครับ 💙';
  }
  async function respond(text, selectedTopic, explicitRequest) {
    if (busy) return;
    busy = true;
    send.disabled = true;
    const currentEpoch = epoch;
    const origin = document.activeElement;
    const quick = log.querySelector('.chat-quick-replies');
    const moveFocus = !touch.matches && quick?.contains(origin) && origin.matches(':focus-visible');
    quick?.remove();
    message('user', text, false);
    input.value = '';
    const typing = document.createElement('span');
    typing.className = 'chat-typing';
    typing.textContent = 'Bot Chelsea กำลังเตรียมข้อมูล…';
    log.append(typing);
    scrollToLatest();
    await new Promise(resolve => setTimeout(resolve, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280));
    const faqTopic = selectedTopic || matchTopic(text);
    let reply = null;
    const botReply = text => { reply = message('bot', text, false); };
    try {
      const weekly=await import('./chelsea-week.mjs');
      if (!selectedTopic && /คาดการณ์|ทำนาย(?:ผล|สกอร์)|โอกาส(?:ชนะ|เสมอ|แพ้)|(?:win probability|prediction)\b/iu.test(text)) {
        typing.remove();
        botReply('บอตนี้ไม่แสดงเปอร์เซ็นต์คาดการณ์ครับ ดูเวลาเตะและสกอร์จริงได้ที่กล่องสกอร์สดเชลซีด้านบน 💙');
      } else if(selectedTopic==='football-chelsea-week'||weekly.weeklyQuestion(text)){
        const data=await weekly.loadChelseaWeek();if(epoch!==currentEpoch)return;typing.remove();message('bot',weekly.weekSummary(data));
      } else {
      let handledPlayer = false;
      if (!selectedTopic && !explicitRequest && !faqTopic && !/(ผลบอล|สกอร์|โปรแกรมบอล|บอลวันนี้|บอลสด|บอลเมื่อวาน|คู่ยังไม่เริ่ม|คู่จบแล้ว|กำลังแข่ง|\svs\s|พบ|เจอ|line[ -]?up|ไลน์อั[พป]|\d{4}-\d{2}-\d{2})/iu.test(text)) {
        try {
          const [{loadSquadCatalog, searchPlayers}, {crestFor}] = await Promise.all([import('./player-search.mjs'), import('./club-crests.mjs')]);
          if (!crestFor(text)) {
            const catalog = await loadSquadCatalog();
            const hits = searchPlayers(catalog, text, 4);
            if (epoch !== currentEpoch) return;
            if (hits.length) {
              typing.remove();
              const lines = hits.map(p => `${p.name}${p.thaiName ? ' (' + p.thaiName + ')' : ''}\nสโมสร: ${p.club.thai} (${p.club.name}) · ${p.number != null ? 'เบอร์ ' + p.number : 'เบอร์รอยืนยัน'} · ตำแหน่ง: ${p.posLabel}\nผู้จัดการทีม: ${p.manager}`);
              lines.push(`ข้อมูลชุดนักเตะพรีเมียร์ลีก ${catalog.season} (อัปเดต ${catalog.updatedAt}) · ดูแมตช์และ 11 ตัวจริงได้ที่หน้าศูนย์ฟุตบอลครับ 💙`);
              botReply(lines.join('\n\n'));
              handledPlayer = true;
            }
          }
        } catch {}
      }
      if (!handledPlayer) {
      let request = explicitRequest || await footballRequest(text, selectedTopic, faqTopic);
      if (request?.mode === 'featured-lineup') {
        if (!selectedMatch) throw new Error('ยังไม่พบโปรแกรมเชลซีที่ยืนยันเวลาแล้วครับ');
        const fixtureDate = Date.parse(selectedMatch.date);
        const list = await fetchFootball(featuredParams(fixtureDate));
        if (epoch !== currentEpoch) return;
        const row = findFeaturedFixture(list, fixtureDate);
        if (!row) {
          typing.remove();
          botReply('ยังไม่พบรายชื่อของคู่นี้ในข้อมูลผู้ให้บริการ ลองตรวจจากสโมสรได้ที่ https://www.chelseafc.com/en/matches/mens-fixtures-and-results');
          request = null;
        } else request = {mode:'lineup', fixture:String(row.id)};
      }
      if (request) {
        typing.textContent = 'กำลังดึงข้อมูลฟุตบอล…';
        const result = await fetchFootball(request);
        if (epoch !== currentEpoch) return;
        typing.remove();
        reply = renderFootball(result, request);
      } else if (explicitRequest?.mode !== 'featured-lineup') {
        if (epoch !== currentEpoch) return;
        typing.remove();
        botReply(getAnswer(faqTopic));
      }
      }
      }
    } catch (error) {
      if (epoch !== currentEpoch) return;
      typing.remove();
      botReply(error.message || 'โหลดข้อมูลฟุตบอลไม่สำเร็จครับ');
    }
    showQuickReplies(false);
    busy = false;
    send.disabled = false;
    revealReply(reply, currentEpoch, moveFocus);
  }
  async function footballRequest(text, selectedTopic, faqTopic) {
    if (selectedTopic && !selectedTopic.startsWith('football-')) return null;
    const strong = /(ผลบอล|สกอร์|โปรแกรมบอล|บอลวันนี้|บอลสด|บอลเมื่อวาน|(?:เตะ|แข่ง).*(?:วันไหน|เมื่อไหร่|ไหม|มั้ย|หรือเปล่า|หรือไม่)|นัดหน้า|นัดถัดไป|\bnext\b|\bwhen\b|ใคร.*(?:ชนะ|เตะ|แข่ง)|มีบอล|โอกาส.*ชนะ|คาดการณ์|เปอร์เซ็นต์|\svs\s)/iu.test(text);
    if (faqTopic && !selectedTopic?.startsWith('football-') && !strong && !/line[ -]?up|ไลน์|รายชื่อ|ตัวจริง/iu.test(text)) return null;
    const mod = await footballModule;
    const presets = { 'football-today': 'บอลวันนี้', 'football-upcoming': 'ฟุตบอลกำลังจะเตะ', 'football-finished': 'ฟุตบอลแข่งจบแล้ว', 'football-live': 'บอลสด', 'football-yesterday': 'ผลบอลเมื่อวาน' };
    const plan = mod.parseFootballQuestion(presets[selectedTopic] || text);
    if (!plan.sport) return null;
    if (!plan.valid) throw new Error('วันที่ไม่ถูกต้องครับ ลองระบุ YYYY-MM-DD เช่น 2026-11-01');
    if (plan.lineup && !plan.teams.length) {
      if (lastFixtureId) return {mode:'lineup',fixture:String(lastFixtureId)};
      throw new Error('Line-up ใน API มักมาก่อนเริ่มแข่ง 20–40 นาที เฉพาะลีกที่รองรับ และบางลีกมาหลังแข่งครับ กรุณาค้นคู่แข่งขันแล้วกด “ดู Line-up” เพื่อเช็กข้อมูลของคู่นั้น');
    }
    if (/คู่นี้|เกมนี้/iu.test(text) && !plan.teams.length) {
      if (!lastFixtureId) throw new Error('กรุณาเลือกคู่จากรายการด้วยปุ่ม “ดูผลคู่นี้” ก่อนครับ');
      return { mode: 'fixture', fixture: String(lastFixtureId) };
    }
    return { mode: 'fixtures', date: plan.date, upcoming: plan.upcoming ? '1' : '0', scheduled: plan.scheduled ? '1' : '0', teams: JSON.stringify(plan.teams), live: plan.live ? '1' : '0', finished: plan.finished ? '1' : '0', page: '1' };
  }
  async function fetchFootball(parameters) {
    const controller = new AbortController();
    footballAbort = controller;
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const url = new URL(config.footballEndpoint||'/api/football', location.origin);
      Object.entries(parameters).forEach(([key, value]) => url.searchParams.set(key, value));
      const response = await fetch(url, { credentials: 'omit', signal: controller.signal, referrerPolicy: 'no-referrer' });
      let payload;
      try { payload = await response.json(); } catch { throw new Error('บริการสกอร์ยังไม่พร้อมบนเว็บไซต์นี้ครับ เจ้าของเว็บต้องอัปเดตส่วนบริการฟุตบอลก่อน'); }
      if (!response.ok) throw new Error(payload.error?.message || 'บริการฟุตบอลขัดข้องชั่วคราวครับ');
      return payload;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('การโหลดข้อมูลใช้เวลานาน กรุณาลองใหม่อีกครั้งครับ');
      throw error;
    } finally { clearTimeout(timer); if (footballAbort === controller) footballAbort = null; }
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const statusText = { NS: 'ยังไม่เริ่ม', TBD: 'รอยืนยันเวลา', '1H': 'ครึ่งแรก', HT: 'พักครึ่ง', '2H': 'ครึ่งหลัง', ET: 'ต่อเวลา', BT: 'พักก่อนต่อเวลา', P: 'ยิงจุดโทษ', FT: 'จบเกม', AET: 'จบต่อเวลา', PEN: 'จบจุดโทษ', PST: 'เลื่อนแข่ง', CANC: 'ยกเลิก', SUSP: 'ระงับ', INT: 'หยุดชั่วคราว', ABD: 'ยุติการแข่งขัน', AWD: 'ตัดสินผล', WO: 'ชนะผ่าน', LIVE: 'กำลังแข่ง' };
  function fixtureCard(fixture, showActions = true) {
    const card = element('article', 'football-card');
    const league = element('div', 'football-league', fixture.league.country + ' · ' + fixture.league.name);
    const date = new Date(fixture.date);
    const time = Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date) : 'ยังไม่ยืนยันเวลา';
    const status = element('span', 'football-status', (statusText[fixture.status] || fixture.status) + (fixture.elapsed != null && !fixture.finished ? ` ${fixture.elapsed}′` : ''));
    const scores = element('div', 'football-scoreline');
    scores.append(element('strong', '', fixture.home.name));
    const notStarted = ['NS', 'TBD', 'PST', 'CANC'].includes(fixture.status);
    scores.append(element('b', 'football-score', notStarted ? 'VS' : `${fixture.goals.home ?? '–'} : ${fixture.goals.away ?? '–'}`));
    scores.append(element('strong', '', fixture.away.name));
    card.append(league, status, scores, element('small', 'football-kickoff', time + ' · เวลาไทย'));
    if (fixture.penalties.home !== null && fixture.penalties.away !== null) card.append(element('small', 'football-penalties', `จุดโทษ ${fixture.penalties.home} : ${fixture.penalties.away}`));
    if (showActions) {
      const actions = element('div', 'football-card-actions');
      const detail = element('button', '', 'ดูผลคู่นี้'); detail.type = 'button';
      detail.addEventListener('click', () => { lastFixtureId = fixture.id; respond(`${fixture.home.name} vs ${fixture.away.name} — ดูผล`, null, { mode: 'fixture', fixture: String(fixture.id) }); });
      actions.append(detail);
      const lineup = element('button', '', 'ดู Line-up'); lineup.type = 'button';
      lineup.addEventListener('click', () => { lastFixtureId = fixture.id; respond(`${fixture.home.name} vs ${fixture.away.name} — Line-up`, null, {mode:'lineup',fixture:String(fixture.id)}); });
      actions.append(lineup);
      card.append(actions);
    }
    return card;
  }
  function renderFootball(data, request) {
    const block = element('div', 'football-results');
    if (data.kind === 'fixtures') {
      lastFixtureId = data.total === 1 ? data.fixtures[0]?.id : null;
      if (!data.total) {
        return message('bot', data.upcoming ? 'ไม่พบคู่ที่ยังไม่เริ่มตามคำค้นในช่วงวันนี้และพรุ่งนี้ครับ แพ็กเกจ Free ยังดูนัดที่ไกลกว่านี้ไม่ได้ จึงยังบอกวันเตะนัดถัดไปนอกช่วงนี้ไม่ได้ และไม่ได้หมายความว่าไม่มีแข่งครับ' : `ไม่พบคู่${data.finished ? 'ที่จบแล้ว' : data.scheduled ? 'ที่ยังไม่เริ่ม' : data.live ? 'ที่กำลังแข่ง' : ''}ตามคำค้น วันที่ ${data.date} ในข้อมูลผู้ให้บริการครับ ลองระบุทีม หรือเปลี่ยนวันภายในช่วงที่แพ็กเกจรองรับได้ครับ`, false);
      }
      block.append(element('p', 'football-summary', `${data.upcoming ? 'คู่ยังไม่เริ่ม · วันนี้และพรุ่งนี้' : data.live ? 'คู่ที่กำลังแข่ง' : `${data.finished ? 'คู่ที่จบแล้ว' : data.scheduled ? 'คู่ที่ยังไม่เริ่ม' : 'โปรแกรม / ผล'} วันที่ ${data.date}`} · พบ ${data.total} คู่ · หน้า ${data.page}`));
      if (data.scheduleNote) block.append(element('p', 'football-note', data.scheduleNote));
      data.fixtures.forEach(fixture => block.append(fixtureCard(fixture)));
      if (data.hasMore) {
        const more = element('button', 'football-more', 'ดูคู่เพิ่มเติม →'); more.type = 'button';
        more.addEventListener('click', () => respond('ดูคู่เพิ่มเติม', null, { ...request, page: String(data.page + 1) }));
        block.append(more);
      }
    } else {
      lastFixtureId = data.fixture.id;
      block.append(fixtureCard(data.fixture, data.kind === 'fixture'));
      if (data.kind === 'lineup') {
        block.append(element('h3','football-prediction-title',data.status === 'ready' ? 'Line-up ครบทั้งสองทีมแล้ว' : data.status === 'partial' ? 'Line-up มีข้อมูลบางส่วน' : 'ยังไม่มี Line-up ในข้อมูลผู้ให้บริการ'));
        const chelseaLeague = data.fixture.league?.name === 'Premier League' &&
          (data.fixture.home.id === 49 || data.fixture.away.id === 49);
        if (chelseaLeague && data.fixture.status === 'NS') {
          const announcement = Date.parse(data.fixture.date) - 75 * 60000;
          if (Number.isFinite(announcement)) {
            const format = value => new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(value);
            block.append(element('p','football-note', 'พรีเมียร์ลีกเปิดรายชื่อก่อนเตะ 75 นาที (' + format(announcement) + ' เวลาไทย) ข้อมูลในบอตอาจตามมาทีหลัง'));
          }
        } else if (data.expectedWindow) {
          const format = value => new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
          block.append(element('p','football-note',`ช่วงที่ API มักเริ่มมีข้อมูล: ${format(data.expectedWindow.from)} ถึง ${format(data.expectedWindow.to)} เวลาไทย (ไม่ยืนยันเวลาประกาศ)`));
        }
        data.lineups.forEach(team => {
          const section = element('section','football-card');
          section.append(element('h3','',team.team.name));
          if (!team.available) section.append(element('p','football-note','ยังไม่มีรายชื่อของทีมนี้ อาจยังไม่ประกาศหรืออยู่นอกความครอบคลุม'));
          else {
            section.append(element('p','football-note',`แผน: ${team.formation || 'ยังไม่มีข้อมูล'} · โค้ช: ${team.coach || 'ยังไม่มีข้อมูล'}`));
            [['ตัวจริง',team.starters],['ตัวสำรอง',team.substitutes]].forEach(([label,players])=>{
              section.append(element('h4','',`${label} (${players.length})`));
              const list=element('ul','');
              players.forEach(p=>list.append(element('li','',`${p.number ?? '–'} · ${p.name}${p.position ? ' · '+p.position : ''}`)));
              section.append(list);
            });
          }
          block.append(section);
        });
        if (chelseaLeague && data.status !== 'ready') {
          const official = element('a','football-more','ตรวจรายชื่อจาก Chelsea FC ↗');
          official.href = 'https://www.chelseafc.com/en/matches/mens-fixtures-and-results';
          official.target = '_blank'; official.rel = 'noopener noreferrer';
          block.append(official);
        } else if (!chelseaLeague) block.append(element('p','football-note',data.note));
        const retry=element('button','football-more','ตรวจ Line-up อีกครั้ง'); retry.type='button';
        retry.addEventListener('click',()=>respond('ตรวจ Line-up อีกครั้ง',null,{mode:'lineup',fixture:String(data.fixture.id)}));
        block.append(retry);
      }
    }
    const updated = new Date(data.fetchedAt);
    const time = Number.isFinite(updated.getTime()) ? new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(updated) : 'ไม่ทราบเวลา';
    block.append(element('small', 'football-source', `${data.source} · ดึงข้อมูล ${time} เวลาไทย\nครอบคลุมตามลีก/แพ็กเกจ อาจมีความล่าช้า`));
    log.append(block); return block;
  }
  let answersLoaded = false;
  async function loadPublishedAnswers() {
    if (answersLoaded) return;
    answersLoaded = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(config.supabaseUrl + '/rest/v1/bot_knowledge?select=slug,question,answer&is_published=eq.true', {
        method: 'GET',
        headers: { apikey: config.publishableKey },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal
      });
      if (!response.ok) throw new Error('Answers unavailable');
      const rows = await response.json();
      if (Array.isArray(rows)) rows.forEach(row => {
        if (typeof row.slug === 'string' && typeof row.answer === 'string' && row.answer.length <= 4000) knowledge.set(row.slug, row);
      });
    } catch {
      // The supplied website facts remain available without a network connection.
      answersLoaded = false;
    } finally { clearTimeout(timer); }
  }

  // Share one canonical request with other visitors via the existing CDN cache.
  const livePanel = element('section', 'football-card');
  livePanel.setAttribute('aria-label', 'สกอร์สดเชลซี');
  const liveTitle = element('h3', 'football-prediction-title', 'สกอร์สดเชลซี');
  const liveBody = element('p', 'football-summary', 'กำลังตรวจโปรแกรม…');
  const liveStamp = element('small', 'football-source', '');
  liveBody.setAttribute('role', 'status');
  const featuredActions = element('div', 'football-card-actions');
  const featuredLineup = element('button', '', 'ดู Line-up');
  featuredLineup.type = 'button';
  featuredLineup.disabled = true;
  featuredLineup.addEventListener('click', () => respond('ดู Line-up เชลซี', null, {mode:'featured-lineup'}));
  featuredActions.append(featuredLineup);
  livePanel.append(liveTitle, liveBody, liveStamp, featuredActions);
  dialog.querySelector('.chat-tools').after(livePanel);
  const matchClock = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const matchDate = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Bangkok',
    year: 'numeric', month: '2-digit', day: '2-digit'});
  function featuredParams(start) {
    return {mode:'fixtures', date:matchDate.format(start), teams:'["Chelsea"]', page:'1'};
  }
  function findFeaturedFixture(data, start) {
    return data.fixtures?.find(f => (f.home?.id === 49 || f.away?.id === 49)
      && Math.abs(Date.parse(f.date) - start) <= 30*60000);
  }
  const LIVE_WINDOW = 165 * 60000;
  const REFRESH = 120000;
  let liveGeneration = 0, liveTimer, liveController, selectedMatch, lastScore;
  function setLive(text, stamp = '') {
    if (liveBody.textContent !== text) liveBody.textContent = text;
    if (liveStamp.textContent !== stamp) liveStamp.textContent = stamp;
  }
  function stopLive() {
    liveGeneration++;
    clearTimeout(liveTimer);
    liveController?.abort();
  }
  function queueLive(generation, ms) {
    liveTimer = setTimeout(() => updateLive(generation), Math.max(1000, ms));
  }
  async function updateLive(generation) {
    const active = () => generation === liveGeneration && dialog.open && !document.hidden;
    if (!active()) return;
    if (!selectedMatch) {
      try {
        const {loadChelseaWeek, kickoff} = await import('./chelsea-week.mjs');
        const schedule = await loadChelseaWeek();
        if (!active()) return;
        if (schedule.stale) throw new Error('stale schedule');
        const candidates = [...schedule.fixtures, schedule.nextFixture].filter(f =>
          f && f.timeConfirmed !== false && Number.isFinite(Date.parse(f.date)));
        selectedMatch = candidates.filter(f => Date.parse(f.date) + LIVE_WINDOW >= Date.now())
          .sort((a,b) => Date.parse(a.date) - Date.parse(b.date))[0];
        if (!selectedMatch) {
          setLive('ยังไม่พบโปรแกรมพรีเมียร์ลีกเชลซีที่ยืนยันเวลาแล้ว', 'ตารางจาก Chelsea FC');
          return;
        }
        featuredLineup.disabled = false;
        if (Date.now() < Date.parse(selectedMatch.date)) {
          setLive(selectedMatch.home + ' พบ ' + selectedMatch.away + ' · ' + kickoff(selectedMatch),
            'สกอร์จะเริ่มอัปเดตเมื่อถึงเวลาแข่ง');
        }
      } catch {
        if (active()) setLive('ยังตรวจโปรแกรมเพื่อเปิดสกอร์สดไม่ได้', 'ลองเปิด Bot Chelsea อีกครั้ง');
        return;
      }
    }
    const start = Date.parse(selectedMatch.date);
    const remaining = start - Date.now();
    if (remaining > 0) { queueLive(generation, Math.min(remaining + 1000, 900000)); return; }
    if (Date.now() > start + LIVE_WINDOW) {
      if (!lastScore) setLive('ยังไม่มีผลที่ยืนยันจากผู้ให้บริการ', 'ตรวจผลล่าสุดได้ที่ Chelsea FC');
      else setLive(lastScore.text, lastScore.stamp + ' · หยุดอัปเดตอัตโนมัติแล้ว');
      return;
    }
    const controller = new AbortController();
    liveController = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const url = new URL(config.footballEndpoint || '/api/football', location.origin);
      url.search = new URLSearchParams(featuredParams(start));
      const response = await fetch(url, {credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal});
      if (!response.ok) throw new Error('score service unavailable');
      const data = await response.json();
      if (!active()) return;
      const fixture = findFeaturedFixture(data, start);
      if (!fixture) {
        setLive(lastScore?.text || 'ผู้ให้บริการยังไม่ส่งข้อมูลคู่นี้',
          lastScore ? lastScore.stamp + ' · กำลังรอข้อมูลใหม่' : 'จะลองตรวจอีกครั้งอัตโนมัติ');
        queueLive(generation, REFRESH);
        return;
      }
      const h = fixture.goals?.home, a = fixture.goals?.away;
      const score = !['NS','TBD','PST','CANC'].includes(fixture.status) && Number.isInteger(h) && Number.isInteger(a);
      const minute = !fixture.finished && Number.isInteger(fixture.elapsed) ? ' ' + fixture.elapsed + '′' : '';
      const p = fixture.penalties;
      const penalties = fixture.status === 'PEN' && Number.isInteger(p?.home) && Number.isInteger(p?.away) ? ' (จุดโทษ ' + p.home + '–' + p.away + ')' : '';
      const text = fixture.home.name + (score ? ' ' + h + '–' + a + ' ' : ' พบ ') + fixture.away.name
        + penalties + ' · ' + (statusText[fixture.status] || 'รอยืนยันสถานะ') + minute;
      const updated = Date.parse(data.fetchedAt);
      const delta = fixture.home.id === 49 ? h - a : a - h;
      const summary = !score ? '' : fixture.finished
        ? (fixture.status === 'PEN' ? '' : delta > 0 ? ' · เชลซีชนะ' : delta < 0 ? ' · เชลซีแพ้' : ' · เชลซีเสมอ')
        : delta > 0 ? ' · เชลซีนำ' : delta < 0 ? ' · เชลซีตาม' : ' · เสมอกัน';
      const stamp = 'API-Football' + (Number.isFinite(updated) ? ' · ข้อมูล ณ ' + matchClock.format(updated) + ' น. เวลาไทย' : '')
        + (fixture.finished ? '' : ' · อาจช้ากว่าเกมจริง');
      lastScore = {text: text + summary, stamp};
      setLive(lastScore.text, stamp);
      if (!fixture.finished && !['PST','CANC','ABD'].includes(fixture.status)) queueLive(generation, REFRESH);
    } catch {
      if (!active()) return;
      setLive(lastScore?.text || 'ยังดึงสกอร์สดไม่ได้',
        lastScore ? lastScore.stamp + ' · สกอร์ล่าสุดที่ได้รับ; ยังอัปเดตไม่ได้' : 'จะลองเชื่อมใหม่อัตโนมัติ');
      queueLive(generation, 240000);
    } finally {
      clearTimeout(timeout);
      if (liveController === controller) liveController = null;
    }
  }
  function startLive() {
    stopLive();
    selectedMatch = null;
    featuredLineup.disabled = true;
    lastScore = null;
    setLive('กำลังตรวจโปรแกรม…');
    updateLive(liveGeneration);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLive();
    else if (dialog.open) startLive();
  });

  let returnFocus = launcher;
  function openBot(trigger) {
    if (dialog.open) return;
    returnFocus = trigger;
    if (!opened) { reset(); opened = true; }
    dialog.showModal();
    startLive();
    launcher.setAttribute('aria-expanded', 'true');
    trigger.setAttribute('aria-expanded', 'true');
    loadPublishedAnswers();
    (touch.matches ? closeButton : input).focus({ preventScroll: true });
  }
  launcher.addEventListener('click', () => openBot(launcher));
  const homeSchedule = document.querySelector('#home-match-load');
  if (homeSchedule) {
    const shortcut = element('button', 'button button-outline', 'ดูสกอร์สดเชลซี');
    shortcut.type = 'button';
    shortcut.id = 'home-match-live';
    shortcut.setAttribute('aria-haspopup', 'dialog');
    shortcut.setAttribute('aria-controls', dialog.id);
    shortcut.setAttribute('aria-expanded', 'false');
    shortcut.addEventListener('click', () => openBot(shortcut));
    homeSchedule.after(shortcut);
  }
  closeButton.addEventListener('click', () => dialog.close());
  dialog.querySelector('.chat-reset').addEventListener('click', reset);
  dialog.addEventListener('close', () => { stopLive(); launcher.setAttribute('aria-expanded', 'false'); returnFocus.setAttribute('aria-expanded', 'false'); returnFocus.focus({ preventScroll: true }); });
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (busy || !text || text.length > 500) return;
    if (touch.matches) input.blur();
    respond(text);
  });
})();
