/**
 * 청각 다변기 (Sound Variator) - 화면 문구 (한국어 / English)
 *
 * 모든 안내 문구를 여기 한곳에 키로 모읍니다. 화면은 t('키')로만 문구를 가져옵니다.
 * - 말투: 차민휘 지시문의 존댓말 안내 (11/05부터. 예전의 달팽이 반말은 없앰)
 * - 음성 안내 자막은 VOICE_COPY에 번호로 모으고, 그 번호가 곧 media/voice의 파일 번호입니다.
 */

const LANGS = ['ko', 'en'];

// 단계 이름 (안내는 VOICE_COPY의 음성·자막)
const STAGE_COPY = {
  PART1_VOLUME: { ko: { title: '편한 크기' }, en: { title: 'Comfortable volume' } },
  PART1_LOW: { ko: { title: '꼬리 빚기' }, en: { title: 'Shape the tail' } },
  PART1_HIGH: { ko: { title: '머리 빚기' }, en: { title: 'Shape the head' } },
  PART1_REGISTER: { ko: { title: '껍질 얹기' }, en: { title: 'Place the shell' } },
  PART2_SENSITIVITY: { ko: { title: '어디까지 들리나요?' }, en: { title: 'How high can you hear?' } },
  PART2_CENTER: { ko: { title: '어디가 가장 편한가요?' }, en: { title: 'Where does it feel most comfortable?' } },
  PART2_EAR: { ko: { title: '어느 쪽 소리가 더 높게 들리나요?' }, en: { title: 'Which side sounds higher?' } },
  RESULT: { ko: { title: '나의 청감' }, en: { title: 'My ear profile' } },
  MUSIC: { ko: { title: '여섯 가지 소리 들어보기' }, en: { title: 'Listen to six sounds' } },
  PART2_PITCH: { ko: { title: '올라갔나요? 내려갔나요?' }, en: { title: 'Up or down?' } }
};

// 음성 안내의 자막 (차민휘 지시문 그대로, media/voice 파일과 번호가 같음). 재생 시점은 part1_audio.js · part2_audio.js
// 녹음이 아직 없는 줄. 녹음이 오면 media/voice에 넣고 여기서 지움. 그 전까지는 소리 없이 자막만 나옴
const VOICE_PENDING = {
  // 분석 화면 새 대사. m6-1 · m6-3은 11/22 새 녹음('중앙'·'가운데' 표현 없이)으로 교체됨
  // m9-8(곡을 다 들은 뒤 청감타워 안내)은 11/22 녹음이 와서 뺌
  ko: ['m9-5', 'm9-6'],
  en: ['m9-5', 'm9-6']
};

