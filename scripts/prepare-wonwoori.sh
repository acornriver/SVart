#!/bin/zsh
# 원우리 작가님 곡(바이노럴, 곡 정면 방향별) → 감상 화면용 AAC (12/01)
# 원본: render/wonwoori-2026-11-30/binaural_72 (git 밖, 72개 · 5° 간격). 12/01엔 10° 간격 36개만 썼고, 12/05 방향 모핑(희언 님 요청, 사용자 선택)으로 5° 72개 모두.
# 이미 있는 파일은 건너뜀(FORCE=1이면 다시 만듦).
# 1) 되풀이 이음매: 원곡 길이(8,996,974 표본) 뒤 울림 꼬리 1.5 s(72,000 표본)를 처음에 겹쳐 더함 (README 권고)
# 2) 작가님 Max 패치처럼 리미터(−1 dBFS, limi~ 대신 ffmpeg alimiter)로 꼭대기(약 +6 dBFS)를 누른 뒤 GAIN_DB만큼 낮춤 (12/02 작가 요청 '원본처럼 충분히 크게').
#    모든 방향이 같은 설정이라 방향끼리 크기 차이는 그대로. 앱이 곡 크기를 맞춘 뒤 tour.js의 gainDb(+4)를 더함
# 3) AAC 256 kb/s, 48 kHz 스테레오 → media/audio/wonwoori/az000.m4a …
set -e
cd "${0:A:h}/.."
SRC=render/wonwoori-2026-11-30/binaural_72
OUT=media/audio/wonwoori
GAIN_DB=-2
LIMIT=0.8     # −1.9 dBFS: 패치(−1 dB)보다 0.9 dB 깊게. (Claude가 정함)
BODY=8996974
mkdir -p $OUT
for az in $(seq ${STEP_FROM:-0} ${STEP:-5} 355); do
  [ -f "$OUT/az$(printf %03d $az).m4a" ] && [ -z "$FORCE" ] && continue
  a=$(printf %03d $az)
  f=$(ls $SRC/wonwoori_binaural_az${a}_*.wav)
  ffmpeg -v error -y -i "$f" -filter_complex \
    "[0:a]asplit=2[m][t];[m]atrim=end_sample=$BODY,asetpts=PTS-STARTPTS[body];[t]atrim=start_sample=$BODY,asetpts=PTS-STARTPTS[tail];[body][tail]amix=inputs=2:duration=first:normalize=0,alimiter=limit=${LIMIT}:attack=5:release=50:level=disabled,volume=${GAIN_DB}dB[o]" \
    -map "[o]" -c:a aac -b:a 256k -ar 48000 -movflags +faststart "$OUT/az$a.m4a"
done
ls $OUT | wc -l
