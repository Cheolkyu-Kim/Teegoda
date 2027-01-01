#!/usr/bin/env bash
# 아코디아 할증 캐시 두 개를 합쳐 두 번째 파일에 씁니다. 같은 항목이면 나중에 읽은 것(at)을 남깁니다.
# 사용법: merge-fee-cache.sh <이 묶음 캐시> <다른 묶음 캐시(=결과 파일)>
set -euo pipefail
own=$1; out=$2
[ -s "$out" ] || echo '{}' > "$out"
jq -s '.[1] as $o | $o + (.[0] | with_entries(select(($o[.key].at // "") <= .value.at)))' "$own" "$out" > "$out.tmp"
echo "할증 캐시: 이 묶음 $(jq length "$own")개 + 다른 묶음 $(jq length "$out")개 → $(jq length "$out.tmp")개"
mv "$out.tmp" "$out"