const VOICE_COPY = {
  '1-1': { ko: '손가락으로 화면을 위로 쓸어 올려보세요.', en: "Swipe up on the screen with your finger." },
  '1-2': { ko: '달팽이의 몸이 쭉 늘어나요.', en: "Watch the snail’s body stretch." },
  '1-3': { ko: '아래로 쓸어 내리면 몸이 줄어들어요.', en: "Swipe down to make its body shrink." },
  '1-4': { ko: '소리도 함께 커지고 작아지는 걸 들어보세요.', en: "Listen as the sound gets louder and softer, too." },
  '1-5': { ko: '편안하게 들리면 달팽이를 길게 눌러주세요.', en: "When the sound feels comfortable, press and hold the snail." },
  '1-6': { ko: '선택하신 소리에 맞춰 몸의 크기가 정해졌어요.', en: "The snail’s body size is now set to match the sound you chose." },
  '2-1': { ko: '달팽이가 조금씩 모습을 갖춰가고 있어요.', en: "The snail is taking shape, little by little." },
  '2-2': { ko: '이번에는 편안하게 들리는 소리에 맞춰 꼬리를 다듬어볼게요.', en: "Now, let’s adjust its tail to match a sound that feels comfortable to you." },
  '2-3': { ko: '손가락으로 화면을 위아래로 쓸며 소리의 변화를 들어보세요.', en: "Swipe up and down on the screen with your finger, and listen to how the sound changes." },
  '2-4': { ko: '가장 편안하게 들리는 소리를 찾으셨다면, 달팽이를 길게 눌러주세요.', en: "Once you find the sound that feels most comfortable, press and hold the snail." },
  '2-5': { ko: '선택하신 소리에 맞춰 꼬리 모양이 정해졌어요.', en: "The tail’s shape is now set to match the sound you chose." },
  '3-1': { ko: '꼬리에 이어, 이번에는 머리를 다듬어볼게요.', en: "Now that we’ve adjusted the tail, let’s shape the head." },
  '3-2': { ko: '손가락으로 화면을 위아래로 쓸며 소리의 변화를 들어보세요.', en: "Swipe up and down on the screen with your finger, and listen to how the sound changes." },
  '3-3': { ko: '가장 편안하게 들리는 소리를 찾아보세요.', en: "Find the sound that feels most comfortable to you." },
  '3-4': { ko: '편안하게 들리면 달팽이를 길게 눌러주세요.', en: "When the sound feels comfortable, press and hold the snail." },
  '3-5': { ko: '선택하신 소리에 맞춰 머리 모양이 정해졌어요.', en: "The head’s shape is now set to match the sound you chose." },
  '4-1': { ko: '이제 등껍질의 자리를 정해볼게요.', en: "Now, let’s choose where the shell will sit." },
  '4-2': { ko: '같은 멜로디를 세 가지 소리로 들려드릴게요.', en: "You’ll hear the same melody played with three different sounds." },
  '4-3': { ko: '소리가 나오는 동안 표시되는 자리를 함께 살펴보세요.', en: "As each sound plays, look at the position marked on the screen." },
  '4-4': { ko: '세 자리를 하나씩 눌러 멜로디를 다시 들어보세요.', en: '' },
  '4-5': { ko: '가장 편안하게 들리는 자리를 고른 뒤, 달팽이를 길게 눌러주세요.', en: "Choose the position where the sound feels most comfortable, then press and hold the snail." },
  '4-6': { ko: '선택하신 소리에 맞춰 등껍질의 자리가 정해졌어요.', en: "The shell’s position is now set to match the sound you chose." },
  '4-7': { ko: '더듬이를 누르면 세 가지 소리를 다시 들을 수 있어요.', en: '' },
  '4-8': { ko: '세 가지 소리를 차례로 다시 들려드릴게요.', en: '' },
  '5-1': { ko: '이번에는 소리가 언제 사라지는지 들어볼게요.', en: "This time, listen for the moment the sound disappears." },
  '5-2': { ko: '달팽이를 오른쪽으로 밀어 소리가 사라지는 곳에서 멈춘 뒤, 달팽이를 길게 눌러주세요.', en: "Slide the snail to the right until the sound disappears. Stop there, then press and hold the snail to confirm." },
  '5-3': { ko: '한 번 더 들어보시려면 더듬이를 눌러주세요.', en: '' },
  '5-4': { ko: '다음으로 넘어가려면 달팽이를 길게 눌러주세요.', en: "To continue, press and hold the snail." },
  '5-5': { ko: '소리를 듣는 동안 달팽이의 선이 돌돌 말렸어요.', en: "As you listened, the snail’s line coiled up." },
  '5-6': { ko: '같은 방법으로 한 번 더 들어볼게요.', en: '' },
  '5-7': { ko: '아직 소리가 시작되기 전이에요.', en: "The sound hasn’t started yet." },
  '5-8': { ko: '더듬이를 눌러 다시 들어보세요.', en: '' },
  '6-1': { ko: '이번에는 소리가 가운데에서 들리도록 맞춰볼게요.', en: "This time, let’s adjust the sound so you hear it in the center." },
  '6-2': { ko: '손가락으로 화면을 왼쪽이나 오른쪽으로 쓸어보세요.', en: "Swipe left or right on the screen with your finger." },
  '6-3': { ko: '소리가 가운데에서 들리면, 달팽이를 길게 눌러주세요.', en: "When you hear the sound in the center, press and hold the snail." },
  '6-4': { ko: '한 번 더 가운데를 찾아볼게요.', en: "Let’s find the center once more." },
  '6-5': { ko: '달팽이의 색이 정해졌어요.', en: "The snail’s color is now set." },
  '7-1': { ko: '이번에는 소리가 들리는 방향을 찾아볼게요.', en: "This time, let’s find which side the sound is coming from." },
  '7-2': { ko: '방금 들은 소리가 어느 쪽 귀에서 들리는지 들어보세요.', en: "Notice which ear you heard the sound in." },
  '7-3': { ko: '높은 음이 들린 쪽으로 달팽이를 밀어주세요.', en: "Slide the snail toward the side where you heard the higher note." },
  '7-4': { ko: '손을 떼면 선택이 완료돼요.', en: "Lift your finger to confirm your choice." },
  '7-5': { ko: '세 번 진행할게요.', en: "We’ll do this three times." },
  '7-6': { ko: '달팽이의 등껍질 모양이 정해졌어요.', en: "The shape of the snail’s shell is now set." },
  '8-1': { ko: '마지막으로, 두 소리를 듣고 달팽이를 움직여볼게요.', en: "Finally, let’s listen to two sounds and move the snail." },
  '8-2': { ko: '뒤의 소리가 앞의 소리보다 올라가는 느낌이면, 달팽이를 오른쪽으로 밀어주세요.', en: "If the second sound seems to go up from the first, slide the snail to the right." },
  '8-3': { ko: '내려가는 느낌이면, 왼쪽으로 밀어주세요.', en: "If it seems to go down, slide the snail to the left." },
  '8-4': { ko: '손을 떼면 선택이 완료돼요.', en: "Lift your finger to confirm your choice." },
  '8-5': { ko: '다섯 번 진행할게요.', en: "We’ll do this five times." },
  '8-6': { ko: '선택에 따라 달팽이가 움직이며, 흔적을 남겼어요.', en: "As you made your choices, the snail moved and left a trail." },
  '9-1': { ko: '지금까지 고른 소리가 모여, 한 마리의 달팽이가 완성됐어요.', en: "All the sounds you’ve chosen have come together, and your snail is now complete." }
};

