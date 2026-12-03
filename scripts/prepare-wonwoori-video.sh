#!/bin/zsh
# 원우리 <전극 응답> 작가 영상(12/02 전달, 3410×1938 60 fps, 곡과 같은 약 187 s) → 감상 화면 배경 (12/03)
# 원본: render/wonwoori-video-2026-12-02/전극응답_영상.mov (git 밖, SHA256SUMS)
# → media/video/wonwoori.mp4: 아래 42 px(분석 프로그램의 "Computing (9x%)" 글자)를 잘라 1280×712 30 fps H.264 CRF 24, 소리 없음(소리는 앱이 ⑥ 방향 바이노럴로 따로 냄).
#   곡 재생 시간에 맞춰 돎(tour.js의 syncVideo). 쿠빈·콜라보(scripts/prepare-felix.sh)와 같은 설정 (Claude가 정함)
set -e
cd "${0:A:h}/.."
SRC=render/wonwoori-video-2026-12-02
(cd $SRC && shasum -a 256 -c SHA256SUMS)
ffmpeg -v error -y -i "$SRC/전극응답_영상.mov" -an -vf "crop=3410:1896:0:0,scale=1280:712:flags=lanczos,fps=30" -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 24 -preset slow -movflags +faststart media/video/wonwoori.mp4
ls -la media/video/wonwoori.mp4
