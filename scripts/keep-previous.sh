#!/usr/bin/env bash
# 이번 수집에서 아직(또는 실패로) 받지 못한 원본 파일을, 지난번 data 브랜치에 올라간 같은 파일로 채웁니다.
# 예: 일본은 국내보다 늦게 끝나서, 먼저 올리는 사이트(publish)에는 일본 새 가격이 아직 없습니다.
#     그때 이 스크립트가 어제 받은 일본 가격을 그대로 두어, 새 가격이 올 때까지 화면이 비지 않게 합니다.
# 오늘 이전 날짜 파일은 채우지 않고, 이번에 새로 받은 파일은 절대 덮어쓰지 않습니다.
# 이번 수집에서 한 날짜라도 받은 출처만 채웁니다. 수집을 멈춘 출처(예: 제휴 전까지 뺀 곳)는 다시 살아나지 않습니다.
# KEEP_ALL=1: 출처 확인 없이 빠진 파일을 모두 채웁니다(수집이 아직 도는 중이라 몇몇 출처는 아직 한 날짜도 안 왔을 때. 사이트 다시 만들기용).
# 사용법: [KEEP_ALL=1] scripts/keep-previous.sh <원본 폴더(data)>
set -u
DIR="${1:-data}"
mkdir -p "$DIR"
TODAY=$(TZ=Asia/Seoul date +%F)
TOMORROW=$(TZ=Asia/Seoul date -d tomorrow +%F)
git fetch -q origin +data:refs/remotes/origin/data 2>/dev/null || { echo "지난 data 브랜치가 없어 채우지 않아요"; exit 0; }
key() { echo "$1" | sed -E 's/[0-9]{4}-[0-9]{2}-[0-9]{2}/D/'; }
ACTIVE=$(for x in "$DIR"/*.json; do [ -e "$x" ] && key "$(basename "$x")"; done | sort -u)
n=0
for f in $(git ls-tree -r --name-only origin/data -- data/ 2>/dev/null); do
  b=$(basename "$f")
  d=$(echo "$b" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -1)
  # 날짜 없는 파일(예: greenlight.json, 모든 날짜를 한 파일에)은 KEEP_ALL 일 때만 채웁니다(한 출처만 다시 받을 때 빠지지 않게).
  if [ -z "$d" ]; then
    [ "${KEEP_ALL:-}" = "1" ] && [ ! -e "$DIR/$b" ] && git show "origin/data:$f" > "$DIR/$b" && n=$((n+1)) && echo "지난 수집분 유지: $b"
    continue
  fi
  [[ "$d" < "$TODAY" ]] && continue
  [ -e "$DIR/$b" ] && continue
  [ "${KEEP_ALL:-}" = "1" ] || echo "$ACTIVE" | grep -qxF "$(key "$b")" || continue
  git show "origin/data:$f" > "$DIR/$b" && n=$((n+1)) && echo "지난 수집분 유지: $b"
done
# 이번에 받은 파일이 비어 있는데(받다가 끊김 등) 지난 수집분에는 가격이 있으면, 비우지 않고 지난 수집분을 둡니다.
# (2026-12-10: 골프세이버스 묶음 하나가 첫 요청에서 끊겨 빈 파일이 올라가 사이트에서 그 골프장들이 사라질 뻔함)
# 단, 오늘·내일 날짜는 예약 마감으로 정말 비는 게 정상이라 채우지 않습니다(어제 받은 마감된 가격이 남지 않게).
# (2026-12-11: 자란골프·라쿠텐 해외의 오늘 날짜가 마감돼 비었는데 어제 가격 158건이 사이트에 남았음)
for x in "$DIR"/*.json; do
  [ -e "$x" ] || continue
  b=$(basename "$x")
  d=$(echo "$b" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -1)
  [ -n "$d" ] && [[ ! "$d" > "$TOMORROW" ]] && continue
  [ "$(tr -d ' \n\r' < "$x" | head -c 3)" = "[]" ] || continue
  prev=$(git ls-tree -r --name-only origin/data -- "data/$b" 2>/dev/null)
  [ -n "$prev" ] || continue
  [ "$(git show "origin/data:data/$b" | tr -d ' \n\r' | head -c 3)" = "[]" ] && continue
  git show "origin/data:data/$b" > "$x" && n=$((n+1)) && echo "빈 파일이라 지난 수집분 유지: $b"
done
echo "지난 수집분으로 채운 파일 ${n}개"
