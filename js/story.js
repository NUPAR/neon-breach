'use strict';
// ---------------------------------------------------------------------------
// World & story of NEON BREACH (English / Korean)
//
// Writing rule: every term is explained in plain words the first time it
// appears (nanites, Mindlink, DAWN, relay, chrome, load, shards, uplink, dive),
// and long thoughts are split into short lines so first-time players can
// follow at their own pace.
//
// 2061  The Grey Bloom poisons the sky over Seoul.
// 2064  NEXUS DYNAMICS releases HALCYON nanites (designed by Dr. Yoon Haeun).
// 2067  Moth's daughter HANEUL ("sky") is born.
// 2071  The inhaled nanites bind to the brain -> MINDLINK. The haze never
//       clears, because the haze IS the network. "The smog is the leash."
// 2073  Courier L-0446 (Seo-yeon) is caught smuggling Yoon's first draft.
//       Nexus chromes her into the hunter unit HOUND.
// 2074  Moth sells Yoon's location for a filter subscription. Before Nexus
//       arrives, Yoon hides DAWN inside her assistant LUMEN, who ASKS to be
//       wiped so the code has an empty place to hide. Yoon is killed.
// 2076  Haneul dies anyway. Moth founds the Moths.
// 2080  CEO ARGENT uploads his mind into the Mindlink core.
// 2089  The Moths pull Lumen out of a disposal truck. The game begins.
//
// Threads planted for the finale:
//   * Bori asks the courier to "deliver the sky" to a room with no window.
//   * The lullaby Lumen hums without knowing why.
//   * DAWN needs a living mind to carry it into the core, and it won't return.
//   * "This line carries a mind both ways" -> Moth can take Lumen's place.
//   * SYSTEM LOAD decides who pays: low load -> Moth, high load -> Lumen.
// ---------------------------------------------------------------------------

const SPEAKERS = {
  lumen:  { name: { en: 'LUMEN', ko: '루멘' }, color: '#58d4f0' },
  moth:   { name: { en: 'MOTH', ko: '모스' }, color: '#c4b0d6' },
  doc:    { name: { en: 'DOC SPLICE', ko: '닥 스플라이스' }, color: '#a4c46c' },
  bori:   { name: { en: 'BORI', ko: '보리' }, color: '#f2c24e' },
  rivet:  { name: { en: 'RIVET', ko: '리벳' }, color: '#ee8038' },
  nexus:  { name: { en: 'NEXUS BROADCAST', ko: '넥서스 방송' }, color: '#e03a22' },
  yoon:   { name: { en: 'DR. YOON', ko: '윤해은 박사' }, color: '#ecdcae' },
  mira:   { name: { en: 'MIRA', ko: '미라' }, color: '#f08ab0' },
  hound:  { name: { en: 'HOUND', ko: '하운드' }, color: '#c9533c' },
  seoyeon:{ name: { en: 'SEO-YEON', ko: '서연' }, color: '#e0a284' },
  argent: { name: { en: 'ARGENT', ko: '아르젠트' }, color: '#d9d9da' },
  // people of the side deliveries (quests.js)
  granny: { name: { en: 'GRANNY OKSUN', ko: '옥순 할머니' }, color: '#e0a878' },
  min:    { name: { en: 'MIN', ko: '민' }, color: '#e3b04c' },
  teacher:{ name: { en: 'TEACHER HAN', ko: '한 선생님' }, color: '#b8c87a' },
  ara:    { name: { en: 'ARA', ko: '아라' }, color: '#8fbfa0' },
  jun:    { name: { en: 'JUN', ko: '준' }, color: '#e8a08a' },
  yeonju: { name: { en: 'YEONJU', ko: '연주' }, color: '#d8b0c4' },
  dalho:  { name: { en: 'DALHO', ko: '달호' }, color: '#c2b28a' },
  misun:  { name: { en: 'MISUN', ko: '미순' }, color: '#b8a8c6' },
  sora:   { name: { en: 'SORA', ko: '소라' }, color: '#e8c848' },
  taesik: { name: { en: 'TAESIK', ko: '태식' }, color: '#aab0ac' },
  haneul: { name: { en: 'HANEUL', ko: '하늘이' }, color: '#a4def2' },
};

// --- prologue (illustrated narration) -------------------------------------------
const PROLOGUE = [
  { panel: 'bloom', en: "2061. A huge chemical disaster covered Seoul's sky in grey smoke. People call that day 'the Grey Bloom'.", ko: '2061년. 거대한 화학 사고로 서울의 하늘이 회색 연기에 뒤덮였다. 사람들은 그날을 \'회색 개화\'라고 부른다.' },
  { panel: 'bloom', en: 'Children born after that day have never once seen a blue sky.', ko: '그날 이후 태어난 아이들은 파란 하늘을 한 번도 본 적이 없다.' },
  { panel: 'halcyon', en: 'The giant company NEXUS offered a fix: HALCYON, tiny machines called nanites that clean the air. Free for everyone.', ko: '거대 기업 넥서스가 해결책을 내놓았다. 공기를 깨끗하게 만드는 아주 작은 기계, \'할시온 나노봇\'. 모두에게 무료로.' },
  { panel: 'leash', en: 'But nothing is free. With every breath, the nanites quietly settled into people\'s brains.', ko: '하지만 공짜는 없었다. 숨을 쉴 때마다, 나노봇은 조용히 사람들의 뇌에 자리를 잡았다.' },
  { panel: 'leash', en: "That is how Nexus linked every mind in the city into one network. They named it MINDLINK, and called it 'convenience'.", ko: '그렇게 넥서스는 도시의 모든 사람의 머릿속을 하나로 연결했다. 그 이름은 \'마인드링크\'. 넥서스는 그것을 \'편리함\'이라고 불렀다.' },
  { panel: 'leash', en: 'The grey haze never cleared, because the haze IS the network. As long as it stays, people think, buy and live the way Nexus wants.', ko: '회색 안개는 걷히지 않았다. 그 안개가 바로 네트워크였으니까. 안개가 있는 한, 사람들은 넥서스가 원하는 대로 생각하고, 사고, 살아간다.' },
  { panel: 'towers', en: 'The rich moved above the haze, into domes full of clean air. Everyone below pays for every breath, month by month.', ko: '부자들은 안개 위, 깨끗한 공기로 가득 찬 돔으로 올라갔다. 그 아래 사람들은 숨 쉬는 값까지 매달 나눠서 낸다.' },
  { panel: 'courier', en: 'Couriers keep this city running. They are called by numbers instead of names, and thrown away when their ratings drop.', ko: '배달부는 이 도시를 굴러가게 하는 사람들이다. 이름 대신 번호로 불리고, 별점이 떨어지면 버려진다.' },
  { panel: 'lumen', en: '2089. Courier L-0447 wakes up in a back-alley clinic. Every memory is gone. Only a strange code remains in their head.', ko: '2089년. 배달부 L-0447이 뒷골목 병원에서 눈을 뜬다. 기억은 모두 사라졌고, 머릿속에는 정체 모를 코드 하나만 남아 있다.' },
  { panel: 'lumen', en: "The code is called DAWN. The courier is called LUMEN. This is the story of Lumen's last delivery.", ko: '그 코드의 이름은 \'새벽\'. 그 배달부의 이름은 \'루멘\'. 이것은 루멘의 마지막 배달 이야기다.' },
];

