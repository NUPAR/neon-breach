'use strict';
// ---------------------------------------------------------------------------
// Side deliveries and hideout conversations.
//
// One resident of the undercity asks for one delivery before every sector.
// The recipient waits at that sector's Q spot. Deliveries are optional; each
// one that arrives changes a line of the ending, and all six add a scene.
// ---------------------------------------------------------------------------

const QUESTS = [
  {
    id: 'q_noodle', sector: 1, giver: 'granny', to: 'min', shards: 25, load: 6, item: 'bowl',
    name: { en: 'A BOWL WITH THE LID ON', ko: '뚜껑 덮은 국수' },
    goal: { en: "Bring Granny Oksun's noodles to Min, a courier in Neon Alley.", ko: '옥순 할머니의 국수를 네온 골목의 배달부 민에게 전하기' },
    ask: [
      { who: 'granny', ex: 'smile', en: 'You are the new courier, yes? Good arms. Hold this. Two hands, it is hot.', ko: '네가 새로 온 배달부구나? 팔이 튼튼하네. 이거 받아. 두 손으로. 뜨거워.' },
      { who: 'lumen', en: 'Noodles?', ko: '국수?' },
      { who: 'granny', en: 'For Min. A courier like you, up in the alley. His rating is 3.9, so he hides and does not eat.', ko: '민이라고, 너 같은 배달부야. 저 위 골목에 있어. 별점이 3.9라서 숨어 다니느라 밥도 안 먹어.' },
      { who: 'granny', ex: 'soft', en: 'He used to eat here every night and count the noodles. Tell him his seat is still his seat.', ko: '매일 밤 우리 집에서 먹으면서 국수 가닥을 셌지. 가서 전해 줘. 그 자리, 아직 비워 놨다고.' },
      { who: 'lumen', ex: 'soft', en: 'Order received. Lid stays on.', ko: '주문 접수. 뚜껑 안 열고 갈게.' },
    ],
    give: [
      { who: 'min', ex: 'shock', en: "Don't shoot! I'm at 3.9, I know, I know! I was going to smile more!", ko: '쏘지 마! 3.9인 거 알아, 안다고! 이제부터 더 웃으려고 했어!' },
      { who: 'lumen', en: "I'm not Nexus. I have a delivery. For you.", ko: '넥서스 아니야. 배달 왔어. 너한테.' },
      { who: 'min', en: 'For... me? Nobody sends things to couriers.', ko: '나한테...? 배달부한테 뭘 보내는 사람은 없는데.' },
      { who: 'min', ex: 'sad', en: '...This is the third-table soup. With the lid on, so it stays hot. She always did that.', ko: '...이거, 셋째 자리 국물이네. 식지 말라고 뚜껑 덮은 거. 할머니는 늘 이랬어.' },
      { who: 'lumen', ex: 'soft', en: 'She said your seat is still your seat.', ko: '그 자리, 아직 비워 놨대.' },
      { who: 'min', ex: 'smile', en: 'I want to give you five stars, but I threw my terminal away. Is that okay?', ko: '별 다섯 개 주고 싶은데, 단말기를 버렸거든. 괜찮아?' },
      { who: 'lumen', ex: 'smile', en: 'Best review I ever got.', ko: '지금까지 받은 것 중 최고의 평점이야.' },
    ],
    thanks: [
      { who: 'granny', ex: 'smile', en: 'The bowl came back empty. And badly washed. That is how I know it was really him.', ko: '그릇이 비어서 돌아왔어. 설거지는 엉망이고. 그걸 보니 진짜 민이가 맞네.' },
    ],
    epilogue: { en: "Nobody rates Min anymore, so Min has no rating. Every evening he carries Granny Oksun's noodles through the alley, lid on, both hands.", ko: '이제 아무도 별점을 매기지 않아서, 민에게는 별점이 없다. 민은 매일 저녁 옥순 할머니의 국수를 들고 골목을 걷는다. 뚜껑을 덮고, 두 손으로.' },
  },
  {
    id: 'q_photo', sector: 2, giver: 'teacher', to: 'ara', shards: 30, load: 6, item: 'photo',
    name: { en: 'CLASS OF BLOCK 4', ko: '4구역 학급 사진' },
    goal: { en: 'Bring the class photo to Ara, who works in the Data Center.', ko: '데이터 센터에서 일하는 아라에게 학급 사진 전하기' },
    ask: [
      { who: 'teacher', en: 'I teach the children down here. Reading, numbers, and how to spot a lie in an advertisement.', ko: '여기 지하에서 아이들을 가르치고 있어요. 읽기, 셈, 그리고 광고 속 거짓말 찾는 법도요.' },
      { who: 'teacher', ex: 'soft', en: 'My best student was Ara. She got a job at the Data Center. The whole block celebrated.', ko: '제일 똑똑했던 아이가 아라였어요. 데이터 센터에 취직했을 땐 온 동네가 축하해 줬죠.' },
      { who: 'teacher', ex: 'sad', en: 'Her job is to watch the worst videos in the city and delete them. Fourteen hours a day. She stopped writing years ago.', ko: '도시에서 제일 끔찍한 영상을 보고 지우는 일이래요. 하루에 열네 시간씩. 몇 년 전부터 편지가 끊겼어요.' },
      { who: 'teacher', en: 'This is our class photo. Everyone wrote their name on the back. Please, let her look at one good picture.', ko: '우리 반 사진이에요. 뒤에 모두가 이름을 적었어요. 그 애한테, 좋은 사진도 한 장 보여 주고 싶어요.' },
      { who: 'lumen', en: "I'll put it right in her hand.", ko: '직접 손에 쥐여 줄게요.' },
    ],
    give: [
      { who: 'ara', en: 'Item 4,212. Please hold the content up to the camera. Reason for report?', ko: '4,212번 항목. 콘텐츠를 카메라에 비춰 주세요. 신고 사유는요?' },
      { who: 'lumen', en: "It isn't reported. It's a photo. Turn it over.", ko: '신고된 거 아니야. 그냥 사진이야. 뒤집어 봐.' },
      { who: 'ara', ex: 'shock', en: 'Names... Jihun. Sua. ...That is my handwriting. I used to dot it like that.', ko: '이름이네... 지훈이. 수아. ...이건 내 글씨잖아. 예전엔 점을 이렇게 찍었는데.' },
      { who: 'ara', ex: 'sad', en: 'I deleted 4,211 things today. After a while every face looks the same. I thought mine did too.', ko: '오늘만 4,211개를 지웠어. 계속 보다 보면 얼굴이 다 똑같아져. 내 얼굴도 그런 줄 알았어.' },
      { who: 'lumen', ex: 'soft', en: 'Your teacher still calls your name in class. Every morning.', ko: '선생님은 아직도 아침마다 네 이름을 불러.' },
      { who: 'ara', ex: 'smile', en: 'You know, I have permission to delete anything in this building. I think I will start with the cameras.', ko: '있잖아, 난 이 건물에 있는 건 뭐든 지울 수 있거든. 오늘은 카메라부터 지울래.' },
    ],
    thanks: [
      { who: 'teacher', ex: 'smile', en: 'I called the names this morning and someone said "present" from the back door. I had to stop the lesson for a while.', ko: '오늘 아침 출석을 부르는데, 뒷문에서 누가 "네" 하고 대답했어요. 수업을 잠깐 멈춰야 했답니다.' },
    ],
    epilogue: { en: 'Ara teaches in block 4 now. Her first lesson is always attendance. She reads every name slowly, and waits for every answer.', ko: '아라는 이제 4구역에서 아이들을 가르친다. 첫 수업은 언제나 출석 부르기. 이름을 하나씩 천천히 읽고, 대답을 끝까지 기다린다.' },
  },
  {
    id: 'q_glove', sector: 3, giver: 'jun', to: 'yeonju', shards: 35, load: 7, item: 'glove',
    name: { en: 'THE LEFT GLOVE', ko: '왼쪽 장갑' },
    goal: { en: "Bring Jun's glove to his mother Yeonju in Halcyon Heights.", ko: '준의 장갑을 할시온 하이츠에 있는 엄마 연주에게 전하기' },
    ask: [
      { who: 'jun', en: 'Are you going up to the rich place? My mom is there. She cleans a house with eleven bathrooms.', ko: '부자 동네로 올라가는 거야? 우리 엄마 거기 있어. 화장실이 열한 개인 집을 청소해.' },
      { who: 'lumen', en: 'When did you last see her?', ko: '마지막으로 본 게 언제야?' },
      { who: 'jun', ex: 'sad', en: 'Two years. Workers up there are not allowed to come down. It makes the houses cheaper or something.', ko: '2년 전. 거기서 일하는 사람은 내려오면 안 된대. 집값이 떨어진다나.' },
      { who: 'jun', en: "She knitted me these gloves. Give her the left one. I'll keep the right one. Then we both have half.", ko: '이 장갑, 엄마가 떠 준 거야. 왼쪽을 갖다줘. 오른쪽은 내가 가질게. 그럼 반씩 갖는 거잖아.' },
      { who: 'lumen', ex: 'soft', en: 'Left glove. Got it.', ko: '왼쪽 장갑. 알았어.' },
    ],
    give: [
      { who: 'yeonju', en: "I'm sorry, the family isn't home. Deliveries go to the back door.", ko: '죄송합니다, 지금 주인댁은 안 계세요. 배달은 뒷문으로 부탁드려요.' },
      { who: 'lumen', en: "It's for you. From Jun.", ko: '당신한테 온 거예요. 준이가 보냈어요.' },
      { who: 'yeonju', ex: 'shock', en: "...It's so small.", ko: '...이렇게 작았나.' },
      { who: 'yeonju', ex: 'sad', en: "No. It was exactly right when I left. He won't fit in it anymore, will he?", ko: '아니, 떠날 땐 딱 맞았어요. 이제는 안 들어가겠죠?' },
      { who: 'lumen', en: "He's about this tall. He kept the right one.", ko: '키가 이만해요. 오른쪽은 자기가 갖고 있겠대요.' },
      { who: 'yeonju', ex: 'soft', en: 'That tall... I dusted eleven bathrooms this morning, and I missed that.', ko: '그렇게나... 난 오늘 아침에도 화장실 열한 개를 닦느라, 그걸 못 봤네요.' },
      { who: 'yeonju', ex: 'smile', en: 'Would you hold this apron for me? I am going downstairs.', ko: '이 앞치마 좀 들어 줄래요? 저, 내려갈래요.' },
    ],
    thanks: [
      { who: 'jun', ex: 'smile', en: "Mom's back! She said I grew. I said the gloves shrank. We are still arguing about it.", ko: '엄마 왔어! 엄마는 내가 컸대. 난 장갑이 줄어든 거라고 했고. 아직도 안 끝났어.' },
    ],
    epilogue: { en: 'The gloves are a pair again, and fit nobody. Jun and Yeonju each keep one in a pocket, and swap on Sundays.', ko: '장갑은 다시 한 켤레가 되었지만, 이제 아무에게도 맞지 않는다. 준과 연주는 한 짝씩 주머니에 넣고 다니다가, 일요일마다 바꾼다.' },
  },
  {
    id: 'q_ring', sector: 4, giver: 'dalho', to: 'misun', shards: 40, load: 8, item: 'ring',
    name: { en: 'SIZE SIXTEEN', ko: '16호 반지' },
    goal: { en: "Bring Dalho's ring to his wife Misun in the Lethe Archive.", ko: '달호의 반지를 레테 기록소에 있는 아내 미순에게 전하기' },
    ask: [
      { who: 'dalho', en: 'My hospital bill was the size of a house. My wife told me she had found a good job.', ko: '내 병원비가 집 한 채 값이었어. 아내는 좋은 일자리를 구했다고 했지.' },
      { who: 'dalho', ex: 'sad', en: 'She was selling memories. A few at a time. The honeymoon. Our wedding. One morning she looked at me and asked who I was.', ko: '기억을 팔고 있었던 거야. 조금씩. 신혼여행, 결혼식. 어느 날 아침에 날 보더니, 누구시냐고 묻더라고.' },
      { who: 'lumen', ex: 'sad', en: "...I'm sorry.", ko: '...안됐네요.' },
      { who: 'dalho', ex: 'soft', en: 'She sleeps in a pod at the Archive now. Take her the ring. Size sixteen.', ko: '지금은 기록소 캡슐에서 잔다네. 이 반지 좀 갖다줘. 16호야.' },
      { who: 'dalho', en: "It's fine if she doesn't remember. The finger will.", ko: '기억 못 해도 괜찮아. 손가락은 기억할 테니까.' },
    ],
    give: [
      { who: 'misun', en: 'Hello. Do I know you? People keep asking me that, so I thought I would ask first.', ko: '안녕하세요. 우리 아는 사이인가요? 다들 저한테 그걸 물어서, 이번엔 제가 먼저 물어봤어요.' },
      { who: 'lumen', en: "No. I'm a courier. This is from Dalho.", ko: '아뇨, 전 배달부예요. 달호 씨가 보낸 거예요.' },
      { who: 'misun', en: "I don't know that name. It's a pretty ring. Whose is it?", ko: '모르는 이름이네요. 예쁜 반지예요. 누구 거죠?' },
      { who: 'misun', ex: 'shock', en: '...Oh. It fits.', ko: '...어머. 딱 맞네.' },
      { who: 'misun', en: 'This man. Does he snore?', ko: '그 사람, 혹시 코 골아요?' },
      { who: 'lumen', en: "I don't know.", ko: '그건 잘 모르겠는데요.' },
      { who: 'misun', ex: 'soft', en: 'He does. I am sure of it. Isn\'t that strange? Would you tell me the way?', ko: '골아요. 분명히. 이상하죠? 어디로 가면 되는지, 길 좀 알려 주실래요?' },
    ],
    thanks: [
      { who: 'dalho', ex: 'smile', en: 'She walked in, looked me over, and said, "You\'re shorter than I expected." Forty years ago she said exactly the same thing.', ko: '들어와서 날 쓱 보더니 그러더군. "생각보다 작으시네요." 40년 전에도 똑같이 말했어.' },
    ],
    epilogue: { en: "Misun never got the wedding back. So they held another one. Dalho cried at this one too, and this time she'll remember it.", ko: '미순은 결혼식의 기억을 되찾지 못했다. 그래서 두 사람은 다시 했다. 달호는 이번에도 울었고, 이번에는 미순이 그걸 기억한다.' },
  },
  {
    id: 'q_lunch', sector: 5, giver: 'sora', to: 'taesik', shards: 45, load: 8, item: 'lunch',
    name: { en: 'BURNT EGG ROLL', ko: '탄 계란말이' },
    goal: { en: "Bring Sora's lunchbox to her father Taesik in Nexus Tower.", ko: '소라의 도시락을 넥서스 타워에 있는 아빠 태식에게 전하기' },
    ask: [
      { who: 'sora', en: "My dad fixes elevators in Nexus Tower. He hasn't been home in eleven days.", ko: '우리 아빠, 넥서스 타워에서 엘리베이터 고쳐요. 11일째 집에 안 왔어요.' },
      { who: 'sora', ex: 'angry', en: 'I call him. He says "it is only a drill, please remain at your post". In a voice like a recording.', ko: '전화하면 "훈련 중입니다. 자리를 지켜 주십시오." 이래요. 녹음된 목소리처럼.' },
      { who: 'sora', en: "So I made lunch. The egg roll is a bit burnt. It's always a bit burnt. That's how he'll know.", ko: '그래서 도시락 쌌어요. 계란말이가 좀 탔어요. 원래 맨날 타요. 그러니까 아빠는 알 거예요.' },
      { who: 'sora', ex: 'sad', en: "There's a note on the lid. Don't read it. ...You can read it. It just says come home.", ko: '뚜껑에 쪽지 있어요. 읽지 마세요. ...읽어도 돼요. 그냥 집에 오라는 얘기예요.' },
      { who: 'lumen', ex: 'soft', en: 'Lunch for one. On my way up.', ko: '도시락 하나. 지금 올라갈게.' },
    ],
    give: [
      { who: 'taesik', en: 'This is only a drill. Please remain at your post. This is only a drill.', ko: '훈련 중입니다. 자리를 지켜 주십시오. 훈련 중입니다.' },
      { who: 'lumen', en: 'Half the ceiling is on the floor.', ko: '천장 절반이 바닥에 있는데요.' },
      { who: 'taesik', en: 'It is a very realistic drill. ...What is that smell?', ko: '아주 실감 나는 훈련입니다. ...이거 무슨 냄새죠?' },
      { who: 'taesik', ex: 'shock', en: '...Burnt.', ko: '...탔네.' },
      { who: 'taesik', ex: 'sad', en: 'She always forgets to turn it down. I always tell her medium heat. Medium. What day is it? How long have I been standing here?', ko: '불을 줄이라고 맨날 말하는데. 중불이라고, 중불. 오늘 며칠이죠? 제가 여기 얼마나 서 있었던 거죠?' },
      { who: 'lumen', en: 'Eleven days.', ko: '11일요.' },
      { who: 'taesik', ex: 'smile', en: 'Then I am late. This is Taesik, elevator maintenance. I am clocking out.', ko: '그럼 많이 늦었네요. 승강기 정비 담당 태식, 지금 퇴근하겠습니다.' },
    ],
    thanks: [
      { who: 'sora', ex: 'smile', en: 'He came home and ate the whole thing, then showed me how to turn the heat down. I already know how. I let him.', ko: '아빠가 와서 다 먹었어요. 그러고는 불 줄이는 법을 가르쳐 줬어요. 사실 아는데, 그냥 배웠어요.' },
    ],
    epilogue: { en: 'Taesik leaves work at six every day. The egg roll is still burnt. Nobody in that house wants it fixed.', ko: '태식은 매일 여섯 시에 퇴근한다. 계란말이는 아직도 탄다. 그 집에서 그걸 고치고 싶어 하는 사람은 아무도 없다.' },
  },
  {
    id: 'q_letter', sector: 6, giver: 'moth', to: 'haneul', shards: 50, load: 10, item: 'letter',
    name: { en: 'THIRTEEN YEARS LATE', ko: '13년 늦은 편지' },
    goal: { en: "Find Haneul's echo in the core and give her Moth's letter.", ko: '코어에 남은 하늘이의 메아리에게 모스의 편지 전하기' },
    ask: [
      { who: 'moth', en: 'Lumen. Before you go in. I have... a delivery. I have never asked a courier for one.', ko: '루멘. 들어가기 전에. 부탁할 배달이... 있어. 배달부한테 뭘 부탁하는 건 처음이네.' },
      { who: 'moth', ex: 'sad', en: "Nexus keeps every voice it ever recorded. Haneul's filter had a microphone. If any of her is left, she's in there.", ko: '넥서스는 한 번 녹음한 목소리를 버리지 않아. 하늘이의 필터에도 마이크가 있었어. 조금이라도 남아 있다면, 저 안이야.' },
      { who: 'moth', ex: 'soft', en: "It's a letter. I wrote it thirteen years ago and never had an address.", ko: '편지야. 13년 전에 썼는데, 보낼 주소가 없었어.' },
      { who: 'lumen', ex: 'soft', en: 'Name of the recipient?', ko: '받는 분 성함은요?' },
      { who: 'moth', ex: 'sad', en: '...Haneul. Seven years old. She likes counting things.', ko: '...하늘이. 일곱 살. 숫자 세는 걸 좋아해.' },
    ],
    give: [
      { who: 'haneul', en: 'Ninety-eight. Ninety-nine. A hundred! ...Oh, someone came.', ko: '아흔여덟. 아흔아홉. 백! ...어, 누가 왔네.' },
      { who: 'lumen', ex: 'soft', en: 'Delivery for Haneul.', ko: '하늘이한테 배달 왔어.' },
      { who: 'haneul', ex: 'smile', en: 'I know this handwriting. This is the ugliest handwriting in the world.', ko: '나 이 글씨 알아. 세상에서 제일 못생긴 글씨야.' },
      { who: 'haneul', en: 'It says sorry eleven times. I counted.', ko: '미안하다는 말이 열한 번 있어. 세어 봤어.' },
      { who: 'haneul', ex: 'soft', en: 'Every night, somebody sat next to my bed and counted my breaths. One, two, three. I was only pretending to sleep.', ko: '매일 밤 누가 내 침대 옆에 앉아서 내 숨을 셌거든. 하나, 둘, 셋. 난 자는 척했어.' },
      { who: 'haneul', ex: 'smile', en: "Will you take something back? Say I wasn't scared. And say you can stop counting now.", ko: '가는 길에 전해 줄래? 하나도 안 무서웠다고. 그리고 이제 그만 세도 된다고.' },
      { who: 'lumen', ex: 'sad', en: '...Order received.', ko: '...주문 접수할게.' },
    ],
    thanks: [],
    epilogue: {
      human: { en: 'Deep in the core, Moth hears someone counting. One, two, three. This time it is Haneul who counts, and Moth who falls asleep.', ko: '코어 깊은 곳에서, 모스는 누군가 숫자를 세는 소리를 듣는다. 하나, 둘, 셋. 이번에는 하늘이가 세고, 모스가 잠든다.' },
      machine: { en: 'Moth plays the last message on the line again. "You can stop counting now." That night, for the first time in thirteen years, Moth sleeps without counting.', ko: '모스는 선에 남은 마지막 음성을 다시 듣는다. "이제 그만 세도 된대." 그날 밤, 모스는 13년 만에 처음으로 숫자를 세지 않고 잠든다.' },
    },
  },
];
const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