const COPY = {
  ko: {
    'ear.pitchHelp': '소리 크기 말고, 음의 높이를 들어보세요.',
    'voice.volume': '안내 음량',
    'pitch.first': '첫 음',
    'voice.skip': '톡 하면 넘기기 ▶',
    'pitch.second': '두 번째 음',
    'intro.before': '모든 귀는 ',
    'intro.after': ' 이다',
    'intro.placeholder': '이름',
    'intro.headphones': '헤드폰을 착용해주세요.',
    'intro.tap': '화면을 눌러 시작해요', // 12/05 일반 관람객 QC: 누르면 시작한다는 걸 알기 어려웠음 (사용자 선택, 문구는 Claude가 정함)
    'intro.name': '괄호 안에 이름을 입력해주세요.',
    'intro.done': '입력을 마치면 키보드의 완료를 눌러주세요.',
    'intro.voice': '음성 안내',

    'hint.listening': '잘 들어보세요…',
    'hint.analysis': '음악 들으러 가기 →',
    'music.send': '청감 타워로 보내고 QR 받기 →',
    'music.sendNote': '작가 세 곡을 다 들으면 청감 타워로 갈지 물어봐요',
    'music.preview': '작가 세 곡을 끝까지 차례로 들어보세요',
    'music.artistTrack': '작가 곡',
    'music.towerPrompt': '청감 타워로 갈까요?', // 12/06 작가 요청: 작가 세 곡 뒤 선택지 (예전 m9-8 문장 전체)
    'music.choiceSend': '청감 타워로 보내기 →',
    'music.choiceStay': '계속 음악 감상하기',
    'music.towerArrow': '청감 타워로 보내기',
    'result.compare': '비교하며 듣기',
    'hint.result1': '슬라이더로 원래 소리와 내 귀 소리를 비교해보세요',
    'hint.result2': '달팽이를 오른쪽으로 밀면 청감 타워로 가요',
    'result.eqOrig': '원래 소리',
    'result.eqMine': '내 귀',


    'axis.loud': '큰 소리',
    'axis.quiet': '작은 소리',
    'ear.L': '왼쪽',
    'ear.R': '오른쪽',
    'pitch.L': '내려갔어요',
    'pitch.R': '올라갔어요',
    'center.L': '왼쪽으로 치우친 가운데',
    'center.C': '한가운데',
    'center.R': '오른쪽으로 치우친 가운데',
    'side.L': '왼쪽 귀',
    'side.R': '오른쪽 귀',

    'result.before': '모든 귀는 ',
    'result.after': ' 이다',
    'result.original': '원래 소리를 듣는 중',
    'tour.line': '이 귀로 북서울미술관 주변을 걸어 볼게요',
    'tour.now': '지금 걷는 곳',
    'artist.wonwoori': '원우리',
    'artist.felix': '펠릭스 쿠빈',
    'artist.collaboration': '원우리 × 펠릭스 쿠빈',
    'track.wonwoori': '<전극 응답>',
    'track.felix': '<반짝이는 레지스터>',
    'track.collab': '<레지스터 응답>',
    'place.water': '당현천 소리',
    'place.train-go': '중계역 지하철 소리',
    'place.car-move': '북서울미술관 앞 소리',
    'sent.title': '청감 타워로 갔어요', // 12/05 띄어쓰기를 녹음(m9-8)·버튼과 같게 (사용자 선택)
    'sent.sub': '다음 귀를 기다릴게요',
    'tower.scan': '휴대폰으로 내 달팽이와 다른 귀의 소리를 들어보세요',
    'tower.tap': '{t} 뒤 처음으로 돌아가요', // {t} = 남은 시간 m:ss (12/05, 사용자 선택)
    'word.low': '저음',
    'word.high': '고음',
    'row.volume': '크기',
    'row.low': '꼬리 · 저음',
    'row.high': '머리 · 고음',
    'row.register': '껍질 · 음역',
    'row.hearing': '꼬임 · 들리는 높이',
    'row.pan': '색 · 가운데',
    'row.ear': '더듬이 · 우세 귀',
    'row.pitch': '바탕음/배음',
    'register.LOW': '저음역',
    'register.MID': '중음역',
    'register.HIGH': '고음역',
    'pitch.F': '바탕음 귀',
    'pitch.B': '두 귀',
    'pitch.H': '배음 귀',
    'khz': (k) => `${k} kHz까지`,
    'lowWords': ['얇게', '그대로', '웅웅'],
    'highWords': ['보들', '그대로', '쨍'],
  },
  en: {
    'ear.pitchHelp': 'Listen for pitch, rather than volume.',
    'voice.volume': 'Voice volume',
    'pitch.first': 'First',
    'voice.skip': 'Tap to skip ▶',
    'pitch.second': 'Second',
    'intro.before': 'All Ears Are ',
    'intro.after': '',
    'intro.placeholder': 'name',
    'intro.headphones': 'Please put on your headphones.',
    'intro.tap': 'Tap anywhere to start',
    'intro.name': 'Please enter your name inside the brackets.',
    'intro.done': 'When you’re finished, tap Done on the keyboard.',
    'intro.voice': 'Voice guide',

    'hint.listening': 'Listen…',
    'hint.analysis': 'Listen to music →',
    'music.send': 'Send to the Hearing Tower and get the QR →',
    'music.sendNote': "After the three artist tracks, we'll ask about the Hearing Tower",
    'music.preview': 'Listen to the three artist tracks, one after another',
    'music.artistTrack': 'Artist track',
    'music.towerPrompt': 'Shall we go to the Hearing Tower?',
    'music.choiceSend': 'Send to the Hearing Tower →',
    'music.choiceStay': 'Keep listening',
    'music.towerArrow': 'Send to the Hearing Tower',
    'result.compare': 'Compare',
    'hint.result1': 'Slide to compare the original sound and your ear',
    'hint.result2': 'Push the snail to the right to send it to the Hearing Tower',
    'result.eqOrig': 'Original',
    'result.eqMine': 'My Ear',


    'axis.loud': 'Loud',
    'axis.quiet': 'Quiet',
    'ear.L': 'Left',
    'ear.R': 'Right',
    'pitch.L': 'Down',
    'pitch.R': 'Up',
    'center.L': 'Middle, leaning left',
    'center.C': 'Right in the middle',
    'center.R': 'Middle, leaning right',
    'side.L': 'Left ear',
    'side.R': 'Right ear',

    'result.before': 'All Ears Are ',
    'result.after': '',
    'result.original': 'Playing the original',
    'tour.line': 'Let’s walk around the Buk-Seoul Museum of Art with these ears',
    'tour.now': 'Now walking',
    'artist.wonwoori': 'WONWOORI',
    'artist.felix': 'Felix Kubin',
    'artist.collaboration': 'WONWOORI × Felix Kubin',
    'track.wonwoori': 'Adaptive Response',
    'track.felix': 'Scintillating Registers',
    'track.collab': 'Register Response',
    'place.water': 'Sounds of Danghyeoncheon Stream',
    'place.train-go': 'Sounds of Junggye Station subway',
    'place.car-move': 'Sounds outside Buk-Seoul Museum of Art',
    'sent.title': 'Off to the Hearing Tower',
    'sent.sub': 'Waiting for the next ear',
    'tower.scan': 'Use your phone to hear your snail and the sound of other ears',
    'tower.tap': 'Returns to the start in {t}',
    'word.low': 'low',
    'word.high': 'high',
    'row.volume': 'Size',
    'row.low': 'Tail · low',
    'row.high': 'Head · high',
    'row.register': 'Shell · register',
    'row.hearing': 'Twist · highest heard',
    'row.pan': 'Color · middle',
    'row.ear': 'Feelers · leading ear',
    'row.pitch': 'Pitch mode',
    'register.LOW': 'Low',
    'register.MID': 'Mid',
    'register.HIGH': 'High',
    'pitch.F': 'Fundamental ear',
    'pitch.B': 'Both ears',
    'pitch.H': 'Overtone ear',
    'khz': (k) => `up to ${k} kHz`,
    'lowWords': ['thin', 'as is', 'warm'],
    'highWords': ['velvet', 'as is', 'shiny'],
  }
};