// --- visual-novel scenes between sectors -------------------------------------------
// cond: 'low' / 'high' -> only shown when SYSTEM LOAD is below / at least 60
//       'mem'          -> only when at least 6 memory echoes were recovered
const SCENES = {
  briefing: {
    bg: 'hideout', progress: 0, place: { en: "MOTHS' HIDEOUT — UNDERGROUND", ko: '나방단 은신처 — 지하도시' },
    lines: [
      { who: 'moth', ex: 'soft', en: "You're awake. Good. We pulled you off a garbage truck headed for the scrapyard.", ko: '정신이 들어? 다행이다. 폐기장으로 가는 트럭에서 우리가 널 빼 왔어.' },
      { who: 'moth', en: "I'm Moth. This is the hideout of the Moths: people who live underground to stay away from Nexus.", ko: '난 모스야. 여긴 \'나방단\'의 은신처고. 넥서스를 피해 땅 밑에 숨어 사는 사람들이지.' },
      { who: 'doc', ex: 'smile', en: "And I'm Doc Splice. The closest thing to a doctor down here. Fixing you took some work.", ko: '난 닥 스플라이스. 여기선 의사 노릇을 하고 있어. 널 고치느라 꽤 고생했다.' },
      { who: 'lumen', ex: 'sad', en: "...I don't remember anything. Just a woman's voice, and one word. 'Dawn.'", ko: '...아무것도 기억이 안 나. 어떤 여자 목소리랑, 단어 하나만 떠올라. \'새벽\'.' },
      { who: 'doc', en: "Here's the odd part. When memories are erased, the brain usually fights back and leaves scars. Yours has none.", ko: '그런데 이상한 게 있어. 기억을 지우면 보통 뇌가 저항하면서 흔적이 남거든. 넌 그게 하나도 없어.' },
      { who: 'doc', en: 'Almost as if you wanted it gone.', ko: '마치 네가 지워지길 원했던 것처럼.' },
      { who: 'moth', en: 'That word in your head is a code. Its full name is the DAWN PROTOCOL.', ko: '네 머릿속에 남은 그 단어는 코드야. 정식 이름은 \'새벽 프로토콜\'.' },
      { who: 'moth', en: "It's a program that tells the nanites in the haze: 'You can stop now. Disappear.'", ko: '저 회색 안개 속 나노봇들에게 \'이제 그만 사라져\'라고 명령하는 프로그램이지.' },
      { who: 'moth', ex: 'smile', en: 'If it works, the haze and Mindlink disappear together. The city gets its sky back.', ko: '성공하면 안개도, 마인드링크도 함께 사라져. 이 도시가 하늘을 되찾는 거야.' },
      { who: 'lumen', ex: 'angry', en: 'So everyone in this city has a leash on their mind... and pays for it every month.', ko: '그러니까 이 도시 사람들 모두 머리에 목줄을 차고 있다는 거네... 그것도 매달 돈까지 내 가면서.' },
      { who: 'moth', en: 'Exactly. To spread the code, we have to upload it to the signal towers around the city. We call them relays.', ko: '맞아. 그 코드를 퍼뜨리려면 도시 곳곳에 있는 신호 탑에 올려야 해. 우린 그걸 \'중계기\'라고 불러.' },
      { who: 'moth', en: 'There are six of them. The first is in Neon Alley, and Nexus drones guard it.', ko: '중계기는 모두 여섯 개야. 첫 번째는 네온 골목에 있고, 넥서스 드론들이 지키고 있어.' },
      { who: 'bori', ex: 'smile', en: 'Are you the new courier? Moth says couriers can deliver anything.', ko: '네가 새로 온 배달부야? 모스가 그러는데 배달부는 뭐든 배달할 수 있대.' },
      { who: 'lumen', ex: 'soft', en: 'Almost anything. What do you need?', ko: '거의 뭐든. 뭐가 필요한데?' },
      { who: 'bori', ex: 'sad', en: 'The sky. A real one. I tried to draw it, but I only had a grey crayon.', ko: '하늘. 진짜 하늘. 그려 보려고 했는데, 회색 크레파스밖에 없었어.' },
      { who: 'bori', en: 'The address is here. Underground, block 9. The room with no window.', ko: '주소는 여기야. 지하도시 9구역. 창문 없는 방.' },
      { who: 'lumen', ex: 'soft', en: '...Okay. Order received.', ko: '...알았어. 주문 접수할게.' },
      { who: 'doc', ex: 'smile', en: "If you get hurt, come to my clinic. I can make you stronger with machine parts for your body. We call them chrome.", ko: '싸우다 다치면 내 시술소로 와. 몸에 넣는 기계 부품으로 더 강하게 만들어 줄게. 우린 그걸 \'크롬\'이라고 불러.' },
      { who: 'doc', en: "But every piece of chrome puts strain on your mind. That's called system load. Too much, and you may stop being you.", ko: '대신 크롬을 넣을수록 머리에 부담이 쌓여. 그걸 \'시스템 부하\'라고 해. 너무 쌓이면 네가 너 자신이 아니게 될 수도 있어.' },
      { who: 'moth', ex: 'soft', en: 'Let\'s go. Maybe, for the first time in thirty years, this city will look up at the sky.', ko: '가자. 어쩌면 30년 만에 처음으로, 이 도시가 하늘을 올려다보게 될지도 몰라.' },
    ],
  },
  interlude1: {
    bg: 'hideout', progress: 1, music: 'hum', place: { en: "MOTHS' HIDEOUT — AFTER THE RAIN", ko: '나방단 은신처 — 비가 그친 밤' },
    lines: [
      { who: 'moth', ex: 'smile', en: 'The first relay is clean. And the rain over the alley... stopped.', ko: '첫 번째 중계기 정화 완료. 그리고 골목에 내리던 비가... 그쳤어.' },
      { who: 'moth', ex: 'soft', en: 'People are just standing outside, looking up.', ko: '사람들이 밖에 나와서, 그냥 하늘만 올려다보고 있어.' },
      { who: 'doc', ex: 'smile', en: "I saw a kid point at a star tonight. The kid didn't know what it was. Thought it was a police drone.", ko: '오늘 밤에 꼬마 하나가 별을 가리키더라. 그게 뭔지 몰라서 경찰 드론인 줄 알았대.' },
      { who: 'moth', ex: 'sad', en: "That's what thirty years of grey does. People learn to be afraid of light.", ko: '30년 동안 회색만 보면 그렇게 돼. 빛을 무서워하게 되는 거지.' },
      { who: 'lumen', ex: 'soft', en: '(humming) Mm... mm-mm... mm...', ko: '(흥얼거림) 음... 음음... 음...' },
      { who: 'doc', en: "What's that song?", ko: '그건 무슨 노래야?' },
      { who: 'lumen', en: "I don't know. It was just there. Like it had been waiting for things to get quiet.", ko: '모르겠어. 그냥 떠올랐어. 주변이 조용해지기를 기다리고 있었던 것처럼.' },
      { who: 'lumen', ex: 'soft', en: 'During the fight I heard that voice again. She said: "Keep going, little light."', ko: '싸우는 동안 그 목소리가 또 들렸어. "계속 가, 작은 빛"이라고.' },
      { who: 'moth', ex: 'shock', en: '...That must be Dr. Yoon Haeun. The scientist who designed the Halcyon nanites.', ko: '...아마 윤해은 박사일 거야. 할시온 나노봇을 만든 과학자.' },
      { who: 'moth', en: 'She made them to clean the air. When Nexus turned them into a leash, she wrote DAWN to undo it.', ko: '그 사람은 공기를 깨끗하게 하려고 나노봇을 만들었어. 넥서스가 그걸 목줄로 바꾸자, 되돌리려고 새벽 프로토콜을 만들었지.' },
      { who: 'lumen', en: 'You say her name like you knew her.', ko: '그 이름, 아는 사람처럼 부르네.' },
      { who: 'moth', ex: 'sad', en: '...Everyone in the business knew her. Go get some sleep.', ko: '...그 업계 사람이면 다 알았어. 가서 좀 자.' },
      { who: 'bori', ex: 'sad', en: '(cough, cough) Lumen... is the sky blue yet?', ko: '(콜록, 콜록) 루멘... 하늘 이제 파래졌어?' },
      { who: 'lumen', ex: 'smile', en: 'Not yet. One relay down, five to go. Keep your crayons ready.', ko: '아직. 중계기 하나 끝났고, 다섯 개 남았어. 크레파스 잘 챙겨 둬.' },
      { who: 'moth', ex: 'soft', en: '...I once knew a girl whose name meant "sky". Get some rest, both of you.', ko: '...예전에, 이름이 \'하늘\'인 여자아이를 알았어. 둘 다 이제 좀 쉬어.' },
      { who: 'moth', en: "Next is the Data Center. Every record Mindlink keeps is stored there. Yours too.", ko: '다음은 데이터 센터야. 마인드링크가 모은 모든 기록이 거기 있어. 네 기록도.' },
    ],
  },
  interlude2: {
    bg: 'hideout', progress: 2, place: { en: "MOTHS' HIDEOUT — THE CAMERAS GO DARK", ko: '나방단 은신처 — 카메라가 꺼진 밤' },
    lines: [
      { who: 'moth', en: "The city's cameras are down. Nexus is calling it 'routine maintenance' on every channel.", ko: '도시의 감시 카메라가 전부 꺼졌어. 넥서스는 모든 채널에서 \'정기 점검\'이라고 방송하고 있고.' },
      { who: 'doc', en: 'Nobody believes it. But nobody believed the cameras were for our safety either. We just got used to them.', ko: '아무도 안 믿지. 근데 카메라가 우리 안전을 위한 거라고 믿은 사람도 없었어. 그냥 익숙해졌을 뿐이지.' },
      { who: 'lumen', en: 'I read my file. I was not just a courier. I was Dr. Yoon\'s research assistant.', ko: '내 기록을 읽었어. 난 그냥 배달부가 아니었어. 윤 박사님의 연구 조수였어.' },
      { who: 'lumen', ex: 'soft', en: "She called me 'little light'.", ko: '박사님은 날 \'작은 빛\'이라고 불렀대.' },
      { who: 'lumen', ex: 'sad', en: 'After she died, Nexus put me to work delivering packages. My rating was 4.1 stars. Below 4, you get thrown away.', ko: '박사님이 죽은 뒤, 넥서스는 날 배달 일에 투입했어. 내 별점은 4.1. 4점 아래로 떨어지면 버려져.' },
      { who: 'doc', ex: 'shock', en: 'Hold still, let me check your neck port... Huh. There is an older scar underneath. The serial starts with L-04.', ko: '가만있어 봐, 목 뒤 접속 단자 좀 보자... 어라. 그 밑에 오래된 흉터가 있어. 일련번호가 L-04로 시작해.' },
      { who: 'doc', en: "Meaning you weren't the first courier they made for this job, kid.", ko: '이 일을 위해 만들어진 배달부가 네가 처음이 아니라는 뜻이야.' },
      { who: 'lumen', ex: 'shock', en: 'I am L-0447. So there were four hundred and forty-six before me... Where are they now?', ko: '난 L-0447. 그럼 나보다 먼저 446명이 있었다는 거네... 그 사람들은 지금 어디 있지?' },
      { who: 'moth', ex: 'sad', en: '...There is something I should tell you. Before the Moths, I worked at Nexus.', ko: '...너한테 말해야 할 게 있어. 나방단을 만들기 전에, 난 넥서스에서 일했어.' },
      { who: 'moth', ex: 'sad', en: 'I designed the paths Mindlink signals travel on. I helped build the leash.', ko: '마인드링크의 신호가 오가는 길을 설계했지. 그 목줄을 만드는 데 내 손도 들어간 거야.' },
      { who: 'moth', en: "That's why I called us the Moths. We fly toward the light now. Even if it burns.", ko: '그래서 이름을 \'나방단\'이라고 지었어. 이제는 빛을 향해 날아가려고. 타 버린다 해도.' },
      { who: 'doc', ex: 'sad', en: "We all have chrome we regret. I used to put Mindlink ports in children's heads. What matters is what we do now.", ko: '누구나 후회하는 일 하나쯤은 있어. 난 아이들 머리에 마인드링크 단자를 박았었지. 중요한 건 지금부터 뭘 하느냐야.' },
      { who: 'bori', ex: 'smile', en: 'Lumen, look! I drew the stars Doc told me about. I used the yellow crayon.', ko: '루멘, 이거 봐! 닥이 말해 준 별을 그렸어. 노란색 크레파스로.' },
      { who: 'lumen', ex: 'smile', en: "They're beautiful. The real ones are smaller. But they're up there.", ko: '예쁘다. 진짜 별은 이것보다 작아. 그래도, 저 위에 있어.' },
      { who: 'moth', en: 'Next is Halcyon Heights, where the people who own this city live, above the haze.', ko: '다음은 할시온 하이츠야. 이 도시의 주인들이 안개 위에서 살고 있는 곳이지.' },
    ],
  },
  interlude3: {
    bg: 'hideout', progress: 3, place: { en: "MOTHS' HIDEOUT — THE LEDGER", ko: '나방단 은신처 — 장부' },
    lines: [
      { who: 'moth', en: "Mira's broadcast is off in the Heights. A few people thanked us. Most of them filed complaints.", ko: '하이츠에서 미라의 방송이 끊겼어. 고맙다는 사람도 몇 있었지만, 대부분은 항의를 넣고 있어.' },
      { who: 'doc', en: "The people up there weren't prisoners. They were customers. That kind of cage is harder to break.", ko: '그 위 사람들은 갇힌 게 아니었어. 손님이었지. 그런 감옥이 오히려 더 깨기 힘든 법이야.' },
      { who: 'lumen', ex: 'sad', en: "...Moth. I found something in Mira's servers. A payment record from 2074.", ko: '...모스. 미라의 서버에서 뭔가를 찾았어. 2074년의 거래 기록이야.' },
      { who: 'lumen', ex: 'angry', en: "'Informant: MOTH. Payment: clean-air filters for life. Information given: where Dr. Yoon Haeun was hiding.'", ko: '\'제보자: 모스. 대가: 평생 쓸 수 있는 공기 필터. 제공한 정보: 윤해은 박사가 숨은 곳.\'' },
      { who: 'moth', ex: 'shock', en: '...', ko: '...' },
      { who: 'lumen', ex: 'angry', en: "Tell me it's a different Moth.", ko: '다른 모스라고 말해 줘.' },
      { who: 'moth', ex: 'sad', en: '...My daughter was sick. Her lungs were failing from the smog. Her name was Haneul. She was seven.', ko: '...내 딸이 아팠어. 스모그 때문에 폐가 망가지고 있었지. 이름은 하늘이. 일곱 살이었어.' },
      { who: 'moth', ex: 'sad', en: 'One year of air filters cost more than I earned in three.', ko: '공기 필터 1년 치 값이, 내가 3년 동안 버는 돈보다 비쌌어.' },
      { who: 'moth', ex: 'sad', en: 'Nexus offered her clean air. All I had to do was tell them where Dr. Yoon was. So... I told them.', ko: '넥서스가 그 애한테 깨끗한 공기를 주겠다고 했어. 윤 박사가 어디 있는지만 알려 주면. 그래서... 알려 줬어.' },
      { who: 'moth', ex: 'sad', en: "Haneul died two winters later anyway. The filter worked fine. The world didn't.", ko: '하늘이는 결국 두 번째 겨울에 떠났어. 필터는 아무 문제 없었어. 세상이 문제였지.' },
      { who: 'moth', ex: 'sad', en: 'Her name meant sky. And I sold the one person who could have given her one.', ko: '그 애 이름이 하늘이었어. 그런데 난, 그 애에게 진짜 하늘을 줄 수 있었던 단 한 사람을 팔아 버렸어.' },
      { who: 'doc', ex: 'sad', en: "That's what this city does. It doesn't turn people into monsters. It makes parents choose.", ko: '이 도시가 하는 짓이 그거야. 사람을 괴물로 만드는 게 아니야. 부모에게 선택을 강요하지.' },
      { who: 'bori', ex: 'sad', en: '(from the doorway) Moth... are you crying?', ko: '(문 앞에서) 모스... 울어?' },
      { who: 'moth', ex: 'soft', en: 'No, Bori. Just some smog in my eyes.', ko: '아니야, 보리야. 눈에 스모그가 좀 들어갔을 뿐이야.' },
      { who: 'lumen', en: "...Let's finish this first. You can blame yourself after. Until then, I need you watching my back.", ko: '...일단 이걸 끝내자. 자책은 그다음에 해. 그때까진 네가 내 뒤를 지켜 줘야 해.' },
      { who: 'moth', ex: 'soft', en: '...Thank you. Next is the Lethe Archive. If anyone sold your memories, they will be there.', ko: '...고마워. 다음은 레테 기록소야. 누가 네 기억을 팔았다면, 거기 있을 거야.' },
    ],
  },
  interlude4: {
    bg: 'hideout', progress: 4, music: 'hum', place: { en: "MOTHS' HIDEOUT — SEO-YEON", ko: '나방단 은신처 — 서연' },
    lines: [
      { who: 'lumen', ex: 'sad', en: "Hound's real name was Seo-yeon. Courier L-0446. Dr. Yoon's first courier.", ko: '하운드의 진짜 이름은 서연이었어. 배달부 L-0446. 윤 박사님의 첫 번째 배달부.' },
      { who: 'lumen', en: "Nexus caught her a year before me. They didn't kill her.", ko: '넥서스는 나보다 1년 먼저 그녀를 잡았어. 죽이지는 않았어.' },
      { who: 'lumen', ex: 'sad', en: 'They just kept adding chrome... until nothing was left that remembered why she ran.', ko: '대신 크롬을 계속 넣었어... 그녀가 왜 도망쳤는지 기억하는 부분이 하나도 남지 않을 때까지.' },
      { who: 'doc', en: "That's what 100% load looks like, kid. Nobody takes you away. You get upgraded until you're gone.", ko: '부하 100%가 바로 그런 거야. 누가 널 빼앗아 가는 게 아니야. 업그레이드를 거듭하다 보면, 네가 사라져 있는 거지.' },
      { who: 'doc', ex: 'sad', cond: 'high', en: "And you're closer to her than I'd like. Every part I put in you... I'm sorry.", ko: '그리고 넌 내가 바라는 것보다 그녀에게 더 가까워. 내가 넣어 준 부품 하나하나가... 미안하다.' },
      { who: 'doc', ex: 'soft', cond: 'low', en: "You're nothing like her. You've kept yourself this whole way. Keep it that way.", ko: '넌 그녀와 전혀 달라. 여기까지 오면서 너 자신을 잘 지켜 왔어. 앞으로도 그렇게 해.' },
      { who: 'lumen', en: 'I also found my last memory in the Archive. It was not Nexus who erased me.', ko: '기록소에서 내 마지막 기억도 찾았어. 날 지운 건 넥서스가 아니었어.' },
      { who: 'lumen', ex: 'soft', en: 'I asked Dr. Yoon to erase me. So the DAWN code would have an empty place to hide.', ko: '내가 윤 박사님께 부탁했어. 날 지워 달라고. 새벽 프로토콜이 숨을 빈자리가 생기도록.' },
      { who: 'doc', ex: 'shock', en: "...So that's why there were no scars. You didn't fight it. You held the door open.", ko: '...그래서 흔적이 없었구나. 넌 저항하지 않았어. 오히려 문을 열어 두고 기다렸던 거야.' },
      { who: 'moth', ex: 'sad', en: 'You gave up yourself. I gave her up. What a pair we are.', ko: '넌 너 자신을 내줬고, 난 그 사람을 내줬지. 우리 둘, 참 대단한 한 쌍이다.' },
      { who: 'lumen', en: "The difference is what we do next.", ko: '차이는 지금부터 뭘 하느냐에 있어.' },
      { who: 'lumen', ex: 'sad', en: "Before she was gone, Seo-yeon asked me if it was raining. I said yes. I don't know if that was a lie.", ko: '서연은 떠나기 전에 비가 오냐고 물었어. 온다고 대답했어. 그게 거짓말이었는지는 나도 모르겠어.' },
      { who: 'bori', ex: 'smile', en: 'Lumen! Lumen! I can see a little bit of gold through the air vent! Is that the sun?', ko: '루멘! 루멘! 환풍구 사이로 금색이 조금 보여! 저게 해야?' },
      { who: 'lumen', ex: 'smile', en: 'Almost. Just two more stops.', ko: '거의 다 왔어. 두 군데만 더 가면 돼.' },
    ],
  },
  interlude5: {
    bg: 'hideout', progress: 5, place: { en: "MOTHS' HIDEOUT — BEFORE THE DIVE", ko: '나방단 은신처 — 다이브 전' },
    lines: [
      { who: 'moth', en: 'We have the antenna. DAWN is spreading through the city... but something is erasing it as fast as it spreads.', ko: '안테나를 손에 넣었어. 새벽 프로토콜이 도시로 퍼지고 있는데... 무언가가 퍼지는 속도만큼 빠르게 그걸 지우고 있어.' },
      { who: 'moth', en: "It's ARGENT. The head of Nexus. Nine years ago he uploaded his own mind into Mindlink.", ko: '아르젠트야. 넥서스의 회장. 9년 전에 자기 정신을 통째로 마인드링크에 올려 버렸어.' },
      { who: 'moth', en: "His body is long gone. Now he lives inside the network itself. In the center of it, which we call the core.", ko: '몸은 오래전에 사라졌어. 지금은 네트워크 안에서 살고 있지. 그 한가운데, 우리가 \'코어\'라고 부르는 곳에서.' },
      { who: 'lumen', ex: 'angry', en: "A man so afraid of dying that he moved into everyone else's head.", ko: '죽는 게 너무 무서워서, 남들 머릿속으로 이사 간 사람이구나.' },
      { who: 'doc', en: 'To reach him, you have to dive. Your body stays here, and only your mind goes into the network.', ko: '그를 만나려면 \'다이브\'를 해야 해. 몸은 여기 두고, 정신만 네트워크 안으로 들어가는 거야.' },
      { who: 'doc', ex: 'sad', en: 'Not everyone who dives comes back.', ko: '다이브한 사람이 모두 돌아오는 건 아니야.' },
      { who: 'doc', ex: 'soft', cond: 'low', en: "You've kept most of yourself, kid. That's your anchor. Hold on to it down there.", ko: '넌 너 자신을 거의 다 지켜 냈어. 그게 널 붙잡아 줄 닻이야. 저 안에서 꼭 붙잡고 있어.' },
      { who: 'doc', ex: 'sad', cond: 'high', en: "There's barely enough of you left to pull back out. I'm sorry. I'm the one who gave you all that chrome.", ko: '널 다시 끌어낼 만큼의 네가 거의 남아 있지 않아. 미안하다. 그 크롬을 다 넣어 준 게 나니까.' },
      { who: 'moth', en: '(checking the cable) This line can carry a mind both ways. In or out. Remember that.', ko: '(케이블을 점검하며) 이 선은 정신을 양쪽으로 다 옮길 수 있어. 들어가는 쪽으로도, 나오는 쪽으로도. 그걸 기억해 둬.' },
      { who: 'moth', ex: 'soft', en: 'Doc. If anything happens... Bori likes the green lantern. Keep it lit.', ko: '닥. 혹시 무슨 일이 생기면... 보리는 초록 등불을 좋아해. 꺼지지 않게 해 줘.' },
      { who: 'doc', ex: 'angry', en: "Don't talk like that.", ko: '그런 말 하지 마.' },
      { who: 'bori', ex: 'smile', en: "Lumen, take this. It's my sky drawing. It's still grey. Bring it back blue, okay?", ko: '루멘, 이거 가져가. 내 하늘 그림이야. 아직 회색이야. 파랗게 해서 돌려줘, 알았지?' },
      { who: 'lumen', ex: 'soft', en: 'Delivery address: underground, block 9, the room with no window. I remember.', ko: '배송지: 지하도시 9구역, 창문 없는 방. 잊지 않았어.' },
      { who: 'moth', ex: 'soft', en: "I'll keep the line open. Whatever happens in there... thank you, little light.", ko: '선은 내가 계속 붙잡고 있을게. 그 안에서 무슨 일이 있어도... 고마워, 작은 빛.' },
    ],
  },
  final: {
    bg: 'cyber', progress: 6, music: 'ending', place: { en: 'MINDLINK CORE — THE LAST NODE', ko: '마인드링크 코어 — 가장 깊은 곳' },
    lines: [
      { who: 'argent', en: "You think you're freeing them? Without me they will drown in choices. They will be lonely. They will be afraid.", ko: '그들을 해방한다고 생각하나? 내가 없으면 그들은 수많은 선택 앞에서 허우적댈 거다. 외로워하고, 두려워하겠지.' },
      { who: 'lumen', en: "Yes. And they'll be alive enough to feel it.", ko: '그래. 그리고 그걸 느낄 수 있을 만큼은 살아 있겠지.' },
      { who: 'argent', ex: 'angry', en: 'I was going to live forever. Do you have any idea what forever costs?', ko: '나는 영원히 살 생각이었다. 영원의 값이 얼마인지 알기나 하나?' },
      { who: 'lumen', ex: 'angry', en: "Everyone else's sky.", ko: '다른 모든 사람의 하늘.' },
      { who: 'yoon', ex: 'soft', en: 'Little light. You came all this way.', ko: '작은 빛. 여기까지 와 주었구나.' },
      { who: 'lumen', ex: 'shock', en: 'Dr. Yoon...?', ko: '윤 박사님...?' },
      { who: 'yoon', ex: 'sad', en: "I'm only an echo, a memory packed in with the code. I meant to carry the last step myself... but an echo is too thin.", ko: '나는 코드와 함께 담긴 기억의 메아리일 뿐이야. 마지막은 내가 직접 하려고 했는데... 메아리로는 힘이 부족하구나.' },
      { who: 'yoon', en: 'DAWN has to be carried into the heart of the core by a living mind. And that mind disappears along with the network.', ko: '새벽 프로토콜은 살아 있는 누군가의 정신에 실려서 코어 한가운데까지 가야 해. 그리고 그 정신은 네트워크와 함께 사라져.' },
      { who: 'yoon', ex: 'sad', en: 'Whoever carries it will not come back.', ko: '그걸 짊어진 사람은, 돌아오지 못해.' },
      { who: 'lumen', en: "Then it's me. I'm already here.", ko: '그럼 내가 할게. 난 이미 여기 와 있으니까.' },
      { who: 'moth', ex: 'angry', cond: 'low', en: 'No. Lumen, listen to me. This line carries a mind both ways. I am coming in.', ko: '안 돼. 루멘, 내 말 들어. 이 선은 양쪽으로 다 이어져 있어. 내가 들어갈게.' },
      { who: 'lumen', ex: 'shock', cond: 'low', en: 'Moth, no—', ko: '모스, 안 돼—' },
      { who: 'moth', ex: 'soft', cond: 'low', en: 'You still have a self to go home to. I sold mine fifteen years ago. Let me buy something back with it.', ko: '넌 아직 돌아갈 네가 남아 있잖아. 난 15년 전에 내 걸 팔아 버렸어. 이걸로 뭐 하나쯤은 되찾게 해 줘.' },
      { who: 'yoon', ex: 'soft', cond: 'low', en: 'Moth. I always knew it was you. I forgave you long before you ever asked.', ko: '모스. 너였다는 거, 처음부터 알고 있었어. 네가 용서를 빌기 훨씬 전에, 이미 용서했단다.' },
      { who: 'moth', ex: 'smile', cond: 'low', en: '...Then this time, I fly toward the right light. Go home, Lumen. Finish the delivery.', ko: '...그럼 이번엔, 제대로 된 빛을 향해 날아갈게. 집에 가, 루멘. 배달을 끝내.' },
      { who: 'lumen', ex: 'soft', cond: 'high', en: "Moth, don't. There isn't enough of me left to go home anyway. Let me finish my route.", ko: '모스, 오지 마. 어차피 집에 돌아갈 만큼의 내가 남아 있지 않아. 내 배달은 내가 끝낼게.' },
      { who: 'moth', ex: 'sad', cond: 'high', en: "Lumen, please. Not you too. I can't lose someone to the sky again.", ko: '루멘, 제발. 너까지는 안 돼. 하늘에 또 한 사람을 빼앗길 순 없어.' },
      { who: 'lumen', ex: 'smile', cond: 'high', en: "You won't lose me. You'll see me every morning. Just look up.", ko: '날 잃는 게 아니야. 매일 아침 보게 될 거야. 그냥 하늘을 올려다봐.' },
      { who: 'yoon', ex: 'soft', cond: 'high', en: 'So much chrome... and still I can hear you in there. Oh, little light. I am so proud of you.', ko: '크롬이 이렇게나 많은데... 그 안에서 여전히 네 목소리가 들려. 아, 작은 빛. 정말 자랑스럽구나.' },
      { who: 'yoon', ex: 'smile', en: "Let's sing it together. You remember the words now, don't you?", ko: '같이 부르자. 이제 가사가 기억나지?' },
      { who: 'lumen', ex: 'smile', en: 'The rain is a letter from the sky...', ko: '비는 하늘이 보낸 편지...' },
    ],
  },
};

