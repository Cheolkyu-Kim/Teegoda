// 개인정보 처리방침(/privacy/): 방문 분석(GA4·클래리티) 자동 수집과 국외 이전, 거부 방법을 알립니다. 시행일을 바꿀 때 EFFECTIVE 를 고칩니다.
const EFFECTIVE = '2026년 12월 10일';
export function privacyBody(site) {
  return `<p class="bc"><a href="${site}">티고다</a> › 개인정보 처리방침</p>
<h1>개인정보 처리방침</h1>
<div class="lead">티고다(teegoda.com, 이하 '티고다')는 회원가입 없이 쓰는 골프장 가격비교 서비스예요. 이름·전화번호·이메일 같은 정보를 입력받지 않고, 서비스를 더 낫게 만들기 위한 방문 통계만 자동으로 모아요. 「개인정보 보호법」 제30조에 따라 아래와 같이 알려드려요.</div>
<h2>1. 처리 목적</h2>
<p>방문자 수와 많이 찾는 국가·지역·날짜·골프장, 많이 누르는 버튼과 예약처를 파악해 화면과 비교 범위를 개선하고, 오류를 찾고, 부정 이용을 막는 데 써요. 맞춤형 광고에는 쓰지 않아요.</p>
<h2>2. 처리하는 항목</h2>
<ul>
<li><b>자동으로 모으는 정보</b>: 쿠키와 브라우저별 임의 식별값, 방문한 페이지와 머문 시간, 고른 검색 조건(국가·지역·날짜·인원·정렬·필터), 열어 본 골프장과 누른 예약처, 화면 클릭·스크롤 위치, 접속 기기·브라우저·운영체제·화면 크기·언어, 들어온 경로(검색엔진·링크), 접속 IP로 추정한 국가·도시.</li>
<li><b>골프장 이름 검색어</b>: 찾는 골프장이 목록에 없을 때 그 검색어(앞 60자, 숫자 6자리 이상·이메일 형태는 지움)를 모아 새 골프장을 더하는 데 써요.</li>
<li><b>문의 메일</b>: partner@teegoda.com 으로 메일을 보내시면 보낸 주소와 내용을 답변에 써요.</li>
<li><b>브라우저에만 저장하는 정보</b>: 마지막 검색 조건, 언어 선택, '오늘 하루 보지 않기' 같은 설정은 이용자 기기의 브라우저 저장소에만 두고 티고다로 보내지 않아요.</li>
</ul>
<h2>3. 보유 및 이용 기간</h2>
<p>방문 통계는 수집일로부터 14개월, 화면 녹화는 30일(통계 집계는 최대 13개월) 뒤 각 분석 도구에서 자동으로 지워져요. 문의 메일은 답변을 마친 뒤 1년 안에 지워요. 법령이 따로 보관을 요구하면 그 기간 동안 보관해요.</p>
<h2>4. 파기 절차와 방법</h2>
<p>보유 기간이 끝난 정보는 분석 도구의 자동 삭제 기능으로 지우거나, 복구할 수 없는 방법으로 지워요.</p>
<h2>5. 제3자 제공</h2>
<p>티고다는 개인정보를 제3자에게 제공하지 않아요. 예약처로 이동한 뒤의 예약·결제 정보는 그 예약처가 처리하며, 각 예약처의 처리방침을 따라요.</p>
<h2>6. 처리 위탁과 국외 이전</h2>
<p>아래 업체에 처리를 맡기며, 정보는 서비스를 이용하는 순간 인터넷(암호화 통신)으로 각 업체 서버에 전송·보관돼요. 원하지 않으시면 아래 '9. 거부 방법'으로 언제든 막을 수 있고, 막아도 서비스 이용에는 아무 제한이 없어요.</p>
<table><thead><tr><th>받는 곳 (국가)</th><th>맡기는 일</th><th>이전 항목</th><th>보유 기간</th></tr></thead><tbody>
<tr><td>Google LLC (미국) · <a href="https://policies.google.com/privacy?hl=ko" rel="noopener" target="_blank">처리방침</a></td><td>방문 통계 분석 (구글 애널리틱스)</td><td>2번의 자동 수집 정보</td><td>14개월</td></tr>
<tr><td>Microsoft Corporation (미국) · <a href="https://privacy.microsoft.com/ko-kr/privacystatement" rel="noopener" target="_blank">처리방침</a></td><td>클릭·스크롤 히트맵, 화면 녹화 (마이크로소프트 클래리티, 입력 칸 내용은 가려서 녹화)</td><td>2번의 자동 수집 정보</td><td>녹화 30일, 통계 13개월</td></tr>
<tr><td>Travelpayouts (해외 제휴 네트워크)</td><td>제휴 링크 변환, 제휴 상품 클릭 확인</td><td>누른 제휴 링크, 접속 기기·브라우저 정보, 쿠키</td><td>업체 기준</td></tr>
<tr><td>Cloudflare, Inc. (미국)</td><td>웹사이트 전송·보안, 문의 메일 전달</td><td>접속 IP, 접속 기록, 문의 메일</td><td>전송 후 즉시~업체 기준</td></tr>
</tbody></table>
<h2>7. 이용자의 권리와 행사 방법</h2>
<p>이용자는 언제든 자신의 정보에 대해 열람·정정·삭제·처리정지를 요구할 수 있어요. partner@teegoda.com 으로 요청하시면 지체 없이 처리해 드려요. 다만 티고다는 이름 같은 식별 정보를 갖고 있지 않아 특정 개인의 방문 기록을 찾기 어려울 수 있으며, 이때는 아래 거부 방법으로 앞으로의 수집을 막을 수 있어요.</p>
<h2>8. 안전성 확보 조치</h2>
<p>모든 통신은 암호화(HTTPS)되고, 분석 도구 관리 화면은 2단계 인증을 쓴 운영자 계정만 접근해요. 분석 도구에 이름·연락처 같은 식별 정보를 보내지 않아요.</p>
<h2>9. 자동 수집 장치(쿠키 등)의 설치·운영과 거부</h2>
<p>티고다는 방문 통계를 위해 쿠키와 비슷한 기술을 써요. 아래 방법으로 거부할 수 있고, 거부해도 가격 비교와 예약처 이동은 똑같이 쓸 수 있어요.</p>
<ul>
<li>이 브라우저에서 바로 거부: <button type="button" id="optbtn" class="cta" style="margin:6px 0;border:0;cursor:pointer;font-size:15px">방문 분석 거부하기</button> <span id="optst"></span></li>
<li>브라우저 설정: 크롬 [설정 › 개인정보 보호 및 보안 › 서드 파티 쿠키], 사파리 [설정 › 사파리 › 크로스 사이트 추적 방지], 엣지 [설정 › 쿠키 및 사이트 권한]에서 쿠키를 막을 수 있어요.</li>
<li>구글 애널리틱스 차단 브라우저 부가 기능: <a href="https://tools.google.com/dlpage/gaoptout?hl=ko" rel="noopener" target="_blank">tools.google.com/dlpage/gaoptout</a></li>
<li>브라우저의 GPC(Global Privacy Control) 신호를 켜면 티고다는 방문 분석을 하지 않아요.</li>
</ul>
<h2>10. 행태정보</h2>
<p>티고다는 행태정보(검색·클릭 기록)를 방문 통계에만 쓰고, 맞춤형 광고를 위해 수집하거나 다른 곳에 제공하지 않아요. 예약처·차량 상품 일부 링크에는 제휴 표시가 붙어, 이동한 사이트에서 예약하면 티고다가 수수료를 받을 수 있어요. 이동한 뒤 그 사이트가 쓰는 쿠키는 그 사이트의 처리방침을 따라요.</p>
<h2>11. 개인정보 보호책임자</h2>
<p>티고다 운영자 · <a href="mailto:partner@teegoda.com">partner@teegoda.com</a></p>
<h2>12. 권익침해 구제 방법</h2>
<p>개인정보 침해에 대한 신고·상담은 아래 기관에 문의할 수 있어요. 개인정보분쟁조정위원회 1833-6972 (kopico.go.kr), 개인정보침해신고센터 118 (privacy.kisa.or.kr), 대검찰청 1301 (spo.go.kr), 경찰청 182 (ecrm.police.go.kr).</p>
<h2>13. 시행일</h2>
<p>이 처리방침은 ${EFFECTIVE}부터 적용돼요.</p>
<script>(function(){var b=document.getElementById('optbtn'),s=document.getElementById('optst');function d(){var o=window.tgTrack&&tgTrack.isOptedOut();b.textContent=o?'방문 분석 다시 허용하기':'방문 분석 거부하기';s.textContent=o?'이 브라우저는 방문 분석을 거부한 상태예요.':''}b.onclick=function(){if(!window.tgTrack)return;var o=tgTrack.isOptedOut();if(!o)tgTrack('analytics_opt_out',{});tgTrack.optOut(!o);d();if(o)location.reload()};d()})()</script>`;
}
