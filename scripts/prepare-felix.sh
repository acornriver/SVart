#!/bin/zsh
# 펠릭스 쿠빈 <반짝이는 레지스터>, 원우리 × 펠릭스 쿠빈 <레지스터 응답> → 감상 화면용 AAC (12/02)
# 원본: render/felix-2026-12-01/ (git 밖, 작가 전달 마스터 24bit WAV 2개 + SHA256SUMS)
#   - Scintillating Registers - Master 24bit48Khz.wav (실제 44.1 kHz, 205 s, true peak +0.3 dBTP)
#   - FlxWon Version Rhythmus 3 Master 24bit48Khz.wav (48 kHz, 181 s, true peak −1.1 dBTP)
# 앱은 불러올 때 K-가중 크기를 LOUD_TARGET으로 맞추므로, 여기서는 AAC 변환 때 넘치지 않도록 −2 dB만 낮춤 (Claude가 정함)
# SVart: AAC 256 kb/s 48 kHz → media/audio/felix.m4a, collab.m4a
# SVartTower(휴대폰): 192 kb/s → ../SVartTower/mobile/audio/felix.m4a, collab.m4a (타워가 있을 때만)
#   휴대폰은 곡마다 크기를 맞추지 않으므로 원우리 곡(mobile/audio/wonwoori.m4a)과 같은 약 −34 LUFS로 낮춤 (Claude가 정함)
# 영상(12/02 작가 전달 스펙트로그램, 원본 1920×960 60 fps, 곡과 같은 길이): 쿠빈 솔로곡.mp4, 콜라보 곡.mp4
#   → media/video/felix.mp4, collab.mp4: 1280×640 30 fps H.264 CRF 24, 소리 없음(소리는 앱이 따로 냄). 곡 재생 시간에 맞춰 돎(tour.js의 syncVideo) (Claude가 정함)
set -e
cd "${0:A:h}/.."
SRC=render/felix-2026-12-01
GAIN_DB=-2
TOWER=../SVartTower/mobile/audio
enc() { ffmpeg -v error -y -i "$1" -af "volume=${4:-$GAIN_DB}dB" -c:a aac -b:a $2 -ar 48000 -ac 2 -movflags +faststart "$3"; }
(cd $SRC && shasum -a 256 -c SHA256SUMS)
enc "$SRC/Scintillating Registers - Master 24bit48Khz.wav" 256k media/audio/felix.m4a
enc "$SRC/FlxWon Version Rhythmus 3 Master 24bit48Khz.wav" 256k media/audio/collab.m4a
if [ -d $TOWER ]; then
  enc "$SRC/Scintillating Registers - Master 24bit48Khz.wav" 192k $TOWER/felix.m4a -16.5
  enc "$SRC/FlxWon Version Rhythmus 3 Master 24bit48Khz.wav" 192k $TOWER/collab.m4a -18.3
fi
venc() { ffmpeg -v error -y -i "$1" -an -vf "scale=1280:640:flags=lanczos,fps=30" -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 24 -preset slow -movflags +faststart "$2"; }
venc "$SRC/쿠빈 솔로곡.mp4" media/video/felix.mp4
venc "$SRC/콜라보 곡.mp4" media/video/collab.mp4