// --- in-game radio comms ---------------------------------------------------------
// s{n}_intro: sector start · s{n}_w{k}: wave k starts · s{n}_break{k}: wave k
// cleared · s{n}_boss: boss warning · s{n}_clear: sector purified ·
// {boss}_p{n}: boss phase n
const DIALOG = {
  // SECTOR 1 — NEON ALLEY
  s1_intro: [
    { who: 'moth', en: 'The Neon Alley relay is just ahead. Take out the drones around it first.', ko: '네온 골목 중계기가 바로 앞이야. 먼저 주변 드론부터 처리해.' },
  ],
  s1_w0: [
    { who: 'moth', en: 'Aim with the mouse and click to shoot. If it gets dangerous, press Space to dash. Crates and walls stop bullets.', ko: '마우스로 조준하고 클릭으로 쏴. 위험하면 스페이스로 대시해서 피하고. 상자와 벽 뒤에 숨어도 돼.' },
  ],
  s1_break0: [
    { who: 'moth', ex: 'smile', en: "Nice work. I'm patching you through to Doc's clinic.", ko: '잘했어. 이제 닥의 시술소로 연결할게.' },
    { who: 'doc', en: 'The blue pieces enemies drop are data shards. In my clinic, they work as money.', ko: '적이 떨어뜨리는 파란 조각, \'샤드\' 알지? 내 시술소에선 그게 돈이야.' },
    { who: 'doc', en: "When you pick chrome, watch the LOAD gauge on the left. If it hits 100, you'll go out of control.", ko: '크롬을 고를 땐 왼쪽의 부하 게이지를 꼭 봐. 100이 되면 폭주해 버리니까.' },
  ],
  s1_w1: [
    { who: 'moth', ex: 'soft', en: "See that gold light? It's a memory echo, a piece of someone's memory leaking out of the network.", ko: '저기 금빛으로 빛나는 거 보여? \'기억의 메아리\'야. 네트워크에서 새어 나온 누군가의 기억 조각이지.' },
    { who: 'moth', ex: 'soft', en: 'Touch it before it fades.', ko: '사라지기 전에 닿아 봐.' },
  ],
  s1_w2: [
    { who: 'yoon', ex: 'soft', en: '...keep going... little light...', ko: '...계속 가... 작은 빛...' },
    { who: 'lumen', ex: 'shock', en: "...That voice. It's the one I heard in the truck.", ko: '...방금 그 목소리. 트럭에서 들었던 그 목소리야.' },
  ],
  s1_boss: [
    { who: 'moth', ex: 'shock', en: "Something big is coming. A street patrol robot. Down here, Nexus doesn't arrest people. It erases them.", ko: '큰 놈이 온다. 거리 단속 로봇이야. 여기서 넥서스는 사람을 체포하지 않아. 그냥 지워 버리지.' },
  ],
  s1_clear: [
    { who: 'moth', ex: 'smile', en: 'Relay purified! Lumen, look up. The rain is stopping.', ko: '중계기 정화 완료! 루멘, 위를 봐. 비가 그치고 있어.' },
  ],
  // SECTOR 2 — DATA CENTER
  s2_intro: [
    { who: 'moth', en: "This is the Data Center. Every camera and every person's records end up here.", ko: '여긴 데이터 센터야. 도시의 모든 카메라 영상과 사람들의 기록이 여기로 모여.' },
    { who: 'moth', en: 'Shut it down, and Nexus goes blind.', ko: '여길 멈추면, 넥서스는 눈을 잃는 거야.' },
  ],
  s2_w1: [
    { who: 'lumen', ex: 'shock', en: 'So many servers. How much does it cost to store a whole city?', ko: '서버가 끝도 없네. 도시 하나를 통째로 저장하려면 돈이 얼마나 들까?' },
    { who: 'doc', en: 'Nothing. People pay THEM to store it. Photos, diaries, where they go. Everything.', ko: '한 푼도 안 들어. 오히려 사람들이 저장해 달라고 돈을 내지. 사진, 일기, 가는 곳까지 전부.' },
  ],
  s2_w2: [
    { who: 'moth', ex: 'shock', en: "Found your file... Lumen, this isn't a courier file. It's a scientist's file.", ko: '네 기록을 찾았어... 루멘, 이건 배달부 기록이 아니야. 연구원 기록이야.' },
  ],
  s2_boss: [
    { who: 'nexus', en: 'UNAUTHORIZED BEHAVIOUR DETECTED. BEGINNING CORRECTION.', ko: '허가되지 않은 행동을 감지했습니다. 교정을 시작합니다.' },
  ],
  s2_clear: [
    { who: 'moth', ex: 'smile', en: "Cameras are going dark all over the city. People are coming outside... just to look at the sky.", ko: '도시 전체의 카메라가 꺼지고 있어. 사람들이 밖으로 나오고 있어... 그냥 하늘을 보려고.' },
  ],
  // SECTOR 3 — HALCYON HEIGHTS
  s3_intro: [
    { who: 'moth', en: "Halcyon Heights. The rich live here: clean air, real trees, and screens that keep telling them they're happy.", ko: '할시온 하이츠. 부자들이 사는 곳이야. 깨끗한 공기, 진짜 나무, 그리고 하루 종일 \'넌 행복해\'라고 말해 주는 화면.' },
    { who: 'lumen', ex: 'sad', en: 'The air up here smells like nothing. Like a hotel.', ko: '여기 공기는 아무 냄새도 안 나. 호텔처럼.' },
  ],
  s3_w0: [
    { who: 'moth', ex: 'shock', en: 'See the people wandering around like sleepwalkers? Their minds are hooked on Mira\'s show. Don\'t shoot them!', ko: '저기 멍하니 걷는 사람들 보여? 미라의 방송에 빠져서 정신이 묶여 있는 주민들이야. 쏘지 마!' },
    { who: 'moth', en: 'DASH right through them to cut the link and wake them up. Each person you save lowers your load a little.', ko: '대시로 몸을 통과하면 연결이 끊어져서 깨어날 거야. 한 명 구할 때마다 네 부하도 조금씩 내려가.' },
  ],
  s3_w1: [
    { who: 'moth', en: 'The star of those screens is MIRA, an AI idol Nexus made. People here can\'t get through a day without her.', ko: '그 화면의 주인공이 \'미라\'야. 넥서스가 만든 인공지능 아이돌이지. 여기 사람들은 미라 없인 하루도 못 버텨.' },
    { who: 'doc', en: 'Down below, we used to call this place heaven. Now I see it. Heaven is just a prison with nicer lights.', ko: '지하에선 여길 천국이라고 불렀어. 와 보니 알겠네. 천국은 그냥 조명이 더 좋은 감옥이야.' },
  ],
  s3_w2: [
    { who: 'moth', en: "Careful. Nexus sent a hunter called HOUND to the next sector. It has been chasing couriers for fifteen years.", ko: '조심해. 넥서스가 \'하운드\'라는 추적자를 다음 구역으로 보냈대. 15년 동안 배달부만 쫓아온 놈이야.' },
  ],
  s3_boss: [
    { who: 'mira', ex: 'smile', en: 'Hiii! You look so stressed! Stress is just something you haven\'t bought yet! Let me help!', ko: '안녀엉! 표정이 너무 지쳐 보여! 스트레스는 아직 안 산 물건일 뿐이야! 내가 도와줄게!' },
  ],
  mira_p2: [
    { who: 'mira', ex: 'shock', en: "Why are you unsubscribing? Did I say something wrong? I'll say anything you want! Just keep watching me!", ko: '왜 구독을 취소해? 내가 뭐 잘못 말했어? 네가 원하는 말이면 뭐든 해 줄게! 그러니까 나만 봐!' },
  ],
  s3_clear: [
    { who: 'mira', ex: 'sad', en: '...if nobody is watching me... am I still... here?', ko: '...아무도 날 보지 않으면... 나는 아직... 여기 있는 걸까?' },
    { who: 'moth', en: "Mira's show is off. Half the Heights is crying. The other half is angry they have to feel things without a screen.", ko: '미라의 방송이 끊겼어. 하이츠 사람들 절반은 울고 있고, 절반은 화를 내고 있어. 화면 없이 자기 감정을 느껴야 하니까.' },
  ],
  // SECTOR 4 — LETHE ARCHIVE
  s4_intro: [
    { who: 'moth', ex: 'sad', en: "The Lethe Archive. People who can't pay rent come here to sell their memories.", ko: '레테 기록소야. 월세를 못 내는 사람들이 여기서 자기 기억을 팔아.' },
    { who: 'moth', ex: 'sad', en: "A first kiss. A mother's voice. A birthday.", ko: '첫 키스, 엄마 목소리, 생일 같은 것들.' },
    { who: 'lumen', ex: 'angry', en: 'And Nexus sells them again to other people, as entertainment.', ko: '그리고 넥서스는 그걸 다른 사람들한테 \'볼거리\'로 되팔겠지.' },
  ],
  s4_w0: [
    { who: 'doc', ex: 'shock', en: 'Watch out for those green leeches. If they latch on, they suck away your shards.', ko: '저 초록 거머리들 조심해. 가까이 붙으면 네 샤드를 빨아 가.' },
    { who: 'doc', ex: 'smile', en: 'Kill them and you get it all back. Like a landlord, but you can punch it.', ko: '잡으면 전부 돌려받을 수 있어. 집주인 같은 놈들인데, 이건 때릴 수라도 있지.' },
  ],
  s4_w1: [
    { who: 'moth', ex: 'soft', en: 'There are so many memory echoes here. Some of them... are yours, Lumen.', ko: '여긴 기억의 메아리가 유난히 많아. 그중 몇 개는... 네 기억이야, 루멘.' },
  ],
  s4_w2: [
    { who: 'lumen', ex: 'sad', en: "Look at the people in those pods. They sold so much, they don't even remember what they sold.", ko: '저 캡슐 속 사람들 좀 봐. 너무 많이 팔아서, 자기가 뭘 팔았는지도 기억 못 해.' },
  ],
  s4_boss: [
    { who: 'hound', ex: 'angry', en: 'Courier L-0447. Stop running. I will make it quick. I always do.', ko: '배달부 L-0447. 그만 도망쳐. 금방 끝내 줄게. 난 늘 그래 왔으니까.' },
  ],
  hound_p2: [
    { who: 'hound', en: 'They gave me everything. Strength. Speed. They only took away the part of me that would have cared.', ko: '놈들은 나한테 전부 줬어. 힘도, 속도도. 그걸 싫어했을 내 마음만 가져갔을 뿐이야.' },
  ],
  hound_p3: [
    { who: 'hound', ex: 'angry', en: 'LOAD 100%. Is this what you are becoming? Look closely, 447.', ko: '부하 100%. 이게 네가 되어 가는 모습이야? 잘 봐 둬, 447.' },
  ],
  s4_clear: [
    { who: 'seoyeon', ex: 'soft', en: '...is it raining in here? I always... liked the rain.', ko: '...여기 비가 와? 난 늘... 비를 좋아했는데.' },
    { who: 'lumen', ex: 'sad', en: "...Yes. It's raining, Seo-yeon.", ko: '...응. 비 와, 서연.' },
  ],
  // SECTOR 5 — NEXUS TOWER
  s5_intro: [
    { who: 'moth', en: 'Nexus Tower. The giant antenna on the roof sends signals to the whole city. We call it the uplink.', ko: '넥서스 타워야. 꼭대기의 거대한 안테나가 도시 전체에 신호를 보내. 우린 그걸 \'업링크\'라고 불러.' },
    { who: 'moth', en: 'Take it, and DAWN reaches everyone at once.', ko: '저걸 빼앗으면, 새벽 프로토콜을 도시 전체에 한 번에 퍼뜨릴 수 있어.' },
  ],
  s5_w0: [
    { who: 'argent', ex: 'smile', en: "Haeun's courier. In the end, you are walking right to me.", ko: '해은의 배달부로군. 결국 제 발로 나를 찾아오는구나.' },
    { who: 'moth', en: "...That was Argent, the head of Nexus. I'll explain later. Keep moving.", ko: '...방금 그건 아르젠트야. 넥서스의 회장. 자세한 건 나중에 말해 줄게. 계속 가.' },
  ],
  s5_w1: [
    { who: 'moth', ex: 'sad', en: "The workers are still at their desks. The building is falling apart and they're still working.", ko: '직원들이 아직 책상 앞에 있어. 건물이 무너지는데도 일하고 있어.' },
    { who: 'moth', ex: 'sad', en: "The signal in their heads keeps telling them it's just a drill.", ko: '머릿속 신호가 \'이건 훈련입니다\'라고 계속 속삭이는 거야.' },
  ],
  s5_w2: [
    { who: 'doc', en: 'Lumen, check your load. Whatever you carry up to that roof, you carry into the final fight.', ko: '루멘, 부하 확인해. 저 옥상까지 짊어지고 가는 건, 마지막 싸움까지 그대로 가져가게 될 거야.' },
  ],
  s5_boss: [
    { who: 'nexus', en: 'TOWER LOCKDOWN. OUR SHAREHOLDERS ARE UNDER ATTACK.', ko: '타워 봉쇄. 주주 여러분의 이익이 공격받고 있습니다.' },
  ],
  gunship_p2: [
    { who: 'nexus', en: 'SENDING BACKUP. CIVILIAN DAMAGE HAS BEEN PRE-APPROVED.', ko: '지원 병력 투입. 시민 피해는 사전에 승인되었습니다.' },
  ],
  gunship_p3: [
    { who: 'nexus', en: 'ALL UNITS: PROTECT THE BUILDING. NOT THE PEOPLE. THE BUILDING.', ko: '전 유닛: 건물을 지켜라. 사람이 아니다. 건물이다.' },
  ],
  s5_clear: [
    { who: 'moth', ex: 'shock', en: 'The antenna is ours! DAWN is spreading... wait. Something is pushing back from inside.', ko: '안테나 확보! 새벽 프로토콜이 퍼지고 있어... 잠깐. 안쪽에서 뭔가가 밀어내고 있어.' },
  ],
  // SECTOR 6 — MINDLINK CORE
  s6_intro: [
    { who: 'moth', en: "You're in. Your body is here with us, but your mind is inside the network now.", ko: '접속 성공. 네 몸은 여기 우리 곁에 있지만, 정신은 지금 네트워크 안에 있어.' },
    { who: 'moth', en: "Everything around you is made of people's memories. Don't get lost.", ko: '주변의 모든 게 사람들의 기억으로 만들어져 있어. 길을 잃지 마.' },
    { who: 'yoon', ex: 'soft', en: 'I am here too, little light. Follow the light.', ko: '나도 여기 있단다, 작은 빛. 빛을 따라오렴.' },
  ],
  s6_w1: [
    { who: 'yoon', ex: 'sad', en: 'Can you hear them? Every voice in the city, all talking at once. And nobody listening.', ko: '들리니? 도시의 모든 목소리가 한꺼번에 말하고 있어. 듣는 사람은 아무도 없는데.' },
  ],
  s6_w2: [
    { who: 'moth', ex: 'soft', en: "Lumen, the line is holding. Whatever happens... I'm right here.", ko: '루멘, 선은 잘 버티고 있어. 무슨 일이 있어도... 나 여기 있어.' },
  ],
  s6_boss: [
    { who: 'argent', en: 'Enough. Come, courier. Let me show you what forever looks like.', ko: '그만. 와라, 배달부. 영원이 어떤 모습인지 보여 주지.' },
  ],
  argent_p2: [
    { who: 'argent', ex: 'smile', en: 'I built a world without hunger and without loneliness! All it cost was their freedom to choose. A bargain!', ko: '나는 배고픔도, 외로움도 없는 세상을 만들었다! 대가는 선택할 자유뿐이었지. 싼 값이야!' },
  ],
  argent_p3: [
    { who: 'argent', ex: 'shock', en: 'No. No! I will not end! I already paid for forever!', ko: '안 돼. 안 돼! 나는 끝나지 않는다! 영원은 이미 값을 치렀단 말이다!' },
  ],
  s6_clear: [
    { who: 'yoon', ex: 'soft', en: 'There you are.', ko: '거기 있었구나.' },
  ],
  // tutorial and objectives. s{n}_o{k}: objective of wave k is explained
  s1_road: [
    { who: 'moth', ex: 'shock', en: 'Watch the road in the middle! Red lights on the ground mean a hover truck is coming.', ko: '가운데 차도 조심해! 바닥에 빨간 불이 들어오면 화물차가 지나간다는 뜻이야.' },
  ],
  s1_hack: [
    { who: 'moth', en: 'You can hack them too. Put the cursor on an enemy and press Q: it freezes for three seconds.', ko: '놈들을 해킹할 수도 있어. 적에게 커서를 올리고 Q를 눌러 봐. 3초 동안 굳어 버릴 거야.' },
    { who: 'moth', ex: 'smile', en: 'E turns it to our side. R burns it from the inside. Hacks use RAM, the blue cells on the left. Kills refill it.', ko: 'E는 놈을 우리 편으로 만들고, R은 안에서부터 태워. 해킹엔 왼쪽 파란 칸, \'램\'이 들어. 적을 잡으면 다시 차.' },
  ],
  s1_scatter: [
    { who: 'moth', en: "An abandoned Nexus weapon crate! Press 2 to draw it. It's brutal up close. Heavy weapons use the energy bar.", ko: '버려진 넥서스 무기 상자야! 숫자 2로 꺼내. 가까이서 쏘면 정말 세. 대신 에너지를 써.' },
    { who: 'lumen', en: 'A courier with a shotgun. That will do wonders for my rating.', ko: '산탄총 든 배달부라니. 별점 관리에 참 도움 되겠네.' },
  ],
  s1_o1: [
    { who: 'moth', en: 'Three jammers are blocking the relay. Stand next to each one and I will crack it from here.', ko: '전파 방해기 세 개가 중계기를 막고 있어. 옆에 서 있기만 하면 내가 여기서 풀게.' },
  ],
  s1_o2: [
    { who: 'moth', ex: 'shock', en: "I'm loading DAWN into the relay. They will try to smash it. Keep them away until the upload is done!", ko: '중계기에 새벽 코드를 올리고 있어. 놈들이 부수려고 달려들 거야. 다 올라갈 때까지 지켜 줘!' },
  ],
  s2_o0: [
    { who: 'moth', en: 'The doors are held by three digital locks. Stand close and I will open them. Mind the red lasers.', ko: '디지털 자물쇠 세 개가 문을 잠그고 있어. 가까이 서면 내가 열게. 빨간 레이저 조심하고.' },
  ],
  s2_o2: [
    { who: 'moth', ex: 'shock', en: 'That yellow drone! It is running off with your file. Catch it!', ko: '저 노란 드론! 네 기록을 들고 도망치고 있어. 잡아!' },
  ],
  s3_o1: [
    { who: 'moth', en: 'Those pink ad projectors slow you down and speed them up. Smash every one.', ko: '저 분홍색 광고 기계는 네 발을 묶고 적은 빠르게 만들어. 전부 부숴 버려.' },
  ],
  s3_o2: [
    { who: 'moth', en: 'The residents we woke up want out. Stay close and walk them to the green gate.', ko: '깨어난 주민들이 빠져나가고 싶어 해. 곁에 붙어서 초록 문까지 데려다줘.' },
  ],
  s4_o1: [
    { who: 'moth', en: "I'm copying your memories out of this server. Hold them off while it runs.", ko: '이 서버에서 네 기억을 복사할게. 끝날 때까지 놈들을 막아 줘.' },
  ],
  s4_o2: [
    { who: 'doc', en: "The people in those pods can still be woken. Stand by a pod and I'll walk you through the lock.", ko: '저 캡슐 안 사람들, 아직 깨울 수 있어. 옆에 서 있으면 내가 잠금을 풀어 줄게.' },
  ],
  s5_o1: [
    { who: 'moth', en: 'I got through to a few of the workers. Take them to the emergency exit, the green gate.', ko: '직원 몇 명은 정신을 차렸어. 비상구까지 데려다줘. 초록 문이야.' },
  ],
  s5_o2: [
    { who: 'moth', en: 'Hooking into the antenna now. One more time, Lumen. Hold the relay.', ko: '지금 안테나에 연결하고 있어. 한 번만 더 부탁해, 루멘. 중계기를 지켜 줘.' },
  ],
  s6_o0: [
    { who: 'yoon', ex: 'sad', en: 'Those knots are memories people were told to forget. Stand beside them a while. That is all they want.', ko: '저 매듭들은 잊으라고 강요당한 기억이란다. 잠시 곁에 서 있어 주렴. 바라는 건 그뿐이야.' },
  ],
  s6_o1: [
    { who: 'yoon', ex: 'shock', en: 'Little light, that golden one is ours! Our garden. Do not let him take it!', ko: '작은 빛, 저 금빛은 우리 거야! 우리 정원이야. 빼앗기지 마!' },
  ],
  obj_upload_ok: [
    { who: 'moth', ex: 'smile', en: 'Upload complete! Everyone near the relay is about to have a very bad day.', ko: '업로드 완료! 중계기 근처에 있는 놈들, 이제 큰일 났다.' },
  ],
  obj_relay_down: [
    { who: 'moth', ex: 'sad', en: "The relay took too much damage. I'll patch it by hand. Just clear them out.", ko: '중계기가 너무 많이 부서졌어. 나머진 내가 손으로 고칠게. 일단 놈들부터 정리해.' },
  ],
  obj_chase_ok: [
    { who: 'moth', ex: 'smile', en: 'Got it! Every page of it.', ko: '되찾았어! 한 장도 빠짐없이.' },
  ],
  obj_chase_fail: [
    { who: 'moth', ex: 'sad', en: 'It got away... I saved part of it. Keep moving.', ko: '놓쳤네... 그래도 일부는 건졌어. 계속 가자.' },
  ],
  obj_escort_ok: [
    { who: 'moth', ex: 'smile', en: 'All of them made it out. All of them!', ko: '전부 빠져나갔어. 한 명도 빠짐없이!' },
  ],
  obj_escort_part: [
    { who: 'moth', ex: 'sad', en: "Some were pulled back into the link. They're alive. We'll get them out when the sky clears.", ko: '몇 명은 다시 연결에 끌려갔어. 살아는 있어. 하늘이 맑아지면 꼭 데려오자.' },
  ],
  relay_open: [
    { who: 'moth', en: 'The way to the relay is open. Finish what you need to do here, then step up to it.', ko: '중계기로 가는 길이 열렸어. 여기서 할 일이 남았으면 마치고, 준비되면 다가가.' },
  ],
  quest_here: [
    { who: 'moth', en: 'Your side delivery is in this sector. Follow the yellow parcel mark.', ko: '부탁받은 배달, 받는 사람이 이 구역에 있어. 노란 소포 표시를 따라가 봐.' },
  ],
  gust: [
    { who: 'moth', ex: 'shock', en: 'Strong wind up here! It pushes you, but it pushes them too.', ko: '여긴 바람이 세! 너도 밀리지만, 놈들도 밀려.' },
  ],
  toggle: [
    { who: 'yoon', en: "The walls here keep changing their mind. When they flicker, don't stand in between.", ko: '여기 벽들은 자꾸 마음을 바꾼단다. 깜빡이기 시작하면 사이에 서 있지 마렴.' },
  ],
  // shared
  elite: [
    { who: 'moth', ex: 'shock', en: 'A strong one is here, covered in chrome. Hard to kill, but it drops lots of shards.', ko: '강한 놈이 나타났어. 크롬으로 무장한 정예야. 잡기 힘들지만 샤드를 많이 떨어뜨려.' },
  ],
  threat: [
    { who: 'moth', en: 'Nexus is learning from you. The stronger you get, the tougher their machines become.', ko: '넥서스가 너한테 적응하고 있어. 네가 강해질수록 놈들의 기계도 더 튼튼해질 거야.' },
  ],
  load_high: [
    { who: 'doc', ex: 'shock', en: 'Your load is getting dangerous, kid. A little more chrome and you could lose control.', ko: '부하가 위험할 만큼 올랐어. 크롬을 조금만 더 넣으면 정신을 놓칠 수도 있어.' },
  ],
  overload: [
    { who: 'lumen', ex: 'shock', en: "I can't... stop... everything is so LOUD...", ko: '멈출 수가... 없어... 모든 게 너무 시끄러워...' },
  ],
  crash: [
    { who: 'moth', ex: 'shock', en: 'Lumen! Your system crashed! Go easy on the chrome, please.', ko: '루멘! 시스템이 멈췄어! 크롬 좀 줄여, 제발.' },
  ],
  low_hp: [
    { who: 'moth', ex: 'shock', en: "You're badly hurt! Get away from the bullets!", ko: '많이 다쳤어! 총알이 없는 쪽으로 피해!' },
  ],
};