function currentLang() {
  return window.GlobalState.lang;
}

/** 키 → 지금 언어의 문구. 없으면 한국어, 그래도 없으면 키 그대로 */
/**
 * QR 화면의 작품·전시 크레딧 (원우리 작가 전달 11/13, 문구 그대로). 언어마다 따로 보여 줌.
 * 화면에서 줄을 맞추려고 나눠 적음 (11/15 자간·텍스트 정리): staff = [역할, 이름], tracks = [작가와 제목, 나머지 정보]
 */
const TOWER_CREDITS = {
  ko: {
    work: '모든 귀는 [...] 이다.', // 12/06 작가 요청: 점 세 개
    artist: '원우리 WONWOORI',
    caption: '<모든 귀는 […] 이다>, 2026, 사운드 설치(음악, 청각 검사 알고리즘, 사운드 베리에이터, 개인화된 헤드폰, 태블릿, 실시간 데이터로 구현한 청감 클라우드), 가변 크기. 서울시립 북서울미술관 제작지원.',
    staff: [['프로그래밍', '차민휘'], ['음향 연구', '윤희언'], ['인터렉션 디자인', '강민혁']],
    tracks: [
      ['원우리, <전극 응답>', '2026, 2채널 오디오, 3분. 서울시립 북서울미술관 제작지원.'],
      ['원우리 × 펠릭스 쿠빈, <레지스터 응답>', '2026, 2채널 오디오, 3분. 서울시립 북서울미술관 제작지원.'],
      ['펠릭스 쿠빈, <반짝이는 레지스터>', '2026, 2채널 오디오, 3분. 서울시립 북서울미술관 제작지원.']
    ]
  },
  en: {
    work: 'All Ears Are [...]',
    artist: 'WONWOORI',
    caption: 'All Ears Are [...], 2026, Sound installation (music, hearing test algorithm, sound variator, personalized headphones, tablet, hearing cloud generated from real-time data), Dimensions variable. Commissioned by Buk-Seoul Museum of Art.',
    staff: [['Programming', 'Cha Minhwi'], ['Acoustic Research', 'Yoon HuiEon'], ['Interaction Design', 'acornriver']],
    tracks: [
      ['WONWOORI, Adaptive Response', '2026, 2-channel audio, 3 min. Commissioned by Buk-Seoul Museum of Art.'],
      ['WONWOORI × Felix Kubin, Register Response', '2026, 2-channel audio, 3 min. Commissioned by Buk-Seoul Museum of Art.'],
      ['Felix Kubin, Scintillating Registers', '2026, 2-channel audio, 3 min. Commissioned by Buk-Seoul Museum of Art.']
    ]
  }
};

