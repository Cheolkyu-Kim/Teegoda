#!/usr/bin/env bash
# 서로 다른 사이트를 받는 수집기들을 한 작업 안에서 동시에 돌립니다(사이트마다는 전과 똑같이 한 줄로, 같은 간격).
# 표준 입력 한 줄 = "이름|명령". 한 줄 안의 명령들(; 로 이음)은 차례로 돕니다(같은 사이트는 한 줄에 넣기).
# 하나가 실패해도 나머지는 계속하고(전의 continue-on-error 와 같음), 끝나면 수집기별 로그와 걸린 시간을 보여 줍니다.
# 사용법: scripts/lanes.sh <<'L'
#   티업|node collectors/teeup/fetch.mjs --date 2026-12-10
#   골팡|node collectors/golfpang/fetch.mjs --date 2026-12-10 --kind booking; node collectors/golfpang/fetch.mjs --date 2026-12-10 --kind join
# L
set -u
LOG=$(mktemp -d)
i=0
names=()
while IFS='|' read -r name cmd; do
  [ -n "${name// /}" ] || continue
  name=$(echo "$name" | sed 's/^ *//;s/ *$//')
  i=$((i+1)); names+=("$name")
  ( s=$(date +%s); bash -c "$cmd" < /dev/null > "$LOG/$i.log" 2>&1; rc=$?; echo "$rc $(( $(date +%s) - s ))" > "$LOG/$i.rc" ) &
done
wait
echo "== 수집기별 결과 =="
for n in $(seq 1 $i); do
  read -r rc sec < "$LOG/$n.rc"
  printf '%-28s 코드 %-3s %4d분 %02d초\n' "${names[$((n-1))]}" "$rc" $((sec/60)) $((sec%60))
done
for n in $(seq 1 $i); do
  echo "::group::${names[$((n-1))]}"
  cat "$LOG/$n.log"
  echo "::endgroup::"
done
exit 0