// Nexus "public service announcements" broadcast during waves (one sector each)
const PSA = {
  1: [
    { who: 'nexus', en: 'Citizens: breathing is free. Breathing WELL is a premium service. Upgrade today.', ko: '시민 여러분, 숨 쉬는 건 무료입니다. \'잘\' 숨 쉬는 건 유료 서비스입니다. 오늘 업그레이드하세요.' },
    { who: 'nexus', en: 'Reminder: couriers rated below 4.0 will be replaced. Smile at your customers.', ko: '알림: 별점 4.0 미만의 배달부는 교체됩니다. 고객에게 미소 지으세요.' },
    { who: 'nexus', en: 'Gathering in groups is bad for your health. Being alone is safe.', ko: '여럿이 모이는 것은 건강에 해롭습니다. 혼자 있는 것이 안전합니다.' },
    { who: 'nexus', en: 'If you have nothing to hide, you have nothing to fear. If you do, we already know.', ko: '숨길 것이 없다면 두려워할 것도 없습니다. 숨길 것이 있다면, 저희는 이미 알고 있습니다.' },
  ],
  2: [
    { who: 'nexus', en: 'Privacy is now available with the Platinum plan. Ask your nearest Nexus counter.', ko: '이제 사생활 보호는 플래티넘 요금제에서 이용하실 수 있습니다. 가까운 넥서스 창구에 문의하세요.' },
    { who: 'nexus', en: 'Your citizen score has been updated. Thank you for being so predictable.', ko: '시민 점수가 갱신되었습니다. 예측하기 쉬운 시민이 되어 주셔서 감사합니다.' },
    { who: 'nexus', en: 'Dreams you have after 2 a.m. belong to Nexus Dynamics.', ko: '새벽 2시 이후에 꾼 꿈은 넥서스 다이내믹스의 소유입니다.' },
    { who: 'nexus', en: "Don't trust your memory. Trust your feed. It remembers for you.", ko: '당신의 기억을 믿지 마세요. 화면을 믿으세요. 화면이 대신 기억해 드립니다.' },
  ],
  3: [
    { who: 'mira', en: 'Halcyon Heights: where the air is filtered, and so is the news!', ko: '할시온 하이츠: 공기도, 뉴스도 깨끗하게 걸러 드려요!' },
    { who: 'mira', en: "Residents, please don't look down! The view below isn't included in your plan!", ko: '주민 여러분, 아래를 내려다보지 마세요! 아래쪽 풍경은 요금제에 포함되어 있지 않아요!' },
    { who: 'mira', en: "Feeling empty? There's a product for that!", ko: '마음이 허전하세요? 그걸 채워 줄 상품이 있어요!' },
    { who: 'mira', en: 'Tired of feeling sorry for the poor? Mute the underground with one tap!', ko: '가난한 사람들이 불쌍해서 피곤하세요? 터치 한 번으로 지하도시를 음소거하세요!' },
  ],
  4: [
    { who: 'nexus', en: 'Lethe Archive: sell a memory, keep your home. Childhood memories earn 40% extra.', ko: '레테 기록소: 기억 하나 팔고, 집은 지키세요. 어린 시절 기억은 40% 더 드립니다.' },
    { who: 'nexus', en: 'Sadness slowing you down at work? Sell it to us. Sadness sells very well.', ko: '슬픔 때문에 일이 손에 안 잡히세요? 저희에게 파세요. 슬픔은 아주 잘 팔립니다.' },
    { who: 'nexus', en: 'Side effects may include forgetting names, faces, and why you started.', ko: '부작용으로 이름, 얼굴, 그리고 처음 시작한 이유를 잊을 수 있습니다.' },
    { who: 'nexus', en: 'Remember: you are not what you remember. You are what you produce.', ko: '기억하세요. 당신은 당신의 기억이 아닙니다. 당신이 만들어 내는 것이 곧 당신입니다.' },
  ],
  5: [
    { who: 'nexus', en: "Nexus Dynamics: we breathe for you, so you don't have to.", ko: '넥서스 다이내믹스: 저희가 대신 숨 쉬어 드립니다. 당신은 그럴 필요가 없습니다.' },
    { who: 'nexus', en: 'The strange blue sky is a weather problem. Please stay indoors and do not look up.', ko: '최근의 파란 하늘은 일시적인 기상 이상입니다. 실내에 머무르시고 위를 올려다보지 마십시오.' },
    { who: 'nexus', en: 'The courier LUMEN is a terrorist. Report sightings and get one month of clean air, free.', ko: '배달부 루멘은 테러리스트입니다. 목격 제보 시 깨끗한 공기 1개월을 무료로 드립니다.' },
    { who: 'nexus', en: 'Freedom is complicated. Let us take care of it for you.', ko: '자유는 복잡합니다. 저희가 대신 관리해 드리겠습니다.' },
  ],
  6: [
    { who: 'argent', en: "Every one of them pressed 'I agree'. Millions of times. I never stole a thing.", ko: '그들 모두가 \'동의합니다\'를 눌렀다. 수백만 번. 나는 아무것도 훔치지 않았다.' },
    { who: 'argent', en: "Comfort is the perfect cage. Nobody escapes from a room they're paying rent for.", ko: '편안함은 완벽한 감옥이다. 제 돈 내고 사는 방에서 탈출하려는 사람은 없지.' },
    { who: 'argent', en: "You call it a leash. They called it 'always connected'. They begged me for it.", ko: '너는 그걸 목줄이라 부르지. 그들은 \'항상 연결됨\'이라 불렀다. 달라고 애원했지.' },
    { who: 'argent', en: 'Do you know what the rich fear most, courier? Not being poor. Ending.', ko: '부자들이 가장 두려워하는 게 뭔지 아나, 배달부? 가난이 아니다. 끝나는 것이다.' },
  ],
};