function t(key) {
  const lang = currentLang();
  const v = COPY[lang][key] !== undefined ? COPY[lang][key] : COPY.ko[key];
  return v !== undefined ? v : key;
}

// 음성 안내 번호 → 지금 언어의 자막
function voiceText(id) {
  return memeText(id) !== undefined ? memeText(id) : (VOICE_COPY[id]?.[currentLang()] || '');
}

function stageCopy(stage) {
  const c = STAGE_COPY[stage];
  return c ? c[currentLang()] || c.ko : null;
}

// 고역 한계 → 나이 표현. 30대 이하로 나올 때만 말하고 그 밖에는 높이만 알려 줌 (사용자 확정 11/12).
// 기준 높이는 Claude가 정한 초안 (작가 예시: 16kHz = 10대). 헤드폰·음량에 따라 달라지므로 재미로만
const HEARING_AGE = [
  { hz: 16000, ko: '10대 청소년', en: 'a teenager' },
  { hz: 15000, ko: '20대', en: 'someone in their twenties' },
  { hz: 14000, ko: '30대', en: 'someone in their thirties' }
];
const LOUD_WORDS_DB = { loud: -12, quiet: -26 }; // ① 이보다 크면 "크게", 작으면 "작게" (Claude가 정함)

/**
 * 분석 화면 글 (원우리 작가 지시 11/12: 항목별로). { title 유형 제목 한 줄, items 항목 문장들 }
 * 항목 순서: ⑦ 우세 귀 · ②③ 저음/고음 · ⑤ 들리는 높이 · ① 크기 · ⑥ 편한 자리 · ④ 음역 · ⑧ 바탕음/배음. 재지 못한 검사는 빠짐
 */