// shown when all six deliveries arrived
const EPILOGUE_ALL = [
  { panel: 'table', en: 'One evening, somebody carries a table out of the hideout and into the street. Then another table. Then everyone in the block.', ko: '어느 저녁, 누군가 은신처의 식탁을 거리로 들고 나온다. 그다음 식탁도. 그리고 온 동네 사람이 모인다.' },
  { panel: 'table', en: 'There are noodles with the lids on, burnt egg roll, and never enough chairs. One seat stays empty, with a bowl in front of it. The bowl is hot.', ko: '뚜껑 덮은 국수와 탄 계란말이가 있고, 의자는 언제나 모자란다. 자리 하나는 비어 있다. 그 앞에 그릇이 놓여 있다. 그릇은 따뜻하다.' },
  { panel: 'table', en: 'Six deliveries. Nobody left a rating. Everybody remembers the courier.', ko: '여섯 번의 배달. 별점을 남긴 사람은 아무도 없다. 하지만 모두가 그 배달부를 기억한다.' },
];

// ---------------------------------------------------------------------------
// Hideout small talk, by number of purified relays (0-5)
// ---------------------------------------------------------------------------
const HUB_TALK = {
  moth: [
    [{ who: 'moth', en: 'Neon Alley first. The elevator is behind me. Take your time and talk to people. They have never met a courier who stays.', ko: '첫 번째는 네온 골목이야. 승강기는 내 뒤에 있어. 천천히 사람들이랑 얘기도 해 봐. 머물다 가는 배달부는 처음 볼 테니까.' }],
    [{ who: 'moth', ex: 'smile', en: 'I keep checking the air sensor. It went down two points. It has never gone down before.', ko: '자꾸 공기 측정기를 보게 돼. 수치가 2 내려갔어. 내려간 건 처음이야.' }],
    [{ who: 'moth', en: "The Heights has clean air. Don't get used to it. It ruins you for everywhere else.", ko: '하이츠는 공기가 맑아. 익숙해지진 마. 다른 데서 못 살게 되거든.' }],
    [{ who: 'moth', ex: 'sad', en: "You're still talking to me. After what you read.", ko: '아직 나랑 말을 해 주는구나. 그걸 다 읽고도.' }, { who: 'lumen', en: "You're still on the radio. After what you did.", ko: '너도 아직 무전기 앞에 있잖아. 그 일을 하고도.' }, { who: 'moth', ex: 'soft', en: '...Fair.', ko: '...그러게.' }],
    [{ who: 'moth', en: 'Nexus Tower. I used to eat lunch on the 40th floor. Terrible soup. Good windows.', ko: '넥서스 타워. 예전에 40층에서 점심을 먹었어. 국은 형편없었는데, 창문은 좋았지.' }],
    [{ who: 'moth', ex: 'soft', en: 'The chair is ready when you are. There is no hurry. I mean it. Sit with Bori a while.', ko: '의자는 준비됐어. 서두를 거 없어. 진심이야. 보리 옆에 좀 앉아 있다 와.' }],
  ],
  doc: [
    [{ who: 'doc', ex: 'smile', en: "First patient this week who could walk in on their own. I can patch you up here, or bring your load down.", ko: '이번 주에 제 발로 걸어 들어온 환자는 네가 처음이야. 여기서 치료도 해 주고, 부하도 내려 줄 수 있어.' }],
    [{ who: 'doc', en: 'Three people came in today just to ask if the stars are bad for the eyes.', ko: '오늘 손님 셋이 왔는데, 전부 별을 보면 눈이 나빠지냐고 묻더라.' }],
    [{ who: 'doc', en: 'I pulled eleven ports this morning. One of them said, "It\'s so quiet, can you put on some noise?"', ko: '오늘 아침에 단자를 열한 개 뽑았어. 그중 하나가 그러더군. "너무 조용한데, 시끄러운 것 좀 틀어 줄래요?"' }],
    [{ who: 'doc', en: 'Go easy on Moth. Not for Moth. For you. Grudges are heavy, and you carry enough.', ko: '모스한테 너무 그러지 마. 모스가 아니라 널 위해서야. 원망은 무거워. 넌 이미 짐이 많고.' }],
    [{ who: 'doc', ex: 'sad', en: "I knew a courier with a red visor once. She paid me in jokes. I should have asked her name.", ko: '예전에 빨간 바이저를 쓴 배달부가 있었어. 치료비를 농담으로 냈지. 이름을 물어볼걸 그랬어.' }],
    [{ who: 'doc', en: "I'll be holding your wrist the whole time you're under. That's not medicine. I just will.", ko: '네가 들어가 있는 동안 계속 손목을 잡고 있을게. 의학적인 이유는 없어. 그냥 그럴 거야.' }],
  ],
  bori: [
    [{ who: 'bori', en: 'I have six crayons. Grey, grey, black, yellow, green, and light grey.', ko: '나 크레파스 여섯 개 있어. 회색, 회색, 검정, 노랑, 초록, 그리고 연한 회색.' }],
    [{ who: 'bori', ex: 'smile', en: 'Doc says stars are far away. How many blocks?', ko: '닥이 별은 멀리 있대. 몇 구역이나 가야 돼?' }, { who: 'lumen', ex: 'smile', en: 'A lot of blocks.', ko: '아주 많이.' }],
    [{ who: 'bori', en: 'If the cameras are off, can I make a funny face now? Nobody can take points off?', ko: '카메라 꺼졌으면 이제 이상한 표정 지어도 돼? 점수 안 깎여?' }, { who: 'lumen', ex: 'smile', en: 'Show me.', ko: '한번 해 봐.' }],
    [{ who: 'bori', ex: 'sad', en: 'Moth cried yesterday. I gave Moth my yellow crayon. It works for me.', ko: '어제 모스가 울었어. 그래서 노란 크레파스 줬어. 난 그러면 괜찮아지거든.' }],
    [{ who: 'bori', en: 'I drew you. This is you, this is your gun, this is your lunch.', ko: '루멘 그렸어. 이게 루멘이고, 이게 총이고, 이건 도시락이야.' }],
    [{ who: 'bori', ex: 'sad', en: 'Will it hurt, where you are going?', ko: '가는 데, 아파?' }, { who: 'lumen', ex: 'soft', en: 'No. It is like sleeping.', ko: '아니. 자는 거랑 비슷해.' }, { who: 'bori', en: 'Then wake up after.', ko: '그럼 끝나고 일어나.' }],
  ],
  rivet: [
    [
      { who: 'rivet', en: "Rivet. I built guns for Nexus for nineteen years. Then the machine kept my arm and they sent me a bill for the machine.", ko: '리벳이다. 넥서스에서 19년 동안 총을 만들었지. 그러다 기계가 내 팔을 먹었는데, 놈들은 기계 수리비를 청구하더군.' },
      { who: 'rivet', ex: 'smile', en: 'Now I build them for you. Bring shards, and I will make something Nexus regrets.', ko: '이제는 너한테 만들어 줄 거야. 샤드만 가져와. 넥서스가 후회할 물건으로 만들어 줄 테니.' },
    ],
    [{ who: 'rivet', en: 'You used the scatter on a drone from across the street, did you? I can tell. It is crying.', ko: '너 산탄총을 길 건너편 드론한테 쐈지? 보면 알아. 총이 울고 있잖아.' }],
    [{ who: 'rivet', en: 'Shields stop everything except the rail. I know, because I was the one who tested both.', ko: '방패는 레일만 빼고 다 막아. 어떻게 아냐고? 둘 다 내가 시험했거든.' }],
    [{ who: 'rivet', en: 'Hijack a shield bot some time. Watching them argue is the best thing on any screen in this city.', ko: '나중에 방패병 하나 해킹해 봐. 저희끼리 싸우는 꼴이, 이 도시 어느 화면보다 재밌어.' }],
    [{ who: 'rivet', ex: 'sad', en: 'I made the parts for that gunship. Left rotor sticks a little. Consider that my apology.', ko: '그 헬기 부품, 내가 만들었어. 왼쪽 날개가 좀 뻑뻑할 거다. 내 사과라고 생각해.' }],
    [{ who: 'rivet', en: 'After this I am going to make guitars. Same tools. Fewer funerals.', ko: '이거 끝나면 기타를 만들 거야. 연장은 똑같아. 장례식이 줄어들 뿐이지.' }],
  ],
};
// said when an NPC has nothing new to say
const HUB_IDLE = {
  moth: [{ en: 'Ready when you are.', ko: '준비되면 말해.' }],
  doc: [{ en: 'Need a patch-up?', ko: '치료해 줄까?' }],
  bori: [{ en: "I'm drawing. Don't look yet.", ko: '그림 그리는 중이야. 아직 보지 마.' }, { en: 'Come back, okay?', ko: '꼭 돌아와, 알았지?' }],
  rivet: [{ en: 'Shards on the bench. Hands off the bench.', ko: '샤드는 작업대 위에. 손은 작업대 밖에.' }],
};