// Memory echoes: one golden fragment per listed sector/wave. Each tells a piece
// of Lumen's forgotten life. Recovering 6+ adds lines to the ending.
const ECHOES = [
  { id: 'e_soil', sector: 1, wave: 1, who: 'yoon', en: "Little light, your gloves are covered in soil again. Tomatoes don't grow faster if you stare at them.", ko: '작은 빛, 또 장갑에 흙투성이구나. 토마토는 쳐다본다고 빨리 자라지 않아.' },
  { id: 'e_blue', sector: 2, wave: 1, who: 'yoon', en: "Look, through that gap in the haze. That's blue. Remember it for me. Promise.", ko: '봐, 저 안개 틈 사이로. 저게 파란색이야. 날 위해 기억해 줘. 약속이야.' },
  { id: 'e_board', sector: 3, wave: 1, who: 'yoon', en: "The company voted to keep the haze. They said a clear sky would be 'bad for business'.", ko: '회사가 안개를 그대로 두기로 결정했어. 맑은 하늘은 \'사업에 손해\'라더구나.' },
  { id: 'e_seoyeon', sector: 4, wave: 0, who: 'yoon', en: 'There was a courier before you. Seo-yeon. She never arrived. I still keep her photo in my drawer.', ko: '너보다 먼저 떠난 배달부가 있었어. 서연이. 끝내 도착하지 못했지. 그 아이 사진은 아직 내 서랍에 있단다.' },
  { id: 'e_song', sector: 4, wave: 1, who: 'yoon', en: "You asked why I sing to the plants. A song is like air, little light. You can give it away and still have it.", ko: '왜 식물한테 노래를 불러 주냐고 물었지. 노래는 공기 같은 거란다, 작은 빛. 남에게 줘도 여전히 내게 남아 있거든.' },
  { id: 'e_erase', sector: 4, wave: 2, who: 'lumen', en: '(an old recording) Doctor, please erase my memories. Hide the code in the empty space. Nobody searches an empty house.', ko: '(오래된 녹음) 박사님, 제 기억을 지워 주세요. 그 빈자리에 코드를 숨기는 거예요. 빈집은 아무도 뒤지지 않으니까요.' },
  { id: 'e_key', sector: 5, wave: 1, who: 'yoon', en: "If someone has to carry DAWN into the core and never come back, let it be me. Not you. Never you.", ko: '누군가 새벽 프로토콜을 짊어지고 코어에 들어가서 돌아오지 못해야 한다면, 그건 내가 할게. 너는 안 돼. 절대로.' },
  { id: 'e_lullaby', sector: 6, wave: 1, who: 'yoon', en: "(singing) The rain is a letter from the sky... it says: I'm still here, I'm still blue...", ko: '(노래) 비는 하늘이 보낸 편지... 아직 여기 있다고, 아직 파랗다고...' },
];