function getSnailAnalysis(profile, psycho, name) {
  const ko = currentLang() === 'ko';
  const pick = (pair) => pair[ko ? 0 : 1];
  const low = shelfToLetter(profile.lowShelf.gain, 'LOW');
  const high = shelfToLetter(profile.highShelf.gain, 'HIGH');
  const names = { TV: ['차분한', 'quiet'], TE: ['가벼운', 'light'], TS: ['선명한', 'crisp'], EV: ['부드러운', 'gentle'], EE: ['균형 잡힌', 'balanced'], ES: ['또렷한', 'bright'], WV: ['포근한', 'warm'], WE: ['묵직한', 'deep'], WS: ['풍성한', 'vivid'] };
  const type = pick(names[low + high] || ['개성 있는', 'distinctive']);
  const items = [];

  const ear = psycho.dominantEar;
  if (ear) items.push(pick(ear === 'LEFT' ? ['당신의 귀는 왼손잡이예요.', 'Your ears are left-handed.'] : ['당신의 귀는 오른손잡이예요.', 'Your ears are right-handed.']));

  items.push(pick({
    TV: ['저음도 고음도 덜어낸 담백한 소리를 선호해요.', 'You prefer a plain sound, with less bass and less treble.'],
    TE: ['저음이 가벼운 소리를 선호해요.', 'You prefer a sound with lighter bass.'],
    TS: ['고음을 더 선호해요.', 'You prefer more treble.'],
    EV: ['고음이 부드러운 소리를 선호해요.', 'You prefer a sound with softer treble.'],
    EE: ['저음과 고음이 고른 소리를 선호해요.', 'You prefer an even balance of bass and treble.'],
    ES: ['고음을 더 선호해요.', 'You prefer more treble.'],
    WV: ['저음을 더 선호해요.', 'You prefer more bass.'],
    WE: ['저음을 더 선호해요.', 'You prefer more bass.'],
    WS: ['저음도 고음도 풍성한 소리를 선호해요.', 'You prefer a full sound, with more bass and more treble.']
  }[low + high]));

  if (typeof psycho.maxFreqHz === 'number') {
    const khz = String(Math.round(psycho.maxFreqHz / 100) / 10);
    const age = HEARING_AGE.find((a) => psycho.maxFreqHz >= a.hz);
    items.push(age
      ? (ko ? `${khz}kHz의 높은 음까지 아주 잘 들어요. 이건 나이로 따지자면 ${age.ko}이에요.` : `You hear very well, all the way up to ${khz} kHz. In ear years, that’s ${age.en}.`)
      : (ko ? `${khz}kHz의 높은 음까지 들어요.` : `You hear up to ${khz} kHz.`));
  }

  const volDb = 20 * Math.log10(Math.max(profile.masterVolume, 1e-4));
  items.push(pick(volDb >= LOUD_WORDS_DB.loud ? ['소리를 크게 듣는 것을 좋아해요.', 'You like to listen loud.']
    : volDb <= LOUD_WORDS_DB.quiet ? ['소리를 작게 듣는 것을 좋아해요.', 'You like to listen quietly.']
      : ['적당한 크기의 소리를 좋아해요.', 'You like a moderate volume.']));

  const center = psycho.centerImage;
  if (center) items.push(pick({
    L: ['소리가 조금 왼쪽에 있을 때 편해요. 왼쪽 귀가 더 편한가 봐요.', 'Sound feels most comfortable a little to your left. Maybe your left ear feels more at home.'],
    C: ['어느 쪽에도 치우치지 않은 소리가 편해요. 두 귀의 균형이 좋아요.', 'Sound that leans to neither side feels best. Your ears are well balanced.'], // 11/22 '가운데' 표현 빼기 (작가 요청, 사용자 선택)
    R: ['소리가 조금 오른쪽에 있을 때 편해요. 오른쪽 귀가 더 편한가 봐요.', 'Sound feels most comfortable a little to your right. Maybe your right ear feels more at home.']
  }[center]));

  const register = profile.registerPeak.register;
  if (register) items.push(pick({
    LOW: ['세 멜로디 중 낮은 멜로디가 가장 편했어요.', 'Of the three tunes, the low one felt most comfortable.'],
    MID: ['세 멜로디 중 가운데 멜로디가 가장 편했어요.', 'Of the three tunes, the middle one felt most comfortable.'],
    HIGH: ['세 멜로디 중 높은 멜로디가 가장 편했어요.', 'Of the three tunes, the high one felt most comfortable.']
  }[register]));

  const pitch = psycho.pitchMode;
  if (pitch) items.push(pick({
    F: ['소리를 받쳐 주는 낮은 바탕음을 따라 음의 움직임을 느껴요.', 'You follow the low foundation of a sound to hear it move.'],
    H: ['소리 위에 겹쳐지는 높은 울림을 따라 음의 움직임을 느껴요.', 'You follow the higher overtones of a sound to hear it move.'],
    B: ['낮은 바탕음과 높은 울림을 함께 따라 음의 움직임을 느껴요.', 'You follow both the low foundation and the higher overtones.']
  }[pitch]));

  // 제목은 동물 유형 (11/22 원우리 작가 확정, cloud/snailAnimal.js). 청감 코드 글자로 골라 타워 휴대폰 화면과 같은 동물이 나옴.
  // 예전 9가지 제목(type)은 공통 파일이 없을 때만 씀
  const lang = ko ? 'ko' : 'en';
  const animal = window.SnailAnimal ? window.SnailAnimal.fromCode(getFullEarCode(profile, psycho)) : null;
  // 한국어 제목은 '당신은 ○○ 달팽이예요!' (12/04 작가 요청, '당신은…!' 녹음과 맞춤). 공통 파일(타워 휴대폰)은 그대로
  if (animal) return { title: (ko ? '당신은 ' : '') + window.SnailAnimal.title(animal, lang), line: window.SnailAnimal.line(animal, lang), animal: animal.id, items };
  const userName = String(name || '').trim();
  return { title: ko ? `${userName ? userName + '님은 ' : '당신은 '}${type} 달팽이예요` : `${userName ? userName + ', your' : 'Your'} snail is ${type}`, line: '', animal: null, items };
}

