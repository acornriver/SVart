#!/bin/zsh
# 원우리 작가님 곡(바이노럴, 곡 정면 방향별) → 감상 화면용 AAC (12/01)
# 원본: render/wonwoori-2026-11-30/binaural_72 (git 밖, 72개 · 5° 간격). 앱은 ⑥ 해상도와 같은 10° 간격 36개만 씀(사용자 선택).
# 1) 되풀이 이음매: 원곡 길이(8,996,974 표본) 뒤 울림 꼬리 1.5 s(72,000 표본)를 처음에 겹쳐 더함 (README 권고)
# 2) 72개 모두 같은 크기 기준이라 같은 양(GAIN_DB)만 낮춤: 꼭대기 약 +6 dBTP → 약 −3 dBTP. 방향끼리 차이는 그대로
# 3) AAC 256 kb/s, 48 kHz 스테레오 → media/audio/wonwoori/az000.m4a …
set -e
cd "${0:A:h}/.."
SRC=render/wonwoori-2026-11-30/binaural_72
OUT=media/audio/wonwoori
GAIN_DB=-9
BODY=8996974
mkdir -p $OUT
for az in $(seq 0 10 350); do
  a=$(printf %03d $az)
  f=$(ls $SRC/wonwoori_binaural_az${a}_*.wav)
  ffmpeg -v error -y -i "$f" -filter_complex \
    "[0:a]asplit=2[m][t];[m]atrim=end_sample=$BODY,asetpts=PTS-STARTPTS[body];[t]atrim=start_sample=$BODY,asetpts=PTS-STARTPTS[tail];[body][tail]amix=inputs=2:duration=first:normalize=0,volume=${GAIN_DB}dB[o]" \
    -map "[o]" -c:a aac -b:a 256k -ar 48000 -movflags +faststart "$OUT/az$a.m4a"
done
ls $OUT | wc -l