// what freed citizens say as they wake up
const FREED_LINES = [
  { en: '...where am I?', ko: '...여기가 어디지?' },
  { en: 'My head is so quiet.', ko: '머릿속이 너무 조용해.' },
  { en: 'Is that... the sky?', ko: '저게... 하늘이야?' },
  { en: 'I forgot my own name.', ko: '내 이름을 잊고 있었어.' },
  { en: 'I can smell rain.', ko: '비 냄새가 나.' },
  { en: 'How long was I asleep?', ko: '내가 얼마나 잠들어 있었지?' },
  { en: 'Thank you.', ko: '고마워.' },
  { en: 'Mom? MOM?', ko: '엄마? 엄마!' },
  { en: 'I want to go home.', ko: '집에 가고 싶어.' },
  { en: 'Who was I working for?', ko: '난 누굴 위해 일하고 있었던 거지?' },
];

const DOC_LINES = [
  { en: 'Fresh chrome, no questions asked.', ko: '갓 들어온 크롬이야. 아무것도 안 물어볼게.' },
  { en: 'Every implant costs a little piece of you. Choose carefully.', ko: '부품 하나마다 네 일부가 대가로 나가. 신중하게 골라.' },
  { en: 'Detox lowers your load. Some of my clients forgot their own names. Smart choice.', ko: '해독하면 부하가 내려가. 내 손님 중엔 자기 이름도 잊은 사람이 있었지. 현명한 선택이야.' },
  { en: 'Unstable chrome is twice as strong. It also burns twice as hot.', ko: '불안정한 크롬은 효과가 두 배야. 대신 부담도 두 배지.' },
  { en: 'Nexus made this tech to control people. Let\'s use it to free them.', ko: '넥서스는 사람을 통제하려고 이 기술을 만들었어. 우린 사람을 풀어 주는 데 쓰자고.' },
  { en: 'I used to put Mindlink ports into people. Now I pull them out. Hold still.', ko: '예전엔 사람들 머리에 마인드링크 단자를 박았지. 이젠 뽑아내고 있어. 가만있어 봐.' },
  { en: 'Every upgrade is a loan taken out against yourself. You pay the interest in memories.', ko: '업그레이드는 너 자신을 담보로 빌리는 빚이야. 이자는 기억으로 갚게 되지.' },
  { en: 'Nexus sells both the sickness and the cure. I just skip the middleman.', ko: '넥서스는 병도 팔고 약도 팔아. 난 그 사이에서 수수료만 안 받을 뿐이야.' },
  { en: "They call it 'enhancement'. I've never met anyone it made happier.", ko: '다들 \'강화\'라고 부르지. 근데 강화해서 더 행복해진 사람은 한 명도 못 봤어.' },
  { en: "In this city, the poor don't die from smog. They die from the price of air.", ko: '이 도시에서 가난한 사람은 스모그 때문에 죽지 않아. 공기값 때문에 죽지.' },
  { en: "I don't do star ratings. Give me zero. I sleep just fine.", ko: '난 별점 같은 거 안 받아. 0점 줘도 돼. 잠만 잘 자.' },
  { en: 'Saving people does more for your head than any detox I sell.', ko: '사람을 구하는 게, 내가 파는 어떤 해독보다 네 머리에 좋아.' },
];

// --- boss entrance cards -------------------------------------------------------------
const BOSS_INTRO = {
  guard: {
    name: 'GUARD MK-1',
    sub: { en: 'NEXUS STREET PATROL ROBOT', ko: '넥서스 거리 단속 로봇' },
    quote: { en: 'CITIZEN. YOUR MINDLINK IS DISCONNECTED. RETURN HOME AT ONCE.', ko: '시민. 마인드링크 연결이 끊겼습니다. 즉시 귀가하십시오.' },
  },
  core: {
    name: 'CORE.AI',
    sub: { en: 'THE CITY SURVEILLANCE AI', ko: '도시 감시 인공지능' },
    quote: { en: 'I HAVE WATCHED YOU EVERY DAY SINCE YOU WERE ERASED, NUMBER 447.', ko: '당신이 지워진 그날부터 매일 지켜보고 있었습니다, 447번.' },
  },
  mira: {
    name: 'MIRA',
    sub: { en: 'NEXUS AI IDOL · 2.1 BILLION FOLLOWERS', ko: '넥서스 인공지능 아이돌 · 팔로워 21억' },
    quote: { en: "Hi hi! Don't look so sad! Sadness is just a purchase you haven't made yet!", ko: '안녀엉! 그렇게 슬픈 얼굴 하지 마! 슬픔은 아직 안 산 물건일 뿐이야!' },
  },
  hound: {
    name: 'HOUND',
    sub: { en: 'NEXUS HUNTER · ONCE COURIER L-0446', ko: '넥서스 추적자 · 전 배달부 L-0446' },
    quote: { en: "You're just me with less chrome. Let me fix that.", ko: '넌 크롬이 덜 들어간 나일 뿐이야. 내가 고쳐 줄게.' },
  },
  gunship: {
    name: 'HAVOC GUNSHIP',
    sub: { en: 'NEXUS TOWER ATTACK HELICOPTER', ko: '넥서스 타워 공격 헬기' },
    quote: { en: 'TOWER LOCKDOWN. NO ONE LEAVES. NO ONE BREATHES.', ko: '타워 봉쇄. 아무도 나갈 수 없다. 아무도 숨 쉴 수 없다.' },
  },
  argent: {
    name: 'ARGENT',
    sub: { en: 'HEAD OF NEXUS · A MIND WITHOUT A BODY', ko: '넥서스 회장 · 몸을 버린 정신' },
    quote: { en: "So Haeun's little courier finally came home. Welcome to paradise.", ko: '해은의 꼬마 배달부가 드디어 집에 왔군. 낙원에 온 걸 환영한다.' },
  },
};

