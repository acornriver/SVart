#!/usr/bin/env python3
"""청감타워 휴대폰 화면(SVartTower/mobile/audio/) 곡 6개를 휴대폰 크기로 만든다 (12/06).
예전 파일은 약 −34 LUFS(북서울 소리는 −42~−49)에 코드가 0.23배를 더 곱해 아주 작게 들렸음(원우리 작가 제보).
목표 −18 LUFS, 트루피크 −1.5 dBTP(리미터), AAC 192k 48 kHz. 숫자는 Claude가 정함.
원본: 작가 곡 = render/ 마스터(git 밖, 체크섬), 북서울 소리 = media/audio/*.m4a(SVart 웹용)
사용: python3 scripts/prepare-tower-mobile-audio.py [--check]"""
import json, re, subprocess, sys, os
FF = '/opt/homebrew/bin/ffmpeg'
TOWER = os.path.join(os.path.dirname(__file__), '..', '..', 'SVartTower', 'mobile', 'audio')
ROOT = os.path.join(os.path.dirname(__file__), '..')
TARGET, CEIL = -18.0, -1.5
SRC = {
  'wonwoori': 'render/wonwoori-2026-11-30/binaural_72/wonwoori_binaural_az000_front.wav',
  'felix': 'render/felix-2026-12-01/Scintillating Registers - Master 24bit48Khz.wav',
  'collab': 'render/felix-2026-12-01/FlxWon Version Rhythmus 3 Master 24bit48Khz.wav',
  'water': 'media/audio/water.m4a', 'train-go': 'media/audio/train-go.m4a', 'car-move': 'media/audio/car-move.m4a',
}
def measure(path, af=''):
  out = subprocess.run([FF, '-hide_banner', '-nostats', '-i', path, '-af', (af + ',' if af else '') + 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
  i = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1]); p = float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', out)[-1])
  return i, p
def main():
  check = '--check' in sys.argv
  for key, rel in SRC.items():
    dst = os.path.join(TOWER, key + '.m4a')
    if not check:
      src = os.path.join(ROOT, rel)
      if not os.path.exists(src):
        import glob; cands = sorted(glob.glob(os.path.join(ROOT, os.path.dirname(rel), '*000*')))
        assert cands, f'원본 없음: {rel}'; src = cands[0]
      i, _ = measure(src)
      gain = TARGET - i
      lim = 10 ** (CEIL / 20)
      # 리미터가 센 부분을 누르면 크기가 조금 줄어 한 번 더 맞춤
      for _ in range(2):
        af = f'aresample=192000,volume={gain:.2f}dB,alimiter=limit={lim:.4f}:level=disabled:attack=5:release=80,aresample=48000'
        subprocess.run([FF, '-v', 'error', '-y', '-i', src, '-af', af, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', dst], check=True)
        got, _ = measure(dst)
        if abs(got - TARGET) < 0.3: break
        gain += TARGET - got
    i, p = measure(dst)
    print(f'{key:9s} {i:6.1f} LUFS  peak {p:5.1f} dBFS  {os.path.getsize(dst)/1e6:.1f} MB')
    assert abs(i - TARGET) < 0.6 and p <= -0.5, key
main()
