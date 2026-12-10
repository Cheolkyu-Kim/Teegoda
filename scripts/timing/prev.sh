#!/usr/bin/env bash
# 예약 타이밍 지난 값(timing.json, timing-hist.json.gz)을 <폴더>에 꺼냅니다.
# data 브랜치에 있으면 그것을, 없으면 timing-seed 브랜치의 첫 값(2026-11-26~12-10 수집 기록으로 만든 것)을 씁니다.
set -u
out="$1"; mkdir -p "$out"
for f in timing.json timing-hist.json.gz; do
  git show "origin/data:site/days/$f" > "$out/$f" 2>/dev/null && continue
  rm -f "$out/$f"
done
if [ ! -s "$out/timing.json" ]; then
  git fetch -q origin timing-seed 2>/dev/null && for f in timing.json timing-hist.json.gz; do git show "FETCH_HEAD:$f" > "$out/$f" 2>/dev/null || rm -f "$out/$f"; done
fi
ls -la "$out"/timing* 2>/dev/null || echo "예약 타이밍 지난 값 없음"
exit 0