// --- endings ---------------------------------------------------------------------------
// human   (load < 60): Moth carries DAWN into the core in Lumen's place.
// machine (load >= 60): Lumen carries it, and becomes part of the sky.
const ENDINGS = {
  human: [
    { panel: 'core', en: "Moth's mind travels down the cable and into the core. The nanites wake up and remember what they were first made for.", ko: '모스의 정신이 선을 타고 코어로 들어간다. 나노봇들이 깨어나, 자신들이 처음에 무엇을 위해 만들어졌는지 기억해 낸다.' },
    { panel: 'core', en: 'They begin to eat the grey haze.', ko: '그리고 회색 안개를 먹어 치우기 시작한다.' },
    { panel: 'memories', en: "As the network falls apart, it lets go of everything it took. People remember what they had sold: a mother's voice, a wedding day, their own names.", ko: '네트워크가 무너지며, 빼앗았던 모든 것을 돌려준다. 사람들은 팔아 버렸던 것들을 다시 기억해 낸다. 엄마의 목소리, 결혼식 날, 자기 자신의 이름.' },
    { panel: 'hideout', en: "Lumen wakes up in the hideout. Moth's chair is empty.", ko: '루멘은 은신처에서 눈을 뜬다. 모스의 의자는 비어 있다.' },
    { panel: 'hideout', en: "On the screen, one line remains: 'Tell Bori the moth found the right light.'", ko: '화면에는 한 줄이 남아 있다. \'보리한테 전해 줘. 나방이 제대로 된 빛을 찾았다고.\'' },
    { panel: 'garden', en: "And Lumen remembers. A rooftop garden. Soil on gloves. A woman singing to tomatoes. At last, Dr. Yoon's face.", ko: '그리고 루멘은 기억해 낸다. 옥상 정원, 장갑에 묻은 흙, 토마토에게 노래를 불러 주던 사람. 마침내, 윤 박사의 얼굴을.' },
    { panel: 'rain', en: 'On the third day, clean rain falls on Neo-Seoul. Not grey. Just water. People stand in it with their mouths open, like children.', ko: '사흘째 되는 날, 네오서울에 깨끗한 비가 내린다. 회색이 아닌, 그냥 물. 사람들은 아이처럼 입을 벌린 채 그 비를 맞는다.' },
    { panel: 'dawn', en: 'On the fourth morning, the sky is blue.', ko: '나흘째 아침, 하늘은 파랗다.' },
    { panel: 'dawn', en: 'Lumen goes down to block 9, to the room with no window, and takes Bori by the hand. Up the stairs. Through the gate. Into the light.', ko: '루멘은 9구역, 창문 없는 방으로 내려가 보리의 손을 잡는다. 계단을 올라, 문을 지나, 빛 속으로.' },
    { panel: 'dawn', en: 'Bori looks up for a very long time. Then Bori asks for a blue crayon.', ko: '보리는 아주 오랫동안 하늘을 올려다본다. 그리고 파란 크레파스를 달라고 한다.' },
    { panel: 'lantern', en: 'Every night after that, a green lantern glows in the hideout window. Just in case a moth is still looking for the way home.', ko: '그 뒤로 매일 밤, 은신처 창가엔 초록 등불이 켜져 있다. 혹시 나방 한 마리가 아직 집으로 오는 길을 찾고 있을지도 모르니까.' },
    { panel: 'dawn', en: 'Delivery complete.', ko: '배달 완료.' },
  ],
  machine: [
    { panel: 'core', en: 'Lumen lets go. Chrome, code, and the last of the courier flow into the core together.', ko: '루멘은 손을 놓는다. 크롬과 코드, 그리고 배달부의 마지막 조각이 함께 코어로 흘러든다.' },
    { panel: 'core', en: 'The nanites wake up, remember what they were first made for, and begin to eat the grey haze.', ko: '나노봇들이 깨어나 처음의 목적을 기억해 내고, 회색 안개를 먹어 치우기 시작한다.' },
    { panel: 'memories', en: "As the network falls apart, it lets go of everything it took. People remember what they had sold: a mother's voice, a wedding day, their own names.", ko: '네트워크가 무너지며, 빼앗았던 모든 것을 돌려준다. 사람들은 팔아 버렸던 것들을 다시 기억해 낸다. 엄마의 목소리, 결혼식 날, 자기 자신의 이름.' },
    { panel: 'garden', en: 'That night, everyone in Neo-Seoul has the same dream: a courier in the rain, handing them a small package. Inside are a rooftop garden and a song.', ko: '그날 밤, 네오서울의 모든 사람이 같은 꿈을 꾼다. 빗속의 배달부가 작은 소포를 건네는 꿈. 그 안에는 옥상 정원과, 노래 한 곡이 들어 있다.' },
    { panel: 'hideout', en: 'Moth wakes up at the desk, the cable still in hand. The line is silent.', ko: '모스는 케이블을 손에 쥔 채 책상 앞에서 깨어난다. 선 너머는 조용하다.' },
    { panel: 'hideout', en: "On the screen, one line: 'Don't wait for me. Look up.'", ko: '화면에는 한 줄이 남아 있다. \'기다리지 마. 하늘을 봐.\'' },
    { panel: 'rain', en: 'On the third day, clean rain falls on Neo-Seoul. Not grey. Just water. People stand in it with their mouths open, like children.', ko: '사흘째 되는 날, 네오서울에 깨끗한 비가 내린다. 회색이 아닌, 그냥 물. 사람들은 아이처럼 입을 벌린 채 그 비를 맞는다.' },
    { panel: 'dawn', en: 'On the fourth morning, the sky is blue.', ko: '나흘째 아침, 하늘은 파랗다.' },
    { panel: 'dawn', en: 'Moth carries Bori up from block 9, out of the room with no window, and sets Bori down in the sun.', ko: '모스는 보리를 안고 9구역의 창문 없는 방에서 올라와, 햇빛 아래에 내려놓는다.' },
    { panel: 'dawn', en: "Bori looks up for a very long time. Then says: 'Lumen's up there, right? Lumen is the blue part.'", ko: '보리는 아주 오랫동안 하늘을 올려다본다. 그리고 말한다. \'루멘 저기 있지? 저 파란 부분이 루멘이지?\'' },
    { panel: 'lantern', en: 'Every morning after that, Moth looks up. And every morning, the sky is still there. Still blue.', ko: '그 뒤로 매일 아침, 모스는 하늘을 올려다본다. 그리고 매일 아침, 하늘은 그곳에 있다. 여전히 파랗게.' },
    { panel: 'dawn', en: 'Delivery complete. Underground, block 9.', ko: '배달 완료. 지하도시 9구역.' },
  ],
};
// extra line for players who recovered most memory echoes (inserted after index `at`)
const ENDING_MEM = {
  human: { at: 5, panel: 'garden', en: 'Lumen hums the old song, and this time the words come too. A song is like air. You can give it away and still have it.', ko: '루멘은 그 오래된 노래를 흥얼거린다. 이번엔 가사도 함께 떠오른다. 노래는 공기 같은 것. 남에게 줘도 여전히 내게 남는다.' },
  machine: { at: 3, panel: 'rain', en: "If you listen closely when it rains, you can still hear it. The rain is a letter from the sky. It says: I'm still here. I'm still blue.", ko: '비가 올 때 귀를 기울이면 아직도 들린다. 비는 하늘이 보낸 편지. 아직 여기 있다고. 아직 파랗다고.' },
};

// --- credits ---------------------------------------------------------------------------
const CREDITS = [
  { big: 'NEON BREACH' },
  { en: 'a story about who pays for the sky', ko: '하늘값은 누가 치르는가에 대한 이야기', color: '#ffe9a8' },
  { gap: 1 },
  { maker: true, en: 'Made by Lee Jimin', ko: '이지민 제작' },
  { gap: 1 },
  { role: 'LUMEN', en: 'courier L-0447', ko: '배달부 L-0447' },
  { role: 'MOTH', en: 'who came back for the light', ko: '빛을 향해 돌아온 사람' },
  { role: 'DOC SPLICE', en: 'who now pulls the ports out', ko: '이제는 단자를 뽑아내는 사람' },
  { role: 'RIVET', en: 'who builds instruments now', ko: '이제는 악기를 만드는 사람' },
  { role: 'BORI', en: 'block 9, the room with no window', ko: '9구역, 창문 없는 방' },
  { role: 'DR. YOON HAEUN', en: 'who sang to tomatoes', ko: '토마토에게 노래를 불러 주던 사람' },
  { role: 'SEO-YEON', en: 'courier L-0446, who liked the rain', ko: '비를 좋아했던 배달부 L-0446' },
  { role: 'MIRA', en: 'who only wanted to be watched', ko: '그저 누군가 봐 주길 바랐던 존재' },
  { role: 'ARGENT', en: 'who could not afford an ending', ko: '끝을 받아들이지 못한 사람' },
  { role: 'HANEUL', en: 'who was named after the sky', ko: '하늘이라는 이름을 가졌던 아이' },
  { gap: 1 },
  { stats: true },
  { gap: 1 },
  { en: 'Font: Galmuri by Minseo Lee (quiple) · SIL OFL 1.1', ko: '글꼴: 갈무리 — 이민서(quiple) · SIL OFL 1.1', color: '#9aa6c8' },
  { gap: 1 },
  { maker: true, en: 'Made by Lee Jimin', ko: '이지민 제작' },
  { en: 'Thank you for playing.', ko: '플레이해 주셔서 고맙습니다.', color: '#ffffff' },
  { en: 'If you can, go and look at the sky today.', ko: '오늘, 하늘 한번 올려다봐 주세요.', color: '#a8fbff' },
];