/**
 * 행동 한 줄 (11/22, 작가 확인한 초안). 검사하는 동안의 시간·조작량으로 고르며 **결과 화면에만** 잠깐 보이고
 * 저장·전송하지 않습니다(사용자 지시: 휘발되는 한 줄. DB 기록은 그대로).
 * stats: { adjustSec ①②③ 실제로 쓸어 내린 시간 평균(첫 쓸기~마지막 쓸기, 초), sweeps ①②③ 돌린 양 평균(그 단계 범위의 몇 배, 1 = 끝에서 끝까지 한 번),
 *          answerSec ⑦⑧ 답하기까지 평균(초) }. 없는 값은 null
 * 위에서부터 먼저 맞는 것 하나. 기준값은 Claude 초안 (11/22 고침: 처음엔 dB 합과 확정 안내 기다리는 시간까지 재서 대부분 '모험가'가 나왔음)
 */
const BEHAVIOUR_LINES = [
  { id: 'ADVENTURER', ko: '모험가 스타일', en: 'Adventurer style', rule: '①②③ 노브를 단계마다 평균 2.5번 이상 끝에서 끝까지 돌림', test: b => b.sweeps !== null && b.sweeps >= 2.5,
    lineKo: '끝에서 끝까지 다 돌려 본 모험가 스타일이에요!', lineEn: 'You turned every knob end to end. Adventurer style!' },
  { id: 'DETECTIVE', ko: '탐정 스타일', en: 'Detective style', rule: '①②③ 단계마다 평균 10초 이상 쓸어 가며 조절', test: b => b.adjustSec !== null && b.adjustSec >= 10,
    lineKo: '오래오래 듣고 골랐어요. 꼼꼼한 탐정 스타일!', lineEn: 'You listened long and chose with care. Detective style!' },
  { id: 'LIGHTNING', ko: '번개 직감파', en: 'Lightning instinct', rule: '⑦⑧ 평균 1초 안에 답함', test: b => b.answerSec !== null && b.answerSec <= 1,
    lineKo: '듣자마자 바로 답! 번개 같은 직감파예요.', lineEn: 'You answered the moment you heard it. Lightning instinct!' },
  { id: 'PHILOSOPHER', ko: '철학자 스타일', en: 'Philosopher style', rule: '⑦⑧ 평균 3초 이상 고민', test: b => b.answerSec !== null && b.answerSec >= 3,
    lineKo: '답 하나에도 깊이 고민했어요. 생각 많은 철학자 스타일.', lineEn: 'Every answer got deep thought. Philosopher style.' },
  { id: 'DECIDER', ko: '결단파', en: 'Quick decider', rule: '①②③ 단계마다 평균 2초 안에 쓸기를 끝냄', test: b => b.adjustSec !== null && b.adjustSec <= 2,
    lineKo: '처음 느낌을 믿고 바로 정했어요. 시원한 결단파!', lineEn: 'You trusted your first feeling. A quick decider!' },
  { id: 'STEADY', ko: '차근차근', en: 'Steady pace', rule: '위 어디에도 해당하지 않음', test: () => true,
    lineKo: '자기 속도대로 차근차근 들었어요.', lineEn: 'You listened at your own steady pace.' }
];

function getBehaviourLine(stats) {
  if (!stats) return null;
  const b = { adjustSec: null, sweeps: null, answerSec: null, ...stats };
  const row = BEHAVIOUR_LINES.find(item => item.test(b));
  return { id: row.id, text: currentLang() === 'ko' ? row.lineKo : row.lineEn };
}
