#!/usr/bin/env bash
# 오늘 매일 수집(daily.yml)이 아직 시작되지 않았으면 시작합니다. daily-start.yml 이 새벽에 여러 번 부릅니다.
# GitHub 예약 실행은 몇 시간씩 밀리거나 건너뛰기도 해서(2026-12-28 은 3시간, 12-29 는 08:48 까지 시작 안 함),
# 예약 한 번에 기대지 않고 여러 번 깨워 그중 먼저 온 것이 시작합니다. 손으로 시작한 실행은 밀리지 않아요.
# 사용법: GH_TOKEN=... R=owner/repo scripts/daily-start.sh   (시험용: NOW=<유닉스 초> DRY=1)
set -euo pipefail
NOW="${NOW:-$(date +%s)}"
export TZ=Asia/Seoul
H=$((10#$(date -d "@$NOW" +%H)))
# 많이 밀려 낮 12시 뒤나 새벽 4시 전에 온 예약은 무시합니다(먼 날짜 수집·다음 날 수집과 겹치지 않게).
if [ "$H" -lt 4 ] || [ "$H" -ge 12 ]; then echo "수집을 시작할 시간이 아니에요($H시)"; exit 0; fi
SINCE=$(TZ=UTC date -d "@$(date -d "$(date -d "@$NOW" +%F) 04:00" +%s)" +%FT%TZ)
# 조회가 실패하면 여기서 멈춥니다(이미 도는데 또 시작하지 않게). 다음 예약이 다시 확인해요.
N=$(gh api "repos/$R/actions/workflows/daily.yml/runs?per_page=20" --jq "[.workflow_runs[]|select(.created_at >= \"$SINCE\")]|length")
if [ "$N" -gt 0 ]; then echo "오늘 수집이 이미 시작됐어요(${N}번)"; exit 0; fi
echo "오늘 수집을 시작해요"
[ -n "${DRY:-}" ] || gh api -X POST "repos/$R/actions/workflows/daily.yml/dispatches" -f ref=main