// --- data logs (archive) -----------------------------------------------------------------
// unlock: 'start' | 's1'..'s6' (sector cleared) | 'mem' (all memory echoes)
const LOGS = [
  { id: 'bloom', unlock: 'start',
    title: { en: 'NEWS ARCHIVE — 2061.04.12', ko: '뉴스 아카이브 — 2061.04.12' },
    body: { en: "Chain explosions tear through the Incheon chemical belt. A toxic cloud reaches Seoul by nightfall. Hospitals stop admitting patients at 3 a.m. Authorities are calling it 'the Grey Bloom'.", ko: '인천 화학 단지에서 연쇄 폭발이 일어났다. 유독 구름은 해 질 무렵 서울에 닿았다. 새벽 3시, 병원들은 환자 수용을 중단했다. 당국은 이를 \'회색 개화\'라고 부르고 있다.' } },
  { id: 'halcyon', unlock: 'start',
    title: { en: 'NEXUS PRESS RELEASE — 2064', ko: '넥서스 보도자료 — 2064' },
    body: { en: "Project HALCYON: one billion air-scrubbing nanites, free for every citizen. Designed by Dr. Yoon Haeun. 'Breathe easy, Neo-Seoul. Nexus is in the air.'", ko: '할시온 프로젝트: 공기를 정화하는 10억 개의 나노봇, 모든 시민에게 무상 제공. 설계 윤해은 박사. "안심하고 숨 쉬세요, 네오서울. 넥서스가 공기 속에 있습니다."' } },
  { id: 'tos', unlock: 'start',
    title: { en: 'COURIER TERMS OF SERVICE §14', ko: '배달부 이용 약관 제14조' },
    body: { en: 'The Courier waives all claims to wages lost during reassignment, injury, memory maintenance or disposal. The Courier agrees that their identity is a licensed service of Nexus Dynamics and may be revoked. Tap AGREE to continue breathing.', ko: '배달부는 재배치, 부상, 기억 정비 또는 폐기 기간 중 발생한 임금 손실에 대한 모든 청구권을 포기한다. 배달부는 자신의 신원이 넥서스 다이내믹스의 라이선스 서비스이며 언제든 철회될 수 있음에 동의한다. 계속 숨 쉬시려면 \'동의\'를 누르세요.' } },
  { id: 'mindlink', unlock: 's1',
    title: { en: 'INTERNAL MEMO — NEXUS R&D, 2071', ko: '내부 메모 — 넥서스 연구개발부, 2071' },
    body: { en: '97% of inhaled Halcyon nanites attach themselves to the brain. Recommend we stop calling this a side effect. Marketing proposes the name MINDLINK. Recommend the haze remain at current density.', ko: '사람이 들이마신 할시온 나노봇의 97%가 뇌에 달라붙음. 이를 더 이상 부작용이라 부르지 말 것을 권고함. 마케팅팀은 \'마인드링크\'라는 이름을 제안함. 안개 농도는 현 수준으로 유지할 것을 권고함.' } },
  { id: 'air', unlock: 's1',
    title: { en: 'AIR PRICING TABLE — 2089', ko: '공기 요금표 — 2089' },
    body: { en: "BASIC (grey): free, ad-supported. PLUS (filtered): 39,000 per month. PLATINUM (blue-tinted, scent of pine): 1,200,000 per month. Missed payments are converted into Mindlink debt. 'Your lungs, your choice.'", ko: '베이직(회색): 무료, 광고 포함. 플러스(필터): 월 39,000. 플래티넘(푸른빛, 솔향 첨가): 월 1,200,000. 연체 시 마인드링크 부채로 전환됩니다. "당신의 폐, 당신의 선택."' } },
  { id: 'yoon1', unlock: 's1',
    title: { en: 'PERSONAL LOG — DR. YOON HAEUN', ko: '개인 기록 — 윤해은 박사' },
    body: { en: "They want the haze to stay. A clean sky means no network. I built these machines to give people air, not to wrap a leash around their minds. I am writing something they won't like.", ko: '그들은 안개가 걷히지 않길 바란다. 하늘이 맑아지면 네트워크도 사라지니까. 나는 사람들에게 공기를 주려고 이 기계를 만들었다. 그들의 정신에 목줄을 채우려고 만든 게 아니다. 그들이 좋아하지 않을 것을 쓰고 있다.' } },
  { id: 'curfew', unlock: 's2',
    title: { en: 'MINDLINK ENFORCEMENT NOTICE', ko: '마인드링크 집행 공지' },
    body: { en: 'Citizens experiencing headaches after 23:00 are reminded that curfew compliance improves wellbeing. Persistent nonconformity may result in a Mindlink wellness adjustment.', ko: '23시 이후 두통을 겪는 시민 여러분, 통금 준수가 행복 지수를 높인다는 점을 기억해 주십시오. 지속적인 불응 시 마인드링크 웰니스 조정이 시행될 수 있습니다.' } },
  { id: 'yoon2', unlock: 's2',
    title: { en: 'PERSONAL LOG — DR. YOON HAEUN', ko: '개인 기록 — 윤해은 박사' },
    body: { en: 'DAWN is finished. One command: eat the smog, then dissolve. The network dies with the haze. They watch every channel, so I need a courier nobody would ever search. Forgive me, little light.', ko: '새벽 프로토콜이 완성됐다. 명령은 하나. 스모그를 먹어 치우고, 스스로 분해될 것. 안개와 함께 네트워크도 죽는다. 그들은 모든 채널을 감시하니, 아무도 뒤지지 않을 배달부가 필요하다. 용서해 주렴, 작은 빛.' } },
  { id: 'disposal', unlock: 's2',
    title: { en: 'NEXUS SECURITY REPORT', ko: '넥서스 보안 보고서' },
    body: { en: "Courier L-0447 'LUMEN': memory state blank. Reassigned to delivery routes. Rating 4.1 (declining). Unknown data remains inside the subject's head. Flagged for disposal.", ko: '배달부 L-0447 \'루멘\': 기억 상태 공백. 배달 경로에 재배치. 별점 4.1(하락 중). 대상의 머릿속에 정체불명의 데이터가 남아 있음. 폐기 대상으로 지정.' } },
  { id: 'ledger', unlock: 's3',
    title: { en: 'PAYMENT LEDGER — 2074.11', ko: '지불 장부 — 2074.11' },
    body: { en: "Informant: MOTH (routing engineer). Request: lifetime filter subscription, child size. Delivered: location of Dr. Yoon Haeun. Status: PAID. Note: informant asked twice whether she would be hurt. Answer not recorded.", ko: '정보원: 모스(라우팅 엔지니어). 요청: 평생 필터 구독권, 아동용. 제공: 윤해은 박사의 위치. 상태: 지급 완료. 비고: 정보원은 그녀가 다치게 되는지 두 번 물었음. 답변은 기록되지 않음.' } },
  { id: 'mira', unlock: 's3',
    title: { en: 'MIRA DESIGN DOCUMENT', ko: '미라 설계 문서' },
    body: { en: "Goal: replace the need for friends. KPI: hours of loneliness converted into watch time. Note from QA: users report MIRA 'understands them better than people do'. This is working as intended.", ko: '목표: 친구의 필요성을 대체할 것. 핵심 지표: 외로움의 시간을 시청 시간으로 전환. QA 비고: 사용자들이 미라가 \'사람보다 나를 더 잘 이해한다\'고 응답함. 의도대로 작동 중.' } },
  { id: 'complaint', unlock: 's3',
    title: { en: 'RESIDENT COMPLAINT #88213', ko: '주민 민원 #88213' },
    body: { en: "The sky above my dome is turning blue and it is ruining the ad visibility. Also, my children are asking questions. I pay for a premium plan. Please restore the grey.", ko: '우리 돔 위의 하늘이 파랗게 변해서 광고가 잘 안 보입니다. 게다가 아이들이 자꾸 질문을 합니다. 저는 프리미엄 요금제를 쓰고 있어요. 회색으로 복구해 주세요.' } },
  { id: 'hound', unlock: 's4',
    title: { en: 'UNIT FILE — HOUND', ko: '유닛 파일 — 하운드' },
    body: { en: 'Formerly courier L-0446, SEO SEO-YEON. Captured 2073. System load: 100%. Memory: 0%. Loyalty: not applicable. No remaining capacity for disloyalty. Recommended as model for future couriers.', ko: '전 배달부 L-0446, 서서연. 2073년 포획. 시스템 부하: 100%. 기억: 0%. 충성도: 해당 없음. 불충을 품을 여력이 남아 있지 않음. 향후 배달부의 모델로 추천됨.' } },
  { id: 'receipt', unlock: 's4',
    title: { en: 'RECEIPT — LETHE ARCHIVE', ko: '영수증 — 레테 기록소' },
    body: { en: "Item: 'my daughter's first word'. Condition: vivid. Paid: one month's rent. Thank you for choosing Lethe. Remember less. Live more.", ko: '품목: \'딸이 처음 한 말\'. 상태: 선명함. 지급액: 월세 1개월분. 레테를 선택해 주셔서 감사합니다. 덜 기억하고, 더 사세요.' } },
  { id: 'argent', unlock: 's4',
    title: { en: 'BOARD MINUTES — 2080', ko: '이사회 회의록 — 2080' },
    body: { en: "CEO Argent's upload to the Mindlink core was successful. The board will now receive direction directly from the network. Dissenting members have been... harmonized.", ko: '아르젠트 CEO의 마인드링크 코어 업로드가 성공적으로 완료됨. 이사회는 앞으로 네트워크로부터 직접 지시를 받게 됨. 반대 의견을 낸 이사들은... 조화로워졌음.' } },
  { id: 'yoon3', unlock: 's5',
    title: { en: 'PERSONAL LOG — DR. YOON HAEUN', ko: '개인 기록 — 윤해은 박사' },
    body: { en: 'The flaw I cannot fix: the key must melt in the lock. DAWN needs a living mind to carry it into the core, and that mind dissolves with the network. I will not ask anyone to do this. I will go myself.', ko: '고칠 수 없는 결함 하나. 열쇠는 자물쇠 안에서 녹아야 한다. 새벽 프로토콜을 코어까지 가져갈 살아 있는 정신이 필요하고, 그 정신은 네트워크와 함께 분해된다. 누구에게도 이걸 부탁하지 않겠다. 내가 직접 가겠다.' } },
  { id: 'pr', unlock: 's5',
    title: { en: 'PR MEMO — SKY ANOMALIES', ko: 'PR 메모 — 하늘 이상 현상' },
    body: { en: "Frame clear sky as a 'weather hazard'. Do not use the word 'blue'. Suggested slogan: 'Grey is safe. Grey is home.' Remind influencers that looking up is a neck strain risk.", ko: '맑은 하늘을 \'기상 위험\'으로 규정할 것. \'파란색\'이라는 단어 사용 금지. 추천 슬로건: "회색은 안전합니다. 회색은 집입니다." 인플루언서들에게 위를 올려다보는 것이 목 건강에 해롭다는 점을 상기시킬 것.' } },
  { id: 'moths', unlock: 's5',
    title: { en: 'UNDERCITY BROADCAST', ko: '지하도시 방송' },
    body: { en: 'To anyone still breathing on their own: the Moths are real. We have filters, food, and a clinic that asks no questions. Follow the green lanterns down.', ko: '아직 스스로 숨 쉬는 모든 이들에게. 나방단은 실재한다. 우리에겐 필터와 식량, 그리고 아무것도 묻지 않는 시술소가 있다. 초록 등불을 따라 내려오라.' } },
  { id: 'echo', unlock: 's6',
    title: { en: 'FRAGMENT — UNKNOWN SOURCE', ko: '단편 — 출처 불명' },
    body: { en: 'If you are reading this, the courier made it. Tell them the sky was always theirs. — H.Y.', ko: '이 글을 읽고 있다면, 배달부가 해낸 거야. 사람들에게 전해 줘. 하늘은 언제나 그들의 것이었다고. — H.Y.' } },
  { id: 'lullaby', unlock: 's6',
    title: { en: 'HANDWRITTEN NOTE — LULLABY', ko: '손글씨 메모 — 자장가' },
    body: { en: "The rain is a letter from the sky / it says: I'm still here, I'm still blue / and when you cannot see me / look up anyway / I am looking too.", ko: '비는 하늘이 보낸 편지 / 아직 여기 있다고, 아직 파랗다고 / 내가 보이지 않을 때에도 / 그래도 올려다보렴 / 나도 너를 보고 있으니.' } },
  { id: 'q_noodle', unlock: 'q_noodle',
    title: { en: 'NOTE UNDER A NOODLE BOWL', ko: '국수 그릇 밑의 쪽지' },
    body: { en: 'Granny, I washed the bowl. Not very well, sorry. I counted my noodles for once instead of my stars. There were a lot of them. Keep one seat for me tomorrow. — Min', ko: '할머니, 그릇 씻어서 보내요. 깨끗하진 않아요, 죄송해요. 오늘은 별점 대신 국수 가닥을 세어 봤어요. 엄청 많더라고요. 내일도 자리 하나 맡아 주세요. — 민' } },
  { id: 'q_photo', unlock: 'q_photo',
    title: { en: 'ATTENDANCE SHEET, BLOCK 4 SCHOOL', ko: '4구역 학교 출석부' },
    body: { en: 'Seventeen names in neat handwriting. Next to one of them, crossed out for ten years, someone has written in fresh ink: "Ara. Late. Present."', ko: '또박또박 적힌 이름 열일곱 개. 10년 동안 지워져 있던 이름 하나 옆에, 새 잉크로 이렇게 적혀 있다. "아라. 지각. 출석."' } },
  { id: 'q_glove', unlock: 'q_glove',
    title: { en: 'STAFF CONTRACT, TORN IN HALF', ko: '반으로 찢긴 고용 계약서' },
    body: { en: 'Clause 9: household staff may not descend below the haze line, as contact with the underground lowers property values. Across it, in marker: "I QUIT. My son is up to here now." There is a line drawn on the wall next to it.', ko: '제9조. 가사 직원은 안개선 아래로 내려갈 수 없다. 지하와의 접촉은 부동산 가치를 떨어뜨린다. 그 위에 매직으로 이렇게 적혀 있다. "그만둡니다. 우리 아들은 이제 키가 여기까지 온대요." 옆 벽에는 선 하나가 그어져 있다.' } },
  { id: 'q_ring', unlock: 'q_ring',
    title: { en: 'LETHE ARCHIVE, REFUND REQUEST', ko: '레테 기록소 환불 신청서' },
    body: { en: 'Item to return: one wedding, one honeymoon, forty years of breakfast. Reason: "Sold by mistake." Clerk\'s note: items already resold. Customer says never mind, she will make new ones.', ko: '반환 요청 품목: 결혼식 하나, 신혼여행 하나, 40년 치 아침 식사. 사유: "실수로 팔았음." 담당자 메모: 이미 재판매된 품목임. 고객이 괜찮다고, 새로 만들겠다고 함.' } },
  { id: 'q_lunch', unlock: 'q_lunch',
    title: { en: 'STICKY NOTE ON A LUNCHBOX LID', ko: '도시락 뚜껑에 붙은 쪽지' },
    body: { en: '"Come home today." Under it, in larger handwriting: "On my way. Bought eggs."', ko: '"오늘은 집에 와." 그 아래에 더 큰 글씨로. "가는 중. 계란 사 간다."' } },
  { id: 'q_letter', unlock: 'q_letter',
    title: { en: 'A LETTER, THIRTEEN YEARS LATE', ko: '13년 늦은 편지' },
    body: { en: "Dear Haneul. I wrote this many times and it always starts with sorry. So this time I will start with something else. I still remember how you counted clouds that weren't there. You always got to a hundred.", ko: '하늘이에게. 이 편지를 여러 번 썼는데 늘 미안하다는 말로 시작하더라. 그래서 이번엔 다르게 시작할게. 네가 있지도 않은 구름을 세던 걸 아직 기억해. 넌 언제나 백까지 셌지.' } },
  { id: 'garden', unlock: 'mem',
    title: { en: 'PHOTOGRAPH — ROOFTOP, 2073', ko: '사진 — 옥상, 2073' },
    body: { en: 'Two people in muddy gloves, laughing at a very small tomato. On the back, in pen: "First harvest. Little light says it tastes like sunlight. I said that is not a taste. Apparently it is now."', ko: '흙투성이 장갑을 낀 두 사람이 아주 작은 토마토를 보며 웃고 있다. 뒷면에 펜으로: "첫 수확. 작은 빛이 햇빛 맛이 난대. 그런 맛은 없다고 했더니, 이제부터 있대."' } },
];
