/** 한/영 밈사운드 안내 (2026-11-09). 원본·구간표: source/voice/memesound/.
 * m6-1 · m6-3은 11/22 작가 요청으로 '중앙'·'가운데' 표현 없는 새 녹음(_03)으로 교체함. m9-5 · m9-6은 녹음 대기. m9-2는 11/12부터 쓰지 않음.
 * 11/12 f/w/a 새 녹음은 update-2026-11-12/에 보관하며 m9-7도 녹음으로 재생합니다.
 * 한/영 모두 m 접두어의 새 녹음을 사용합니다. 영어 원본·구간표는 en/에 보관합니다.
 */
const MEME_VOICE_COPY = {
  "m1-1": "여러분, 저 커졌다 작아졌다 할 수 있대요! 손가락으로 화면을 위아래로 쓸어보세요.",
  "m1-2": "어? 제가 커지면 소리도 커지고, 제가 작아지면 소리도 작아져요. 같이 들어보세요!",
  "m1-3": "아, 이 정도면 편하다 싶은 순간에요. 화면 속 저를 길게 눌러주세요.",
  "m2-1": "이번엔요, 제 꼬리 차례예요! 손가락으로 화면을 위아래로 쓸면서 소리가 어떻게 바뀌는지 들어보세요.",
  "m2-2": "이 소리가 제일 편하다 싶으면요, 화면 속 저를 길게 눌러주세요!",
  "m3-1": "근데요, 이번엔 제 머리 길이도 바뀐대요! 아까처럼 화면을 위아래로 쓸면서 소리의 변화를 들어보세요.",
  "m3-2": "가장 편하게 들리는 소리를 찾으셨으면 화면 속 저를 길게 눌러주세요. 저, 그 소리로 할게요!",
  "m4-1": "여러분, 저 멜로디 하나 가져왔어요! 같은 멜로디를 세 가지 소리로 들려드릴게요.",
  "m4-2": "소리가 나올 때마다 화면에 자리가 하나씩 표시돼요. 어디인지 같이 봐주세요!",
  "m4-3": "어, 방금 들은 소리 중에 다시 듣고 싶은 게 있으세요? 화면에서 그 자리를 톡 눌러보세요.",
  "m4-4": "세 가지 소리를 하나씩 들어보고요. 제일 편한 소리가 나온 자리를 고른 뒤, 화면 속 저를 길게 눌러주세요.",
  "m4-5": "저 지금 뭐가 되는 거죠?",
  "m5-1": "여러분, 이번엔 소리가 사라진대요! 언제부터 안 들리는지 찾아볼 거예요.",
  "m5-2": "화면 속 저를 오른쪽으로 천천히 밀어보세요. 소리가 더 이상 들리지 않으면 그 자리에서 멈춰주세요.",
  "m5-4": "이제 다음으로 갈까요? 화면 속 저를 길게 눌러주세요!",
  "m5-5": "어? 소리를 듣는 사이에 화면 속 선이 돌돌 감겼어욕!",
  "m6-1": "여러분, 이번엔 소리가 왔다 갔다 하는 걸 들으면서 제일 편하게 들리는 위치를 찾아볼까요?",
  "m6-2": "손가락으로 화면을 왼쪽이나 오른쪽으로 쓸어보세요. 소리도 따라 움직여요!",
  "m6-3": "아, 여기서 들릴 때 제일 편하다 싶으면요, 화면 속 저를 길게 눌러주세요!",
  "m6-4": "이건요, 두 번 해볼게요!",
  "m7-1": "여러분, 저 이번엔 어디로 가야 할까요? 높은 음이 어느 쪽에서 들리는지 찾아볼 거예요.",
  "m7-2": "높은 음이 들린 쪽으로 화면 속 저를 밀어주세요.",
  "m7-3": "자, 세 번 가볼게요!",
  "m8-1": "여러분, 저 마지막까지 왔어요!\n두 소리를 차례로 들어보세요.\n두 번째 소리가 첫 번째보다 높게 들리면, 화면 속 저를 오른쪽으로 밀어주세요.",
  "m8-2": "두 번째 소리가 더 낮게 들리면요? 그땐 화면 속 저를 왼쪽으로 밀어주세요.",
  "m8-3": "다섯 번 해볼게요. 그러면 저, 드디어 완성이에요!",
  "m9-1": "여러분, 저 됐어요! 달팽이가 됐어요!",
  "m9-2": "지금까지 검사해 주셔서 감사합니다!",
  "m9-3": "아, 여기서 작가님들이 만든 소리도 들어볼 수 있어요! 화면에서 듣고 싶은 소리를 하나씩 골라보세요.",
  "m9-4": "자, 당신의 청감 코드는…! 두두둥!",
  "m9-5": "짜잔! 이게 당신의 청감 코드예요!",
  "m9-6": "당신의 청감은 이런 특징이 있어요.",
  "m9-7": "이제 음악을 들으러 가볼까요?",
  "m9-8": "내 귀에 맞춘 음악, 충분히 들어보셨나요?\n저를 오른쪽으로 쭉 밀면 청감 타워로 가요!",
  "m9-8a": "내 귀에 맞춘 음악, 충분히 들어보셨나요?", // 12/06 m9-8 앞 문장을 잘라 씀(−27 LUFS)
  "m9-a00": "당신은…!", // 12/04 동물 제목 앞에 한 박자 쉬고 (한국어만, 원본 source/voice/memesound/update-2026-12-04)
  "m9-a01": "박쥐 달팽이예요!",
  "m9-a02": "공작 달팽이예요!",
  "m9-a03": "하마 달팽이예요!",
  "m9-a04": "돌고래 달팽이예요!",
  "m9-a05": "나무늘보 달팽이예요!",
  "m9-a06": "사자 달팽이예요!",
  "m9-a07": "고양이 달팽이예요!",
  "m9-a08": "고래 달팽이예요!",
  "m9-a09": "다람쥐 달팽이예요!",
  "m9-a10": "부엉이 달팽이예요!",
  "m9-a11": "곰 달팽이예요!"
};
const MEME_VOICE_COPY_EN = {
  "m1-1": "Hey, everyone! I can grow and shrink! Swipe your finger up and down on the screen.",
  "m1-2": "Oh! When I get bigger, the sound gets louder. When I get smaller, it gets quieter. Can you hear it change?",
  "m1-3": "When the volume feels comfortable, press and hold me on the screen.",
  "m2-1": "Now it’s my tail’s turn! Swipe up and down on the screen and listen to how the sound changes.",
  "m2-2": "When you find the sound that feels most comfortable, press and hold me on the screen!",
  "m3-1": "Oh, and this time, my head can get longer or shorter too! Just like before, swipe up and down and listen to how the sound changes.",
  "m3-2": "When you find the sound that feels most comfortable, press and hold me on the screen. I’ll go with that one!",
  "m4-1": "Hey, everyone!!! I’ve got a melody for you!!! I’ll play the same tune three times, with a different sound each time.",
  "m4-2": "As each sound plays, a spot will be marked on the screen. Watch for it!",
  "m4-4": "Listen to all three sounds, one at a time. Choose the spot for the sound that feels most comfortable. Then press and hold me on the screen.",
  "m4-5": "What am I turning into?",
  "m5-1": "Hey, everyone! This time, the sound is going to disappear! Let’s find the moment you stop hearing it.",
  "m5-2": "Slide me slowly to the right. When you can’t hear the sound anymore, stop right there.",
  "m5-4": "Ready to move on? Press and hold me on the screen!",
  "m5-5": "Oh! While you were listening, the line on the screen curled up!",
  "m6-1": "Hey, everyone! As the sound moves, find where it feels best!",
  "m6-2": "Swipe left or right on the screen. The sound moves with your finger!",
  "m6-3": "When you find where the sound feels most comfortable, press and hold me on the screen!",
  "m6-4": "We’ll do this twice!",
  "m7-1": "Hey, everyone! Which way should I go this time? Let’s find out which side the higher note comes from.",
  "m7-2": "Slide me toward the side where you hear the higher note.",
  "m7-3": "All right, let’s do this three times!",
  "m8-1": "Hey, everyone! I made it to the last one!\nListen to the two sounds, one after the other.\nIf the second one sounds higher than the first, slide me to the right.",
  "m8-2": "What if the second one sounds lower? Then slide me to the left.",
  "m8-3": "Let’s do this five times. And now… I’m finally complete, yup!!!",
  "m9-1": "Everyone, I did it! I’m a snail!",
  "m9-2": "Thanks for taking the listening test with me!",
  "m9-3": "Oh, you can listen to sounds made by the artists here, too! Pick the ones you’d like to hear from the screen, one at a time.",
  "m9-4": "And your hearing code is… dun dun duuun!",
  "m9-5": "Ta-da! This is your hearing code!",
  "m9-6": "Here’s what makes your hearing yours.",
  "m9-7": "Shall we listen to some music now?",
  "m9-8": "Have you had a good listen to the music tuned to your ears?\nSlide me to the right to go to the Hearing Tower!",
  "m9-8a": "Have you had a good listen to the music tuned to your ears?", // 12/06 m9-8 first sentence only
  "m9-a01": "You're a Bat Snail!",
  "m9-a02": "You're a Peacock Snail!",
  "m9-a03": "You're a Hippo Snail!",
  "m9-a04": "You're a Dolphin Snail!",
  "m9-a05": "You're a Sloth Snail!",
  "m9-a06": "You're a Lion Snail!",
  "m9-a07": "You're a Cat Snail!",
  "m9-a08": "You're a Whale Snail!",
  "m9-a09": "You're a Squirrel Snail!",
  "m9-a10": "You're an Owl Snail!",
  "m9-a11": "You're a Bear Snail!"
};
const VOICE_PLANS = {
  "adjustVolumeIntro": {
    "ko": [
      "m1-1"
    ],
    "en": [
      "m1-1"
    ]
  },
  "adjustVolumeConfirm": {
    "ko": [
      "m1-3"
    ],
    "en": [
      "m1-3"
    ]
  },
  "adjustVolumeDrag": {
    "ko": [
      "m1-2"
    ],
    "en": [
      "m1-2"
    ]
  },
  "adjustLowIntro": {
    "ko": [
      "m2-1"
    ],
    "en": [
      "m2-1"
    ]
  },
  "adjustLowConfirm": {
    "ko": [
      "m2-2"
    ],
    "en": [
      "m2-2"
    ]
  },
  "adjustHighIntro": {
    "ko": [
      "m3-1"
    ],
    "en": [
      "m3-1"
    ]
  },
  "adjustHighConfirm": {
    "ko": [
      "m3-2"
    ],
    "en": [
      "m3-2"
    ]
  },
  "registerIntro": {
    "ko": [
      "m4-1",
      "m4-2"
    ],
    "en": [
      "m4-1",
      "m4-2"
    ]
  },
  "registerAfter": {
    "ko": [
      "m4-3",
      "m4-4"
    ],
    "en": [
      "m4-4"
    ]
  },
  "sensitivityIntro": {
    "ko": [
      "m4-5",
      "m5-1",
      "m5-2"
    ],
    "en": [
      "m4-5",
      "m5-1",
      "m5-2"
    ]
  },
  "sensitivityConfirm": {
    "ko": [
      "m5-4"
    ],
    "en": [
      "m5-4"
    ]
  },
  "centerIntro": {
    "ko": [
      "m5-5",
      "m6-1",
      "m6-2",
      "m6-4",
      "m6-3"
    ],
    "en": [
      "m5-5",
      "m6-1",
      "m6-2",
      "m6-4",
      "m6-3"
    ]
  },
  "earIntro": {
    "ko": [
      "m7-1",
      "m7-2",
      "m7-3"
    ],
    "en": [
      "m7-1",
      "m7-2",
      "m7-3"
    ]
  },
  "pitchIntro": {
    "ko": [
      "m8-1",
      "m8-2",
      "m8-3"
    ],
    "en": [
      "m8-1",
      "m8-2",
      "m8-3"
    ]
  },
  "result": { "ko": ["m9-1"], "en": ["m9-1"] },
  "resultTease": { "ko": ["m9-4"], "en": ["m9-4"] },
  "resultCode": { "ko": [], "en": [] },
  "resultList": { "ko": [], "en": [] },
  "resultReady": { "ko": ["m9-7"], "en": ["m9-7"] },
  "towerReady": { "ko": ["m9-8"], "en": ["m9-8"] },
  "towerChoice": { "ko": ["m9-8a"], "en": ["m9-8a"] }, // 12/06 m9-8의 앞 문장만(뒤 '오른쪽으로 밀면'은 두 버튼과 안 맞음, 사용자 선택)
  "music": {
    "ko": [
      "m9-3"
    ],
    "en": [
      "m9-3"
    ]
  }
};
// 분석 화면 동물 제목 녹음 (12/02 차민휘 님): m9-a01~a11 = cloud/snailAnimal.js의 LIST 순서(박쥐 … 곰)
function animalVoiceId(animalId) {
  const i = window.SnailAnimal ? window.SnailAnimal.LIST.findIndex((a) => a.id === animalId) : -1;
  return i < 0 ? null : `m9-a${String(i + 1).padStart(2, '0')}`;
}
function voicePlan(key) { return VOICE_PLANS[key][currentLang()]; }
function guideText(key) { return voicePlan(key).map(voiceText).join(' '); }
function memeText(id, lang = currentLang()) {
  return (lang === 'ko' ? MEME_VOICE_COPY : MEME_VOICE_COPY_EN)[id];
}
function voiceIds(lang) { return Object.keys(lang === 'ko' ? MEME_VOICE_COPY : MEME_VOICE_COPY_EN); }
function voiceFile(lang, id) { return `media/voice/memesound/${lang === 'en' ? 'en/' : ''}${id}.mp3`; }
function registerLetters() { return REGISTER_LETTERS; }
