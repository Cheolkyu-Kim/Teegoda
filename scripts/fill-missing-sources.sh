#!/usr/bin/env bash
# 이번 매일 수집에서 출처 하나가 통째로 못 왔을 때(예: 바이골프 4묶음 모두 시간 초과로 원본 0개),
# 바로 전 매일 수집 실행들의 원본(raw-*)에서 그 출처 파일을 가져와 사이트에서 사라지지 않게 합니다.
# - 이번 실행에 같은 이름의 원본(raw-이름)이 있으면 건드리지 않아요.
# - 이미 있는 파일은 덮어쓰지 않고(cp -n), 오늘 이전 날짜 파일은 가져오지 않아요.
# - keep-previous.sh(data 브랜치) 다음에 돌려서, data 브랜치에 있는 더 새 파일이 이깁니다.
# (2026-12-13: 바이골프가 4시간 50분 시간 초과로 원본 0개 → 마지막 올리기에서 바이골프 1,471곳이 사이트에서 빠짐)
# 사용법: GH_TOKEN=... R=owner/repo scripts/fill-missing-sources.sh <data 폴더> <이번 실행 id>
set -u
DIR="${1:-data}"; CUR="${2:-}"
[ -n "$CUR" ] && [ -n "${R:-}" ] || { echo "실행 id·저장소가 없어 건너뛰어요"; exit 0; }
TODAY=$(TZ=Asia/Seoul date +%F)
HAVE=$(gh api "repos/$R/actions/runs/$CUR/artifacts?per_page=100" --jq '.artifacts[]|select(.expired|not)|.name' 2>/dev/null)
GOT=""; n=0
for id in $(gh api "repos/$R/actions/workflows/daily.yml/runs?status=completed&per_page=6" --jq ".workflow_runs[]|select(.id!=$CUR)|.id" 2>/dev/null); do
  for a in $(gh api "repos/$R/actions/runs/$id/artifacts?per_page=100" --jq '.artifacts[]|select((.name|startswith("raw-")) and (.expired|not))|"\(.id):\(.name)"' 2>/dev/null); do
    name=${a##*:}
    # 날짜별 묶음(raw-YYYY-MM-DD)은 keep-previous 가 맡아요. 출처별 묶음만 봅니다.
    echo "$name" | grep -qE '^raw-[0-9]{4}-' && continue
    echo "$HAVE" | grep -qxF "$name" && continue
    echo "$GOT" | grep -qxF "$name" && continue
    rm -rf /tmp/fm && mkdir -p /tmp/fm
    gh api "repos/$R/actions/artifacts/${a%%:*}/zip" > /tmp/fm.zip 2>/dev/null && unzip -oq /tmp/fm.zip -d /tmp/fm || { echo "받기 실패: $name ($id)"; continue; }
    k=0
    for f in $(find /tmp/fm -type f -name '*.json'); do
      b=$(basename "$f"); d=$(echo "$b" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -1)
      [ -n "$d" ] && [[ "$d" < "$TODAY" ]] && continue
      [ -e "$DIR/$b" ] && continue
      cp "$f" "$DIR/$b" && k=$((k+1))
    done
    GOT="$GOT
$name"
    [ "$k" -gt 0 ] && { echo "이번에 없던 $name: 실행 $id 의 원본 ${k}개로 채움"; n=$((n+k)); }
  done
done
echo "전 실행 원본으로 채운 파일 ${n}개"
