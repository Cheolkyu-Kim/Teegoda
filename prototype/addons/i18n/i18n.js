/* 티고다 언어 선택 (한국어 / 日本語 / 中文 / English)
 * - 화면 문구는 아래 사전으로 바꿉니다(기계 번역을 실시간으로 부르지 않음).
 * - 숫자는 #, 날짜(12월 4일(금))는 §D, 수집 시각(12. 3. 오전 7:32)은 §T 로 바꿔 사전을 찾고, 다시 채워 넣습니다.
 * - 통째로 맞는 문장이 없으면 " · ", " > " 로 나눠 조각마다 찾습니다. 못 찾은 조각(한국 골프장 이름 등)은 그대로 둡니다.
 * - 고른 언어는 브라우저에 저장하고, 처음 오면 브라우저 언어를 따릅니다.
 */
(function () {
  const LANGS = { ko: '한국어', ja: '日本語', zh: '中文', en: 'English' };
  const IDX = { ja: 0, zh: 1, en: 2 };
  let L = 'ko';
  try { L = localStorage.getItem('tg-lang') || ''; } catch (e) {}
  if (!LANGS[L]) { const n = (navigator.language || 'ko').toLowerCase(); L = n.startsWith('ko') ? 'ko' : n.startsWith('ja') ? 'ja' : n.startsWith('zh') ? 'zh' : 'en'; }

  // [한국어, 日本語, 中文, English]
  const D = [
    // 머리말·첫 화면
    ['티고다', 'ティゴダ', 'Teegoda', 'Teegoda'],
    ['당신이 찾는 골프장을', '探しているゴルフ場を、', '心仪的球场', 'The golf course you want,'],
    ['더 좋은 가격에', 'もっとお得に', '用更好的价格预订', 'for less'],
    ['당신이 찾는 골프장을 더 좋은 가격에', '探しているゴルフ場を、もっとお得に', '用更好的价格预订心仪球场', 'The golf course you want, for less'],
    ['여러 사이트의 모든 플랜을 한눈에 비교하세요.', '複数サイトのプランをひと目で比較。', '一眼比较多个网站的所有套餐。', 'Compare every plan across sites at a glance.'],
    ['국내', '韓国', '韩国', 'Korea'], ['한국', '韓国', '韩国', 'Korea'], ['대한민국', '韓国', '韩国', 'Korea'], ['일본', '日本', '日本', 'Japan'], ['태국', 'タイ', '泰国', 'Thailand'], ['베트남', 'ベトナム', '越南', 'Vietnam'],
    ['말레이시아', 'マレーシア', '马来西亚', 'Malaysia'], ['필리핀', 'フィリピン', '菲律宾', 'Philippines'], ['캄보디아', 'カンボジア', '柬埔寨', 'Cambodia'], ['인도네시아', 'インドネシア', '印度尼西亚', 'Indonesia'], ['라오스', 'ラオス', '老挝', 'Laos'], ['미얀마', 'ミャンマー', '缅甸', 'Myanmar'], ['중국', '中国', '中国', 'China'], ['싱가포르', 'シンガポール', '新加坡', 'Singapore'], ['골프세이버스', 'Golfsavers', 'Golfsavers', 'Golfsavers'], ['골프T', 'GolfT', 'GolfT', 'GolfT'], ['지역 단위 · 골프딕·바이골프·라쿠텐·골프T', 'エリア単位 · Golfdigg・BaiGolf・楽天・GolfT', '按地区 · Golfdigg・BaiGolf・乐天・GolfT', 'By area · Golfdigg, BaiGolf, Rakuten, GolfT'], ['지역 단위 · 골프세이버스', 'エリア単位 · Golfsavers', '按地区 · Golfsavers', 'By area · Golfsavers'], ['시엠립', 'シェムリアップ', '暹粒', 'Siem Reap'], ['프놈펜', 'プノンペン', '金边', 'Phnom Penh'], ['비엔티안', 'ビエンチャン', '万象', 'Vientiane'], ['양곤', 'ヤンゴン', '仰光', 'Yangon'], ['마닐라', 'マニラ', '马尼拉', 'Manila'], ['세부', 'セブ', '宿务', 'Cebu'], ['클락', 'クラーク', '克拉克', 'Clark'], ['쿠알라룸푸르', 'クアラルンプール', '吉隆坡', 'Kuala Lumpur'], ['코타키나발루', 'コタキナバル', '亚庇', 'Kota Kinabalu'], ['발리', 'バリ', '巴厘岛', 'Bali'], ['빈탄', 'ビンタン', '民丹岛', 'Bintan'], ['바탐', 'バタム', '巴淡岛', 'Batam'], ['하이난', '海南', '海南', 'Hainan'], ['광둥', '広東', '广东', 'Guangdong'],
    ['한국 #개 권역', '韓国 #エリア', '韩国 #个地区', 'Korea: # regions'], ['대한민국 #개 권역', '韓国 #エリア', '韩国 #个地区', 'Korea: # regions'], ['일본 #개 현', '日本 #都道府県', '日本 #个都道府县', 'Japan: # prefectures'], ['동남아 #개국', '東南アジア #か国', '东南亚 #个国家', 'Southeast Asia: # countries'],
    ['§D 예약 가능 골프장 #곳', '§D 予約可能なゴルフ場 #件', '§D 可预订球场 #家', '§D: # courses available'],
    ['국가', '国', '国家', 'Country'], ['나라', '国', '国家', 'Country'], ['지역', 'エリア', '地区', 'Area'], ['전체 지역', 'すべてのエリア', '全部地区', 'All areas'], ['라운드 날짜', 'プレー日', '打球日期', 'Play date'],
    ['티샷! 최저가 검색', 'ティーショット！最安値を検索', '开球！搜索最低价', 'Tee off! Find the lowest price'],
    ['곳 골프장', '件のゴルフ場', '家球场', 'courses'], ['개 티타임', '件のティータイム', '个开球时间', 'tee times'], ['개 플랜', '件のプラン', '个套餐', 'plans'], ['수집 시각', '取得時刻', '采集时间', 'Updated'],
    ['#인 총액으로 비교', '1人あたり総額で比較', '按每人总价比较', 'Compare by total per player'],
    ['캐디·카트·점심 포함 여부가 달라도 #인이 실제로 내는 금액으로 나란히 비교해요. 일본은 #인·#인 할증, 해외는 확인된 캐디·카트 요금까지 더해 보여드려요.', 'キャディ・カート・昼食の有無が違っても、1人が実際に払う金額で並べて比較します。日本は2人・3人の割増、海外は確認できたキャディ・カート料金も含めて表示します。', '无论是否包含球童、球车、午餐，都按每人实际支付的金额并排比较。日本计入2人、3人加价，海外计入已确认的球童和球车费用。', 'Caddie, cart and lunch differ by plan, so we compare what one player actually pays — including 2- and 3-player surcharges in Japan and confirmed caddie/cart fees abroad.'],
    ['골프장 현지 시간 기준', 'ゴルフ場の現地時間', '球场当地时间', 'Local course time'],
    ['티타임은 골프장 현지 시간이에요. 현지 통화 요금은 수집한 날 환율로 원화로 바꿔 보여드리고, 엔화·바트·동·위안 등 그 나라 통화로도 볼 수 있어요.', 'ティータイムはゴルフ場の現地時間です。料金は取得日の為替レートでウォンに換算し、円・バーツ・ドン・人民元など現地通貨でも表示できます。', '开球时间为球场当地时间。价格按采集当日汇率换算为韩元，也可以查看日元、泰铢、越南盾、人民币等当地货币。', 'Tee times are in the course’s local time. Prices are converted to won at the day’s exchange rate, and you can switch to the local currency (yen, baht, dong, yuan and more).'],
    ['예약처 실제 데이터', '予約サイトの実データ', '预订网站真实数据', 'Real booking-site data'],
    ['국내외 여러 예약처의 공개 화면과 공개 API(라쿠텐 GORA 등)에서 매일 모은 실제 가격만 보여드려요. 예약과 결제는 예약처 페이지에서 해요.', '国内外の複数の予約サイトの公開ページと公開API（楽天GORAなど）から毎日集めた実際の価格だけを表示します。予約と支払いは予約サイトで行います。', '只显示每天从国内外多家预订网站的公开页面和公开API（乐天GORA等）采集的真实价格。预订和付款在预订网站完成。', 'We only show real prices collected daily from many booking sites’ public pages and public APIs (such as Rakuten GORA). You book and pay on the booking site.'],
    ['지역별 바로 검색', 'エリアから探す', '按地区搜索', 'Search by area'], ['§D · 골프장 수는 실제 수집 기준', '§D・ゴルフ場数は実際の取得数', '§D・球场数量按实际采集', '§D · course counts from collected data'],
    ['권역 단위', '地域単位', '按区域', 'By region'], ['현 단위 (괄호는 대표 도시)', '都道府県単位（カッコ内は代表都市）', '按都道府县（括号内为主要城市）', 'By prefecture (main city in brackets)'], ['지역 단위 · 골프딕', 'エリア単位・Golfdigg', '按地区・Golfdigg', 'By area · Golfdigg'], ['지역 단위 · 골프딕·바이골프', 'エリア単位・Golfdigg・BaiGolf', '按地区・Golfdigg・百高', 'By area · Golfdigg · BaiGolf'], ['지역 단위 · 골프딕·바이골프·라쿠텐', 'エリア単位・Golfdigg・BaiGolf・楽天', '按地区・Golfdigg・百高・乐天', 'By area · Golfdigg · BaiGolf · Rakuten'],
    // 왼쪽 필터
    ['골프장 이름', 'ゴルフ場名', '球场名称', 'Course name'], ['골프장 이름 검색 (예: 비에이비스타)', 'ゴルフ場名で検索', '按球场名称搜索', 'Search course name'], ['골프장 이름 검색', 'ゴルフ場名で検索', '按球场名称搜索', 'Search course name'],
    ['도시 이름 (예: 도쿄, 오사카)', '都市名（例：東京、大阪）', '城市名（例：东京、大阪）', 'City (e.g. Tokyo, Osaka)'], ['예: 도쿄, 오사카', '例：東京、大阪', '例：东京、大阪', 'e.g. Tokyo, Osaka'], ['도시 이름 (예: 상하이, 하이난)', '都市名（例：上海、海南）', '城市名（例：上海、海南）', 'City (e.g. Shanghai, Hainan)'], ['예: 상하이, 하이난', '例：上海、海南', '例：上海、海南', 'e.g. Shanghai, Hainan'], ['도시 이름 (예: 호치민, 다낭)', '都市名（例：ホーチミン、ダナン）', '城市名（例：胡志明市、岘港）', 'City (e.g. Ho Chi Minh, Da Nang)'], ['예: 호치민, 다낭', '例：ホーチミン、ダナン', '例：胡志明市、岘港', 'e.g. Ho Chi Minh, Da Nang'],
    ['도시 이름 (예: 쿠알라룸푸르, 조호르)', '都市名（例：クアラルンプール、ジョホール）', '城市名（例：吉隆坡、柔佛）', 'City (e.g. Kuala Lumpur, Johor)'], ['예: 쿠알라룸푸르, 조호르', '例：クアラルンプール、ジョホール', '例：吉隆坡、柔佛', 'e.g. Kuala Lumpur, Johor'], ['도시 이름 (예: 발리, 자카르타)', '都市名（例：バリ、ジャカルタ）', '城市名（例：巴厘岛、雅加达）', 'City (e.g. Bali, Jakarta)'], ['예: 발리, 자카르타', '例：バリ、ジャカルタ', '例：巴厘岛、雅加达', 'e.g. Bali, Jakarta'],
    ['도시 이름 (예: 시드니, 멜버른)', '都市名（例：シドニー、メルボルン）', '城市名（例：悉尼、墨尔本）', 'City (e.g. Sydney, Melbourne)'], ['예: 시드니, 멜버른', '例：シドニー、メルボルン', '例：悉尼、墨尔本', 'e.g. Sydney, Melbourne'], ['도시 이름 (예: 오클랜드, 로토루아)', '都市名（例：オークランド、ロトルア）', '城市名（例：奥克兰、罗托鲁瓦）', 'City (e.g. Auckland, Rotorua)'], ['예: 오클랜드, 로토루아', '例：オークランド、ロトルア', '例：奥克兰、罗托鲁瓦', 'e.g. Auckland, Rotorua'],
    ['도시 이름 (예: 비엔티안, 루앙프라방)', '都市名（例：ビエンチャン、ルアンパバーン）', '城市名（例：万象、琅勃拉邦）', 'City (e.g. Vientiane, Luang Prabang)'], ['예: 비엔티안, 루앙프라방', '例：ビエンチャン、ルアンパバーン', '例：万象、琅勃拉邦', 'e.g. Vientiane, Luang Prabang'], ['도시 이름 (예: 프놈펜, 시엠립)', '都市名（例：プノンペン、シェムリアップ）', '城市名（例：金边、暹粒）', 'City (e.g. Phnom Penh, Siem Reap)'], ['예: 프놈펜, 시엠립', '例：プノンペン、シェムリアップ', '例：金边、暹粒', 'e.g. Phnom Penh, Siem Reap'],
    ['도시 이름 (예: 마닐라, 세부)', '都市名（例：マニラ、セブ）', '城市名（例：马尼拉、宿务）', 'City (e.g. Manila, Cebu)'], ['예: 마닐라, 세부', '例：マニラ、セブ', '例：马尼拉、宿务', 'e.g. Manila, Cebu'], ['도시 이름', '都市名', '城市名', 'City'], ['도시 이름 (예: 방콕, 파타야)', '都市名（例：バンコク、パタヤ）', '城市名（例：曼谷、芭提雅）', 'City (e.g. Bangkok, Pattaya)'], ['예: 방콕, 파타야', '例：バンコク、パタヤ', '例：曼谷、芭提雅', 'e.g. Bangkok, Pattaya'], ['도시 이름 (예: 다낭, 하노이)', '都市名（例：ダナン、ハノイ）', '城市名（例：岘港、河内）', 'City (e.g. Da Nang, Hanoi)'], ['예: 다낭, 하노이', '例：ダナン、ハノイ', '例：岘港、河内', 'e.g. Da Nang, Hanoi'],
    ['대상 한정 플랜 함께 보기', '対象限定プランも表示', '同时显示限定对象套餐', 'Also show restricted plans'],
    ['나이·학생 조건이 붙은 플랜은 기본으로 숨겨요. 해당하는 대상을 고르면 일반 플랜과 함께 보여드려요.', '年齢・学生条件付きのプランは初期設定で非表示です。該当する対象を選ぶと通常プランと一緒に表示します。', '默认隐藏有年龄或学生条件的套餐。选择对应对象后会与普通套餐一起显示。', 'Plans with age or student conditions are hidden by default. Pick one to show them too.'],
    ['나이 상한 (#세 이하 등)', '年齢上限（#歳以下など）', '年龄上限（#岁以下等）', 'Age limit (# and under, etc.)'], ['시니어 (#세 이상 등)', 'シニア（#歳以上など）', '长者（#岁以上等）', 'Seniors (# and over, etc.)'], ['학생·주니어', '学生・ジュニア', '学生・青少年', 'Students · juniors'], ['여성 가능 (나이 무관)', '女性可（年齢不問）', '女性可（不限年龄）', 'Women (any age)'], ['기타 연령 조건', 'その他の年齢条件', '其他年龄条件', 'Other age conditions'],
    ['티오프 시간', 'ティーオフ時間', '开球时间', 'Tee-off time'], ['(현지)', '（現地）', '（当地）', '(local)'], ['새벽', '早朝', '清晨', 'Dawn'], ['오전', '午前', '上午', 'Morning'], ['오후', '午後', '下午', 'Afternoon'], ['트와일라잇·야간', 'トワイライト・ナイター', '黄昏・夜场', 'Twilight · night'], ['시간 자유', '時間自由', '时间自由', 'Any time'], ['종일 · #', '終日・#', '全天・#', 'All day · #'],
    ['#인 총액 상한', '1人総額の上限', '每人总价上限', 'Max total per player'], ['제한 없음', '上限なし', '不限', 'No limit'],
    ['예약처', '予約サイト', '预订网站', 'Booking sites'], ['조건', '条件', '条件', 'Options'], ['즉시 확정만', '即時確定のみ', '仅限即时确认', 'Instant confirmation only'], ['노캐디·셀프 가능', 'セルフプレー可', '可无球童自助', 'No caddie / self play'], ['평소보다 싼 티타임만', 'いつもより安いティータイムのみ', '仅限比平时便宜的开球时间', 'Cheaper than usual only'], ['필터 초기화', 'フィルターをリセット', '重置筛选', 'Reset filters'],
    ['아코디아 골프', 'アコーディア・ゴルフ', 'Accordia Golf', 'Accordia Golf'], ['취소 규정은 예약 페이지에서 확인', 'キャンセル規定は予約ページでご確認ください', '取消规定请在预订页面确认', 'Check the cancellation policy on the booking page'],
    ['비슷한 이름', '似た名前', '相似名称', 'Similar name'], ['다른 지역', '別の地域', '其他地区', 'Other area'], ['비슷한 이름의 골프장이 이 날짜에 없어요', 'この日に似た名前のゴルフ場はありません', '这一天没有名称相似的球场', 'No similarly named course on this date'],
    ['정렬', '並べ替え', '排序', 'Sort'], ['옵션', 'オプション', '筛选', 'Filters'], ['정렬 기준', '並べ替え', '排序方式', 'Sort by'], ['적용하기', '適用', '应用', 'Apply'], ['옵션 모두 해제', 'すべて解除', '全部清除', 'Clear all'],
    ['라쿠텐 GORA', '楽天GORA', '乐天GORA', 'Rakuten GORA'], ['골프딕', 'Golfdigg', 'Golfdigg', 'Golfdigg'], ['바이골프', 'BaiGolf', '百高', 'BaiGolf'], ['라쿠텐 GORA 해외', '楽天GORA 海外', '乐天GORA 海外', 'Rakuten GORA Overseas'], ['공식 홈페이지', '公式サイト', '官方网站', 'Official site'],
    ['예약은 각 예약처 화면으로 이동해서 진행합니다.', '予約は各予約サイトに移動して行います。', '预订将跳转到各预订网站进行。', 'Booking continues on each booking site.'],
    // 결과 머리
    ['국내 전체', '韓国すべて', '韩国全部', 'All of Korea'], ['대한민국 전체', '韓国すべて', '韩国全部', 'All of Korea'], ['일본 전체', '日本すべて', '日本全部', 'All of Japan'], ['태국 전체', 'タイすべて', '泰国全部', 'All of Thailand'], ['베트남 전체', 'ベトナムすべて', '越南全部', 'All of Vietnam'],
    ['골프장 #곳', 'ゴルフ場 #件', '球场 #家', '# courses'], ['티타임 #개', 'ティータイム #件', '开球时间 #个', '# tee times'], ['플랜 #개', 'プラン #件', '套餐 #个', '# plans'], ['예약처 #곳 비교', '予約サイト #件を比較', '比较 #个预订网站', '# sites compared'],
    ['원화', '韓国ウォン', '韩元', 'KRW'], ['현지 통화', '現地通貨', '当地货币', 'Local currency'], ['엔화', '日本円', '日元', 'JPY'], ['바트', 'タイバーツ', '泰铢', 'THB'], ['동', 'ドン', '越南盾', 'VND'], ['달러', '米ドル', '美元', 'USD'], ['표시 통화', '表示通貨', '显示货币', 'Currency'],
    ['실제 데이터', '実データ', '真实数据', 'Real data'], ['수집 §T 기준', '§T 時点', '§T 采集', 'as of §T'], ['#엔=#원', '#円=#ウォン', '#日元=#韩元', '¥#=₩#'],
    ['예약 조건', '予約条件', '预订条件', 'Booking type'], ['전체', 'すべて', '全部', 'All'], ['#인', '#名', '#人', '#'], ['단체', '団体', '团体', 'Group'], ['all인 조인', 'ジョイン', '拼组', 'Join'], ['#인 예약', '#名で予約', '#人预订', 'Booking for #'],
    ['#·#인은 그 인원으로 예약을 받는 티타임(티스캐너)과 조인을, #인은 조인을 보여드려요', '#・#名はその人数で予約できる枠とジョインを、#名はジョインを表示します', '#・#人显示可按该人数预订的时段和拼组，#人显示拼组', 'For #–#, we show tee times bookable for that group size and joins; for #, joins'],
    ['인원을 고르면 그 인원으로 예약 가능한 골프장 수와 #인 총액이 바뀌어요', '人数を選ぶと、その人数で予約できるゴルフ場数と1人総額が変わります', '选择人数后，可预订球场数和每人总价会随之变化', 'Pick a group size to see bookable courses and the total per player'],
    ['예약·양도·조인 · #곳', '予約・譲渡・ジョイン・#件', '预订・转让・拼组・#家', 'Booking · transfer · join · #'], ['조인 · #곳', 'ジョイン・#件', '拼组・#家', 'Join · #'], ['예약·조인 · #곳', '予約・ジョイン・#件', '预订・拼组・#家', 'Booking · join · #'], ['#팀 예약·양도 · #곳', '#組 予約・譲渡・#件', '#组 预订・转让・#家', '# group booking · transfer · #'],
    ['추천순', 'おすすめ順', '推荐排序', 'Recommended'], ['최저가순', '最安値順', '最低价', 'Lowest price'], ['평점순', '評価順', '评分', 'Rating'], ['이른 티타임순', '早いティータイム順', '最早开球', 'Earliest'],
    ['추천순 #곳 조회 / 예약 가능 #곳', 'おすすめ順 #件表示 / 予約可能 #件', '推荐排序 显示#家 / 可预订#家', 'Recommended: # shown / # available'], ['최저가순 #곳 조회 / 예약 가능 #곳', '最安値順 #件表示 / 予約可能 #件', '最低价 显示#家 / 可预订#家', 'Lowest price: # shown / # available'], ['평점순 #곳 조회 / 예약 가능 #곳', '評価順 #件表示 / 予約可能 #件', '评分 显示#家 / 可预订#家', 'Rating: # shown / # available'], ['이른 티타임순 #곳 조회 / 예약 가능 #곳', '早い順 #件表示 / 予約可能 #件', '最早开球 显示#家 / 可预订#家', 'Earliest: # shown / # available'],
    ['노캐디·셀프', 'セルフ', '自助', 'Self play'], ['평소보다 쌈', 'いつもより安い', '比平时便宜', 'Below usual'], ['더 보기', 'もっと見る', '查看更多', 'Show more'], ['변경', '変更', '更改', 'Edit'], ['전체 보기 (+#)', 'すべて表示（+#）', '查看全部（+#）', 'Show all (+#)'], ['지역 단위', 'エリア単位', '按地区', 'By area'], ['§D 티타임 비교 중', '§D のティータイムを比較中', '正在比较 §D 的开球时间', 'Comparing tee times for §D'],
    // 카드
    ['#인 총액 최저 · #곳 비교', '1人総額の最安・#件比較', '每人总价最低・比较#家', 'Lowest total per player · # sites'], ['#인 총액 최저', '1人総額の最安', '每人总价最低', 'Lowest total per player'],
    ['#인 예약 · #인 총액 최저 · #곳 비교', '#名予約・1人総額の最安・#件比較', '#人预订・每人总价最低・比较#家', 'Booking for # · lowest total per player · # sites'],
    ['#인 그린피 최저 · 캐디·카트는 예약처에서 확인', '1人グリーンフィー最安・キャディ・カートは予約先で確認', '每人果岭费最低・球童球车请在预订方确认', 'Lowest green fee per player · check caddie & cart with the seller'], ['#인 그린피 최저', '1人グリーンフィー最安', '每人果岭费最低', 'Lowest green fee per player'],
    ['#인 총액 기준', '1人総額', '每人总价', 'Total per player'], ['#인 그린피 기준', '1人グリーンフィー', '每人果岭费', 'Green fee per player'], ['#곳 비교', '#件比較', '比较#家', '# sites compared'],
    ['캐디·카트는 예약처에서 확인', 'キャディ・カートは予約先で確認', '球童球车请在预订方确认', 'check caddie & cart with the seller'],
    ['파3 골프장', 'パー3ゴルフ場', '三杆洞球场', 'Par-3 courses'], ['파# 코스', 'パー#コース', '#杆洞', 'Par-#'], ['#홀 하프', 'ハーフ(#ホール)', '半场(#洞)', 'Half (# holes)'], ['#홀 하프만', 'ハーフ(#ホール)のみ', '仅半场(#洞)', 'Half (# holes) only'], ['#홀 하프 · 최저가 제외', 'ハーフ(#ホール)・最安から除外', '半场(#洞)・不计最低价', 'Half (# holes) · not in lowest price'], ['#홀 하프 · 최저가 비교 제외', 'ハーフ(#ホール)・最安比較から除外', '半场(#洞)・不参与最低价比较', 'Half (# holes) · not in lowest-price compare'], ['파# 골프장', 'パー#ゴルフ場', '#杆洞球场', 'Par-# courses'], ['파# 골프장만 보기', 'パー#ゴルフ場のみ表示', '只看#杆洞球场', 'Show par-# courses only'], ['파#·쇼트 코스만 있는 골프장은 기본 목록에서 빼 두었어요.', 'パー#・ショートコースのみのゴルフ場は通常の一覧から外しています。', '只有#杆洞/短场的球场默认不显示。', 'Par-# / short-course-only venues are left out of the default list.'], ['파3·쇼트 코스만 있는 골프장', 'パー3・ショートコースのみのゴルフ場', '只有三杆洞/短场的球场', 'Par-3 / short course only'], ['파3 골프장만 보기', 'パー3ゴルフ場のみ表示', '只看三杆洞球场', 'Show par-3 courses only'], ['골프장 종류', 'ゴルフ場の種類', '球场类型', 'Course type'],
    ['파3·쇼트 코스만 있는 골프장은 기본 목록에서 빼 두었어요.', 'パー3・ショートコースのみのゴルフ場は通常の一覧から外しています。', '只有三杆洞・短场的球场默认不在列表中。', 'Par-3 / short-course-only venues are hidden from the default list.'],
    ['해외 #개국', '海外#か国', '海外#个国家', '# overseas countries'],
    ['대만', '台湾', '台湾', 'Taiwan'], ['홍콩', '香港', '香港', 'Hong Kong'], ['마카오', 'マカオ', '澳门', 'Macau'], ['괌', 'グアム', '关岛', 'Guam'], ['사이판', 'サイパン', '塞班', 'Saipan'], ['미국', 'アメリカ', '美国', 'United States'],
    ['호주', 'オーストラリア', '澳大利亚', 'Australia'], ['뉴질랜드', 'ニュージーランド', '新西兰', 'New Zealand'], ['영국', 'イギリス', '英国', 'United Kingdom'], ['프랑스', 'フランス', '法国', 'France'], ['스페인', 'スペイン', '西班牙', 'Spain'],
    ['포르투갈', 'ポルトガル', '葡萄牙', 'Portugal'], ['이탈리아', 'イタリア', '意大利', 'Italy'], ['독일', 'ドイツ', '德国', 'Germany'], ['오스트리아', 'オーストリア', '奥地利', 'Austria'], ['체코', 'チェコ', '捷克', 'Czechia'],
    ['헝가리', 'ハンガリー', '匈牙利', 'Hungary'], ['슬로바키아', 'スロバキア', '斯洛伐克', 'Slovakia'], ['아일랜드', 'アイルランド', '爱尔兰', 'Ireland'], ['튀르키예', 'トルコ', '土耳其', 'Türkiye'], ['몽골', 'モンゴル', '蒙古', 'Mongolia'],
    ['위안', '人民元', '人民币', 'Yuan'], ['대만 달러', '台湾ドル', '新台币', 'TWD'], ['홍콩 달러', '香港ドル', '港币', 'HKD'], ['파타카', 'パタカ', '澳门元', 'MOP'], ['싱가포르 달러', 'シンガポールドル', '新加坡元', 'SGD'], ['링깃', 'リンギット', '林吉特', 'Ringgit'],
    ['페소', 'ペソ', '比索', 'Peso'], ['루피아', 'ルピア', '印尼盾', 'Rupiah'], ['호주 달러', '豪ドル', '澳元', 'AUD'], ['뉴질랜드 달러', 'NZドル', '纽元', 'NZD'], ['파운드', 'ポンド', '英镑', 'Pound'], ['유로', 'ユーロ', '欧元', 'Euro'], ['코루나', 'コルナ', '克朗', 'Koruna'], ['포린트', 'フォリント', '福林', 'Forint'],
    ['캐디·카트 포함 #인', 'キャディ・カート込み 1人', '含球童・球车 每人', 'With caddie & cart, per player'], ['캐디 포함 #인', 'キャディ込み 1人', '含球童 每人', 'With caddie, per player'], ['카트 포함 #인', 'カート込み 1人', '含球车 每人', 'With cart, per player'], ['카트·캐디 포함 #인', 'カート・キャディ込み 1人', '含球车・球童 每人', 'With cart & caddie, per player'],
    ['카트 #인 #대 기준', 'カートは2人1台', '球车按2人1辆', 'cart shared by 2'], ['캐디 팁 별도', 'キャディチップ別', '球童小费另计', 'caddie tip extra'],
    ['클룩에서 이 골프장 상품 찾기', 'Klookでこのゴルフ場を探す', '在Klook查找该球场', 'Find this course on Klook'], ['보기 ↗', '見る ↗', '查看 ↗', 'View ↗'],
    ['부킹', '予約', '预订', 'Booking'], ['양도', '譲渡', '转让', 'Transfer'], ['조인', 'ジョイン', '拼组', 'Join'], ['👥 조인', '👥 ジョイン', '👥 拼组', '👥 Join'], ['⛳ 부킹·양도', '⛳ 予約・譲渡', '⛳ 预订・转让', '⛳ Booking · transfer'],
    ['다른 팀과 함께', '他の組と一緒に', '与其他组同场', 'With another group'], ['우리 팀만', '自分の組だけ', '仅本组', 'Your group only'], ['부킹·양도', '予約・譲渡', '预订・转让', 'Booking · transfer'],
    ['외 #곳', 'ほか#件', '另有#家', '+# more'], ['외 #개', 'ほか#件', '另有#个', '+# more'], ['평소보다 싼 티타임 있음', 'いつもより安い枠あり', '有比平时便宜的开球时间', 'Below-usual tee times'], ['2주 평균보다 최대 #% 저렴', '2週間平均より最大#%安い', '比近两周均价最多便宜#%', 'Up to #% below 2-week average'], ['#일 평균보다 최대 #% 저렴', '#日間平均より最大#%安い', '比近#天均价最多便宜#%', '#-day average: up to #% lower'], ['#일 평균 ₩#', '#日間平均 ₩#', '近#天均价 ₩#', '#-day avg ₩#'], ['2주 평균 ₩#', '2週間平均 ₩#', '近两周均价 ₩#', '2-week avg ₩#'], ['최근 평균보다 싸게 나온 티타임', '最近の平均より安いティータイム', '比近期均价便宜的开球时间', 'Tee times below recent average'], ['평소보다 싸게 나온 티타임', 'いつもより安いティータイム', '比平时便宜的开球时间', 'Tee times cheaper than usual'],
    ['티타임 #개', 'ティータイム #件', '开球时间 #个', '# tee times'], ['플랜 #개', 'プラン #件', '套餐 #个', '# plans'], ['접기', '閉じる', '收起', 'Close'], ['실시간', 'リアルタイム', '实时', 'Live'], ['셀프 플레이 (노캐디)', 'セルフプレー（キャディなし）', '自助打球（无球童）', 'Self play (no caddie)'], ['#인 단독', '#名・単独プレー', '#人・单独成组', '# players · private group'], ['#인 조인', '#名・組み合わせ', '#人・拼组', '# players · joined with others'], ['단독', '単独', '单独', 'Private'], ['조인', '組み合わせ', '拼组', 'Joined'],
    ['리뷰 #', 'レビュー #', '评价 #', '# reviews'], ['티고다 평점', 'ティーゴダ評価', 'Teegoda 评分', 'Teegoda score'], ['티고다 평점 #', 'ティーゴダ評価 #', 'Teegoda 评分 #', 'Teegoda score #'], ['#곳 종합', '#サイト総合', '综合#家', '# sites combined'], ['평점 출처', '評価の出典', '评分来源', 'Rating sources'], ['평점 #', '評価 #', '评分 #', 'Rating #'], ['없음', 'なし', '无', 'None'], ['대중제', 'パブリック', '公众球场', 'Public'],
    ['약 ₩#', '約₩#', '约₩#', '≈₩#'], ['골프장 왕복 차량', 'ゴルフ場送迎', '球场往返接送', 'Course transfer'], ['상품 #개', '#商品', '#个产品', '# options'], ['#엔부터', '#円から', '#日元起', 'from ¥#'],
    // 펼친 카드·상세
    ['#~# · 현지 시간', '#〜# ・現地時間', '#~# ・当地时间', '#–# · local time'], ['~# · 현지 시간', '〜# ・現地時間', '~# ・当地时间', 'until # · local time'], ['현지 시간', '現地時間', '当地时间', 'local time'],
    ['이글', 'イーグル', '老鹰', 'Eagle'], ['버디', 'バーディー', '小鸟', 'Birdie'], ['보기', 'ボギー', '柏忌', 'Bogey'], ['홀컵', 'カップ', '球洞', 'Cup'],
    ['이글 표시는 같은 날 이 골프장 중간 가격보다 #% 싼 티타임이에요.', 'イーグルは同日のこのゴルフ場の中央値より#%安いティータイムです。', '老鹰标记表示比该球场当天中位价便宜#%的开球时间。', 'Eagle marks a tee time #% below this course’s median price that day.'],
    ['버디 표시는 같은 날 이 골프장 중간 가격보다 #% 싼 티타임이에요.', 'バーディーは同日のこのゴルフ場の中央値より#%安いティータイムです。', '小鸟标记表示比该球场当天中位价便宜#%的开球时间。', 'Birdie marks a tee time #% below this course’s median price that day.'],
    ['티고다는 같은 날 이 골프장 가격의 중간값보다 #% 이상 싸면 이글, #% 이상 싸면 버디로 표시해요.', '同日の中央値より#%以上安ければイーグル、#%以上安ければバーディーと表示します。', '比当天中位价便宜#%以上标记为老鹰，便宜#%以上标记为小鸟。', 'Teegoda marks #%+ below the day’s median as Eagle and #%+ as Birdie.'],
    ['티고다는 같은 날 이 골프장 가격의 중간값보다 최저가가 #% 이상 싸면 이글, #% 이상 싸면 버디로 표시해요. 아래에서 같은 배지가 붙은 가격이 그 티타임이에요.', '最安値が同日の中央値より#%以上安ければイーグル、#%以上安ければバーディーと表示します。下の同じバッジの価格がそのティータイムです。', '最低价比当天中位价便宜#%以上标记为老鹰，便宜#%以上标记为小鸟。下方带相同标记的价格就是该时段。', 'Teegoda marks a lowest price #%+ below the day’s median as Eagle and #%+ as Birdie. Prices below with the same badge are those tee times.'],
    ['같은 날 이 골프장 중간 가격보다 #% 싼 티타임이에요.', '同日のこのゴルフ場の中央値より#%安いティータイムです。', '比该球场当天中位价便宜#%。', '#% below this course’s median price that day.'],
    ['이글 티타임이 있어요.', 'イーグルのティータイムがあります。', '有老鹰开球时间。', 'There is an Eagle tee time.'], ['버디 티타임이 있어요.', 'バーディーのティータイムがあります。', '有小鸟开球时间。', 'There is a Birdie tee time.'],
    ['시간을 누르면 예약처별 가격을 모두 비교할 수 있어요.', '時間を押すと予約サイト別の価格を比較できます。', '点击时间可比较各预订网站的价格。', 'Tap a time to compare prices across booking sites.'],
    ['#인 #명 기준 #인 총액(할증·세금 포함)이에요. 시간을 누르면 예약처별 가격을 모두 비교할 수 있어요.', '#組#名基準の1人総額（割増・税込み）です。時間を押すと予約サイト別の価格を比較できます。', '按#组#人计算的每人总价（含加价和税费）。点击时间可比较各预订网站的价格。', 'Total per player for # group of # (surcharges included). Tap a time to compare sites.'],
    ['최저가 라인은', '最安ラインは', '最低价路线是', 'The lowest-price line is'], ['이 코스는', 'このコースは', '这个球场在', 'For this course, we read'],
    ['# 티타임 ₩# 예약처 #곳 중 가장 싸고, 가장 비싼 곳보다 ₩# 아껴요.', '#のティータイム ₩#。#サイト中で最安、最高値より₩#お得です。', '#开球 ₩#，是#个网站中最便宜的，比最贵的省₩#。', '# tee time at ₩#: cheapest of # sites, ₩# less than the priciest.'],
    ['에서 플랜 #개를 읽었어요. 최저가는 ¥#', 'でプラン#件を取得しました。最安値は¥#', '读取了#个套餐。最低价¥#', ': # plans read. Lowest ¥#'], ['에서 티타임 #개를 읽었어요. 최저가는 # 티타임 ฿#', 'でティータイム#件を取得しました。最安値は#の฿#', '读取了#个开球时间。最低价为#的฿#', ': # tee times read. Lowest: # at ฿#'],
    ['티고다 크루의 그린 읽기 · 공이 홀컵에서 멀수록 비싼 예약처예요', 'ティーゴダクルーのグリーンリーディング・ボールがカップから遠いほど高い予約サイトです', 'Teegoda小队读果岭・球离洞越远，网站越贵', 'Teegoda crew’s green read: the farther from the cup, the pricier the site'],
    ['동반자 범이의 그린 읽기 · 공이 홀컵에서 멀수록 비싼 예약처예요', 'ボミのグリーンリーディング・ボールがカップから遠いほど高い予約サイトです', '球友虎虎读果岭・球离洞越远，网站越贵', 'Caddie Beomi’s green read: the farther from the cup, the pricier the site'],
    ['동반자 마루의 그린 읽기 · 공이 홀컵에서 멀수록 비싼 예약처예요', 'マルのグリーンリーディング・ボールがカップから遠いほど高い予約サイトです', '球友丸丸读果岭・球离洞越远，网站越贵', 'Caddie Maru’s green read: the farther from the cup, the pricier the site'],
    ['동반자 창창의 그린 읽기 · 공이 홀컵에서 멀수록 비싼 예약처예요', 'チャンチャンのグリーンリーディング・ボールがカップから遠いほど高い予約サイトです', '球友象象读果岭・球离洞越远，网站越贵', 'Caddie Changchang’s green read: the farther from the cup, the pricier the site'],
    ['티타임 시간순', '時間順', '按时间', 'By time'], ['가격 낮은 순', '価格の安い順', '价格从低到高', 'By price'], ['시간대순', '時間帯順', '按时段', 'By time slot'], ['티타임', 'ティータイム', '开球时间', 'Tee time'],
    ['예약처 중간 가격보다 #% 이상 비싸요', '予約サイトの中央値より#%以上高いです', '比各网站中位价贵#%以上', '#%+ above the sites’ median'],
    ['노란 칸이 이 골프장의 최저가(홀컵)입니다. 가격을 누르면 해당 예약처 화면으로 이동합니다. 가격은 §T 기준으로 각 예약처 공개 화면에서 모은 값이라 실제와 다를 수 있습니다.', '黄色のマスがこのゴルフ場の最安値（カップ）です。価格を押すと予約サイトに移動します。価格は§T時点で各予約サイトの公開ページから集めた値のため、実際と異なる場合があります。', '黄色格是该球场的最低价（球洞）。点击价格将跳转到对应预订网站。价格为§T从各网站公开页面采集，可能与实际不同。', 'The yellow cell is this course’s lowest price (the cup). Tap a price to open that booking site. Prices were collected from public pages as of §T and may differ.'],
    ['§D · 현지 시간 · #인 예약', '§D・現地時間・#名予約', '§D・当地时间・#人预订', '§D · local time · booking for #'], ['정확한 티오프 시각은 예약 페이지에서 선택', '正確なティーオフ時刻は予約ページで選択', '准确开球时间在预订页面选择', 'Pick the exact tee-off time on the booking page'],
    ['총액 최저가', '総額最安', '总价最低', 'Lowest total'], ['GORA 한정가', 'GORA限定価格', 'GORA限定价', 'GORA exclusive'], ['통상 요금', '通常料金', '常规价格', 'Regular rate'], ['#인 플레이 보장', '#名プレー保証', '保证#人打球', '# players guaranteed'],
    ['#라운드', '#ラウンド', '#轮', '# round'], ['#시대', '#時台', '#点档', '#:00s'], ['#시대 ~ #시대', '#時台〜#時台', '#点档～#点档', '#:00s–#:00s'], ['점심 포함', '昼食付き', '含午餐', 'Lunch included'], ['점심 별도', '昼食別', '午餐另计', 'Lunch extra'],
    ['🍱 점심', '🍱 昼食付', '🍱 含午餐', '🍱 Lunch'], ['예약 페이지에서 시각 선택', '予約ページで時間を選択', '在预订页面选择时间', 'Pick a time when booking'],
    ['✓ 수동 카트', '✓ 手引きカート', '✓ 手推车', '✓ Push cart'], ['✓ 카트', '✓ カート', '✓ 球车', '✓ Cart'], ['#~#명 예약', '#〜#名で予約', '#~#人预订', 'Book for #–#'],
    ['⚡ 즉시 확정 · 취소료 없음', '⚡ 即時確定・キャンセル料なし', '⚡ 即时确认・无取消费', '⚡ Instant confirmation · free cancellation'], ['즉시 확정', '即時確定', '即时确认', 'Instant confirmation'], ['취소료 없음', 'キャンセル料なし', '无取消费', 'Free cancellation'],
    ['요금 구성 보기', '料金内訳を見る', '查看价格构成', 'Price breakdown'], ['플랜 기본 요금 (#인)', 'プラン基本料金（1名）', '套餐基本价（每人）', 'Base plan rate (per player)'], ['#인 총액', '1人総額', '每人总价', 'Total per player'], ['#인 합계', '#名合計', '#人合计', 'Total for #'],
    ['#인 총액에 소비세·골프장 이용세가 들어 있어요. 점심·음료 등 현장에서 고른 것만 따로 내요.', '1人総額に消費税・ゴルフ場利用税が含まれています。昼食・飲み物など現地で選んだものだけ別途お支払いください。', '每人总价已含消费税和球场使用税。仅午餐、饮料等现场自选项目另付。', 'The per-player total includes consumption tax and golf course usage tax. Only lunch, drinks and other things you choose on site are extra.'],
    ['일본 가격에는 소비세·골프장 이용세가 들어 있어요. 점심·음료 등 현장에서 고른 것만 따로 내요.', '日本の価格には消費税・ゴルフ場利用税が含まれています。昼食・飲み物など現地で選んだものだけ別途お支払いください。', '日本价格已含消费税和球场使用税。仅午餐、饮料等现场自选项目另付。', 'Japan prices include consumption tax and golf course usage tax. Only lunch, drinks and other things you choose on site are extra.'],
    ['국내 가격은 #인 그린피예요. 캐디피·카트비는 보통 현장에서 팀 단위로 따로 내요(노캐디 골프장 제외).', '韓国の価格は1人あたりのグリーンフィーです。キャディ料・カート料は通常、現地で組単位で別途支払います（ノーキャディのゴルフ場を除く）。', '韩国价格为每人果岭费。球童费和球车费通常按组在现场另付（无球童球场除外）。', 'Korea prices are green fee per player. Caddie and cart fees are usually paid on site per group (except no-caddie courses).'],
    ['#인 총액 · ¥#', '1人総額・¥#', '每人总价・¥#', 'Total per player · ¥#'], ['#인 합계 ₩#', '#名合計 ₩#', '#人合计 ₩#', 'Total for # ₩#'], ['예약 페이지로 ↗', '予約ページへ ↗', '前往预订页面 ↗', 'Go to booking ↗'],
    ['표시 금액은 환율 #엔=#원(참고 환율) 기준으로 환산한 금액이며 실제 결제는 엔화로 진행됩니다. 플랜명·취소 규정 번역은 골프 용어 사전으로 옮긴 참고용이니, 정확한 내용은 원문과 예약 페이지에서 확인해 주세요.', '表示金額は参考レート#円=#ウォンで換算した金額で、実際の支払いは円で行われます。正確な内容は予約ページでご確認ください。', '显示金额按参考汇率#日元=#韩元换算，实际以日元支付。准确内容请在预订页面确认。', 'Amounts are converted at a reference rate of ¥#=₩#; you pay in yen. Check the booking page for exact details.'],
    // 달력·기타
    ['날짜 선택', '日付を選択', '选择日期', 'Choose date'], ['이전 달', '前の月', '上个月', 'Previous month'], ['다음 달', '次の月', '下个月', 'Next month'], ['닫기', '閉じる', '关闭', 'Close'],
    ['초록 점이 있는 날짜에 수집된 가격이 있어요 (#일).', '緑の点がある日付に価格データがあります（#日分）。', '带绿点的日期有价格数据（共#天）。', 'Dates with a green dot have prices (# days).'],
    ['한 달 넘게 남은 날짜는 일주일에 한 번 새로 받아요', '1か月以上先の日付は週に1回更新します', '一个月以后的日期每周更新一次', 'Dates more than a month away are updated once a week'],
    ['초록 점이 있는 날짜에 수집된 가격이 있어요', '緑の点がある日付に価格データがあります', '带绿点的日期有价格数据', 'Dates with a green dot have prices'],
    ['일', '日', '日', 'Sun'], ['월', '月', '一', 'Mon'], ['화', '火', '二', 'Tue'], ['수', '水', '三', 'Wed'], ['목', '木', '四', 'Thu'], ['금', '金', '五', 'Fri'], ['토', '土', '六', 'Sat'],
    ['부킹 업체별 티타임 모으는 중', '予約サイトのティータイムを集めています', '正在汇总各预订网站的开球时间', 'Gathering tee times from booking sites'],
    ['이 날짜에 맞는 지역이 없어요. 다른 도시 이름으로 찾아보세요', 'この日に該当するエリアがありません。別の都市名で探してください', '该日期没有匹配的地区，请换个城市名称', 'No matching area on this date. Try another city'], ['모든 지역', 'すべてのエリア', '全部地区', 'All areas'],
    ['다음 홀로 이동해볼까요?', '次のホールへ行きましょうか？', '去下一洞看看？', 'On to the next hole?'], ['필터 모두 풀기', 'フィルターをすべて解除', '清除全部筛选', 'Clear all filters'],
    ['이 조건으로는 칠 수 있는 코스가 없어요. 날짜나 지역을 바꾸거나 필터를 풀어 보세요.', 'この条件でプレーできるコースはありません。日付やエリアを変えるか、フィルターを解除してください。', '此条件下没有可打的球场。请更换日期或地区，或清除筛选。', 'No courses match. Try another date or area, or clear filters.'],
    ['© 티고다', '© Teegoda', '© Teegoda', '© Teegoda'], ['가격·사진 출처: ', '価格・写真の出典：', '价格・图片来源：', 'Prices & photos: '], ['가격 출처: ', '価格の出典：', '价格来源：', 'Prices: '],
    ['티고다 - 당신이 찾는 골프장을 더 좋은 가격에', 'ティゴダ - 探しているゴルフ場を、もっとお得に', 'Teegoda - 用更好的价格预订心仪球场', 'Teegoda - The golf course you want, for less'],
    ['티고다는 이 골프장의 최근 2주 같은 시간대 평균가보다 #% 이상 싸면 이글, #% 이상 싸면 버디로 표시해요.', 'このゴルフ場の最近の同じ時間帯の平均より#%以上安ければイーグル、#%以上安ければバーディーと表示します。', '比该球场近期同时段均价便宜#%以上标记为老鹰，便宜#%以上标记为小鸟。', 'Eagle: #%+ below this course’s recent average for the same time slot. Birdie: #%+ below.'],
    ['티고다는 이 골프장의 최근 2주 같은 시간대 평균가보다 최저가가 #% 이상 싸면 이글, #% 이상 싸면 버디로 표시해요. 아래에서 같은 배지가 붙은 가격이 그 티타임이에요.', '最安値がこのゴルフ場の最近の同じ時間帯の平均より#%以上安ければイーグル、#%以上安ければバーディーと表示します。下の同じバッジの価格がそのティータイムです。', '最低价比该球场近期同时段均价便宜#%以上标记为老鹰，便宜#%以上标记为小鸟。下方带相同标记的价格就是该时段。', 'Eagle: lowest price #%+ below this course’s recent average for the same time slot. Birdie: #%+ below. Prices below with the same badge are those tee times.'],
    // 홈 '라운드로 보는 이용 안내'(PR 187) 등
    ['아시아 골프장 티타임 최저가 비교', 'アジアのゴルフ場ティータイム最安比較', '亚洲高尔夫球场开球时间最低价比较', 'Compare the lowest tee-time prices across Asia'], ['지역과 날짜만 고르면 예약 가능한 티타임의 가격을 한 번에 비교해 드려요.', 'エリアと日付を選ぶだけで、予約できるティータイムの料金をまとめて比較します。', '只需选择地区和日期，即可一次比较可预订开球时间的价格。', 'Pick an area and a date, and we compare the prices of every bookable tee time at once.'], ['(최대 #일)', '（最大#日）', '（最多#天）', '(up to # days)'], ['곳', '件', '家', 'courses'], ['개', '件', '个', 'tee times'], ['예약 가능 골프장', '予約可能なゴルフ場', '可预订球场', 'Bookable courses'], ['예약 가능 티타임', '予約可能なティータイム', '可预订开球时间', 'Bookable tee times'], ['이용 안내', 'ご利用ガイド', '使用指南', 'How it works'],
    ['티고다 AI 캐디가 부킹 홀아웃까지 도와드려요', 'ティゴダのAIキャディーが予約のホールアウトまでお手伝いします', 'Teegoda AI球童陪你把预订打到收杆', 'Teegoda AI caddies guide your booking all the way to hole out'],
    ['티샷', 'ティーショット', '开球', 'Tee shot'], ['세컨드 샷', 'セカンドショット', '第二杆', 'Second shot'], ['퍼트', 'パット', '推杆', 'Putt'], ['홀아웃', 'ホールアウト', '收杆', 'Hole out'],
    ['예약처마다 다른 티타임 가격, #인 총액으로 한 번에 비교해 드려요.', '予約サイトごとに違うティータイム料金を、1人総額でまとめて比較します。', '各预订网站价格不同，我们按每人总价一次比较。', 'Tee-time prices differ by site; we compare them all by total per player.'],
    ['고른 뒤 \'티샷!\'을 누르면 바로 비교해요. 시간은 모두 골프장 현지 시간이에요.', '選んで「ティーショット！」を押せばすぐ比較。時刻はすべてゴルフ場の現地時間です。', '选好后点“开球！”即可比较。时间均为球场当地时间。', 'Pick, then tap \'Tee off!\' to compare. All times are the course\'s local time.'],
    ['AI 캐디가 티타임을 모아 와요', 'AIキャディーがティータイムを集めてきます', 'AI球童替你收集开球时间', 'Our AI caddies gather the tee times'],
    ['국내외 예약처 #곳에서 매일 모은 실제 티타임과 가격만 보여드려요.', '国内外#の予約サイトから毎日集めた実際のティータイムと料金だけを表示します。', '只显示每天从国内外#家预订网站收集的真实开球时间和价格。', 'We show only real tee times and prices collected daily from # booking sites in Korea and abroad.'],
    ['국내외 여러 예약처에서 매일 모은 실제 티타임과 가격만 보여드려요.', '国内外の予約サイトから毎日集めた実際のティータイムと料金だけを表示します。', '只显示每天从国内外预订网站收集的真实开球时间和价格。', 'We show only real tee times and prices collected daily from booking sites in Korea and abroad.'],
    ['국내외 예약처 여러 곳에서 매일 모은 실제 티타임과 가격만 보여드려요.', '国内外の予約サイトから毎日集めた実際のティータイムと料金だけを表示します。', '只显示每天从国内外预订网站收集的真实开球时间和价格。', 'We show only real tee times and prices collected daily from booking sites in Korea and abroad.'],
    ['캐디·카트·점심 포함 여부가 달라도 #인이 실제로 내는 금액으로 비교해요. 해외 가격은 원화로도 보여드려요.', 'キャディ・カート・昼食の有無が違っても、1人が実際に払う金額で比較します。海外の料金はウォンでも表示します。', '无论是否含球童、球车、午餐，都按每人实际支付金额比较。海外价格也显示韩元。', 'Whether caddie, cart or lunch is included or not, we compare what one player actually pays. Overseas prices are also shown in won.'],
    ['마음에 드는 티타임을 누르면 그 예약처 예약 페이지로 바로 가요. 결제도 예약처에서 해요.', '気に入ったティータイムを押すと、その予約サイトの予約ページへ移動します。支払いも予約サイトで行います。', '点击心仪的开球时间即可前往该网站的预订页面，付款也在该网站完成。', 'Tap a tee time you like to go straight to that site\'s booking page. Payment is made there too.'], ['티 하나 찾는 것도 한 라운드처럼, 크루가 대신 돌아요', 'ティー探しも1ラウンドのように、クルーが代わりに回ります', '找开球时间也像打一轮球，由我们的团队替你跑', 'Finding a tee is a round of golf, and our crew plays it for you'], ['#번 홀 · 티샷', '#番ホール・ティーショット', '第#洞・开球', 'Hole # · Tee shot'], ['국가·지역·날짜만 고르기', '国・エリア・日付を選ぶだけ', '只需选择国家、地区、日期', 'Just pick country, area and date'], ['조건을 고르고 \'티샷\'을 누르면 시작이에요. 티타임은 골프장 현지 시간 기준으로 보여드려요.', '条件を選んで「ティーショット」を押せばスタート。ティータイムはゴルフ場の現地時間で表示します。', '选择条件后点击“开球”即可开始。开球时间按球场当地时间显示。', 'Choose your options and tap \'Tee shot\' to start. Tee times are shown in the course\'s local time.'], ['#번 홀 · 세컨드 샷', '#番ホール・セカンドショット', '第#洞・第二杆', 'Hole # · Second shot'], ['크루가 예약처를 돌며 티를 모아요', 'クルーが予約サイトを回ってティーを集めます', '团队走遍各预订网站收集开球时间', 'Our crew visits booking sites to gather tee times'], ['국내외', '国内外', '国内外', 'Korea & abroad'], ['예약처의 공개 화면과 공개 API에서 매일 모은 실제 티타임과 가격만 가져와요.', '予約サイトの公開ページと公開APIから毎日集めた実際のティータイムと料金だけを使います。', '只使用每天从预订网站公开页面和公开API收集的真实开球时间和价格。', 'We only use real tee times and prices collected daily from booking sites\' public pages and public APIs.'], ['#번 홀 · 그린 읽기', '#番ホール・グリーンを読む', '第#洞・读果岭', 'Hole # · Reading the green'], ['#인 총액으로 나란히 비교', '1人総額で並べて比較', '按每人总价并排比较', 'Side by side by total per player'], ['캐디·카트·점심 포함 여부가 달라도 #인이 실제로 내는 금액으로 줄 세워요. 현지 통화는 원화로도 바꿔 보여드려요.', 'キャディ・カート・昼食の有無が違っても、1人が実際に払う金額で並べます。現地通貨はウォンでも表示します。', '即使是否含球童、球车、午餐不同，也按每人实际支付的金额排序。当地货币也会换算成韩元显示。', 'Whether caddie, cart or lunch is included or not, we rank by what one player actually pays. Local currencies are also shown in won.'], ['#번 홀 · 홀아웃', '#番ホール・ホールアウト', '第#洞・收杆', 'Hole # · Hole out'], ['예약처에서 바로 예약', '予約サイトですぐ予約', '直接在预订网站预订', 'Book directly with the seller'], ['마음에 드는 티타임을 누르면 그 예약처 페이지로 가요. 예약과 결제는 예약처에서 해요.', '気に入ったティータイムを押すと、その予約サイトのページへ移動します。予約と支払いは予約サイトで行います。', '点击喜欢的开球时间即可前往该预订网站页面。预订和付款在预订网站完成。', 'Tap a tee time you like to open that site\'s page. Booking and payment happen on the booking site.'], ['#·#인은 그 인원으로 예약을 받는 티타임과 조인을, #인은 조인을 보여드려요', '2・3名はその人数で予約できるティータイムと組み合わせを、1名は組み合わせを表示します', '2・3人显示可按该人数预订的开球时间和拼组，1人显示拼组', 'For 2–3 players we show tee times that accept that group size plus joins; for 1 player, joins only'], ['예약·조인', '予約・組み合わせ', '预订・拼组', 'Booking · Joined'], ['#팀 예약·양도', '1組 予約・譲渡', '1组 预订・转让', '1 group · Booking · Transfer'], ['오늘 하루 이 안내 보지 않기', '今日はこの案内を表示しない', '今天不再显示', 'Don\'t show this again today'], ['취소', 'キャンセル', '取消', 'Cancel'], ['이동하기', '移動する', '前往', 'Go'], ['구글 지도에서 열기', 'Googleマップで開く', '在谷歌地图中打开', 'Open in Google Maps'],
    ['추천 골프장', 'おすすめゴルフ場', '推荐球场', 'Recommended courses'],
    // 확인필요·노캐디 셀프라운드 표기
    ['#인 그린피 · 캐디·카트 확인필요', '1人グリーンフィー・キャディ・カート要確認', '每人果岭费・球童球车待确认', 'Green fee per player · caddie & cart unconfirmed'], ['#인 그린피', '1人グリーンフィー', '每人果岭费', 'Green fee per player'], ['캐디·카트 확인필요', 'キャディ・カート要確認', '球童球车待确认', 'caddie & cart unconfirmed'], ['캐디·카트 확인필요(최저가 비교 제외)', 'キャディ・カート要確認（最安比較から除外）', '球童球车待确认（不参与最低价比较）', 'caddie & cart unconfirmed (not in lowest-price compare)'], ['그린피만', 'グリーンフィーのみ', '仅果岭费', 'Green fee only'], ['노캐디 셀프라운드', 'ノーキャディ・セルフプレー', '无球童自助打球', 'No caddie (self-play)'], ['노캐디 셀프라운드 #인', '1人・ノーキャディ セルフプレー', '每人・无球童自助打球', 'Per player · no caddie (self-play)'], ['노캐디 셀프라운드 #인 최종 금액', '1人・ノーキャディ セルフプレー', '每人・无球童自助打球', 'Per player · no caddie (self-play)'], ['캐디 선택', 'キャディ任意', '球童可选', 'Caddie optional'], ['캐디피 별도', 'キャディ代別', '球童费另计', 'Caddie fee extra'], ['캐디·카트 모두 포함 #인', '1人・キャディ・カート込み', '每人・含球童球车', 'Per player · caddie & cart incl.'], ['캐디·카트 모두 포함', 'キャディ・カート込み', '含球童球车', 'Caddie & cart incl.'], ['기준 다름(최저가 비교 제외)', '基準が異なる（最安比較から除外）', '标准不同（不参与最低价比较）', 'different basis (not in lowest-price compare)'], ['이 예약처 가격은 그린피만이고 캐디·카트 포함 여부는 확인필요예요. 예약 페이지에서 꼭 확인해 주세요. 그래서 최저가 비교에서 뺐어요.', 'この予約サイトの価格はグリーンフィーのみで、キャディ・カートの有無は要確認です。予約ページで必ずご確認ください。そのため最安比較から除外しています。', '该预订网站的价格仅为果岭费，是否含球童球车待确认。请务必在预订页面确认。因此未参与最低价比较。', 'This site\'s price is the green fee only; whether caddie & cart are included is unconfirmed. Please check on the booking page. It is left out of the lowest-price comparison.'], ['캐디·카트를 더한 #인 금액이에요(캐디 팁 별도). 예약처가 캐디·카트 포함 여부를 알려주지 않은 칸은 \'그린피만 · 확인필요\'로 표시했어요. 칸을 누르면 그 날짜 예약처 페이지로 가요.', 'キャディ・カート代を含む1人料金です（キャディチップ別）。予約サイトがキャディ・カートの有無を示していない枠は「グリーンフィーのみ・要確認」と表示しています。枠を押すとその日の予約ページへ移動します。', '为含球童球车的每人金额（球童小费另计）。预订网站未说明是否含球童球车的格子标为“仅果岭费・待确认”。点击格子前往当日的预订页面。', 'Per-player price with caddie & cart added (caddie tip extra). Cells where the site doesn\'t say whether caddie & cart are included show \'Green fee only · unconfirmed\'. Tap a cell to open that date\'s booking page.'],
    // 동남아 캐디·카트
    ['그린피 ฿#', 'グリーンフィー ฿#', '果岭费 ฿#', 'Green fee ฿#'], ['그린피 ₫#', 'グリーンフィー ₫#', '果岭费 ₫#', 'Green fee ₫#'], ['캐디피 ฿#', 'キャディ代 ฿#', '球童费 ฿#', 'Caddie ฿#'], ['캐디피 ₫#', 'キャディ代 ₫#', '球童费 ₫#', 'Caddie ₫#'],
    ['카트 ฿#(#인 #대)', 'カート ฿#（1人1台）', '球车 ฿#（每人1辆）', 'Cart ฿# (1 per player)'], ['카트 ฿#(#인 #대, 선택)', 'カート ฿#（1人1台・任意）', '球车 ฿#（每人1辆，可选）', 'Cart ฿# (1 per player, optional)'],
    ['카트 ₫#(#인 #대)', 'カート ₫#（1人1台）', '球车 ₫#（每人1辆）', 'Cart ₫# (1 per player)'], ['카트 ₫#(#인 #대, 선택)', 'カート ₫#（1人1台・任意）', '球车 ₫#（每人1辆，可选）', 'Cart ₫# (1 per player, optional)'],
    ['걸어서 치면 ₩#', '徒歩なら ₩#', '步行打球 ₩#', 'Walking ₩#'], ['걸어서 치면 ฿#', '徒歩なら ฿#', '步行打球 ฿#', 'Walking ฿#'], ['걸어서 치면 ₫#', '徒歩なら ₫#', '步行打球 ₫#', 'Walking ₫#'],
    ['1인 최종 금액', '1人お支払い額', '每人最终金额', 'Final price per player'], ['캐디 포함', 'キャディ込み', '含球童', 'Caddie included'], ['카트 포함', 'カート込み', '含球车', 'Cart included'], ['캐디 선택(별도)', 'キャディ任意(別料金)', '球童可选(另计)', 'Caddie optional (extra)'], ['카트 선택(별도)', 'カート任意(別料金)', '球车可选(另计)', 'Cart optional (extra)'], ['카트비 현장 별도', 'カート代は現地払い', '球车费现场另付', 'Cart paid on site'],  ['카트 현장 별도', 'カート代は現地払い', '球车费现场另付', 'Cart paid on site'], ['캐디 없음', 'キャディなし', '无球童', 'No caddie'], ['카트 없음', 'カートなし', '无球车', 'No cart'],
    ['#개 지역', '#エリア', '#个地区', '# areas'], ['#곳', '#件', '#家', '#'], ['#개', '#件', '#个', '#'],
    ['§주말', '週末', '周末', 'weekend'], ['§평일', '平日', '工作日', 'weekday'], ['야간', '夜間', '夜场', 'Night'], ['트와일라잇', 'トワイライト', '黄昏', 'Twilight'], ['실제 수집 데이터', '実際の取得データ', '实际采集数据', 'Collected data'], ['수집 §T 기준', '§T 時点', '§T 采集', 'as of §T'],
    ['가격·사진 출처', '価格・写真の出典', '价格・图片来源', 'Prices & photos'], ['가격 출처', '価格の出典', '价格来源', 'Prices'], ['$#부터', '$#から', '$#起', 'from $#'], ['¥#부터', '¥#から', '¥#起', 'from ¥#'], ['₩#부터', '₩#から', '₩#起', 'from ₩#'],
    ['티스캐너', 'TeeScanner', 'TeeScanner', 'TeeScanner'], ['골팡', 'Golfpang', 'Golfpang', 'Golfpang'], ['그린라이트', 'Greenlight', 'Greenlight', 'Greenlight'], ['이츠골프', 'ItsGolf', 'ItsGolf', 'ItsGolf'], ['티업', 'Teeup', 'Teeup', 'Teeup'], ['골프락', 'Golfrock', 'Golfrock', 'Golfrock'],
    ['그린라이트 양도', 'Greenlight 譲渡', 'Greenlight 转让', 'Greenlight transfer'], ['카카오골프', 'Kakao Golf', 'Kakao Golf', 'Kakao Golf'], ['골프몬', 'Golfmon', 'Golfmon', 'Golfmon'], ['골프랜드', 'Golfland', 'Golfland', 'Golfland'], ['골프랜드 양도', 'Golfland 譲渡', 'Golfland 转让', 'Golfland transfer'], ['골프랜드 조인', 'Golfland ジョイン', 'Golfland 拼组', 'Golfland join'],
    ['골팡 조인', 'Golfpang ジョイン', 'Golfpang 拼组', 'Golfpang join'], ['이츠골프 조인', 'ItsGolf ジョイン', 'ItsGolf 拼组', 'ItsGolf join'], ['골페이스', 'Golface', 'Golface', 'Golface'], ['골프부킹', 'Golfbooking', 'Golfbooking', 'Golfbooking'], ['자란골프', 'じゃらんゴルフ', 'Jalan Golf', 'Jalan Golf'],
    ['하루', '1日', '单日', 'One day'], ['기간', '期間', '期间', 'Range'], ['점심 포함 플랜', '昼食付きプラン', '含午餐套餐', 'Lunch included plan'], ['🍱 점심 포함 플랜', '🍱 昼食付きプラン', '🍱 含午餐套餐', '🍱 Lunch included plan'],
    // 지역 이름
    ['경기남부', '京畿南部', '京畿南部', 'Southern Gyeonggi'], ['경기북부', '京畿北部', '京畿北部', 'Northern Gyeonggi'], ['강원서부', '江原西部', '江原西部', 'Western Gangwon'], ['강원동부', '江原東部', '江原东部', 'Eastern Gangwon'],
    ['충청북부', '忠清北部', '忠清北部', 'Northern Chungcheong'], ['충청남부', '忠清南部', '忠清南部', 'Southern Chungcheong'], ['전라북부', '全羅北部', '全罗北部', 'Northern Jeolla'], ['전라남부', '全羅南部', '全罗南部', 'Southern Jeolla'],
    ['경상북부', '慶尚北部', '庆尚北部', 'Northern Gyeongsang'], ['경상남부', '慶尚南部', '庆尚南部', 'Southern Gyeongsang'], ['제주', '済州', '济州', 'Jeju'], ['부산권', '釜山圏', '釜山圈', 'Busan area'], ['대구권', '大邱圏', '大邱圈', 'Daegu area'],
    ['방콕', 'バンコク', '曼谷', 'Bangkok'], ['파타야', 'パタヤ', '芭提雅', 'Pattaya'], ['후아힌', 'ホアヒン', '华欣', 'Hua Hin'], ['카오야이', 'カオヤイ', '考艾', 'Khao Yai'], ['깐짜나부리', 'カンチャナブリー', '北碧', 'Kanchanaburi'],
    // 해외 국가·지역 이름 (2026-12-08 추가)
    ['모리셔스', 'モーリシャス', '毛里求斯', 'Mauritius'], ['오만', 'オマーン', '阿曼', 'Oman'], ['스리랑카', 'スリランカ', '斯里兰卡', 'Sri Lanka'], ['아랍에미리트', 'アラブ首長国連邦', '阿联酋', 'United Arab Emirates'], ['두바이', 'ドバイ', '迪拜', 'Dubai'], ['아부다비', 'アブダビ', '阿布扎比', 'Abu Dhabi'], ['무스카트', 'マスカット', '马斯喀特', 'Muscat'], ['누와라엘리야', 'ヌワラエリヤ', '努沃勒埃利耶', 'Nuwara Eliya'], ['치앙라이', 'チェンライ', '清莱', 'Chiang Rai'], ['랑카위', 'ランカウイ', '兰卡威', 'Langkawi'], ['말라카', 'マラッカ', '马六甲', 'Malacca'], ['조호르', 'ジョホール', '柔佛', 'Johor'], ['페낭', 'ペナン', '槟城', 'Penang'], ['슬랑오르', 'セランゴール', '雪兰莪', 'Selangor'], ['네게리 셈빌란', 'ネグリ・センビラン', '森美兰', 'Negeri Sembilan'], ['사라왁', 'サラワク', '砂拉越', 'Sarawak'], ['방비엥', 'バンビエン', '万荣', 'Vang Vieng'], ['사바', 'サバ', '沙巴', 'Sabah'], ['사라왁', 'サラワク', '砂拉越', 'Sarawak'], ['케다', 'クダ', '吉打', 'Kedah'], ['트렝가누', 'トレンガヌ', '登嘉楼', 'Terengganu'], ['파항', 'パハン', '彭亨', 'Pahang'], ['펄리스', 'プルリス', '玻璃市', 'Perlis'], ['페락', 'ペラ', '霹雳', 'Perak'], ['자카르타', 'ジャカルタ', '雅加达', 'Jakarta'], ['보고르', 'ボゴール', '茂物', 'Bogor'], ['반둥', 'バンドン', '万隆', 'Bandung'], ['수라바야', 'スラバヤ', '泗水', 'Surabaya'], ['롬복', 'ロンボク', '龙目岛', 'Lombok'], ['동자와주', '東ジャワ州', '东爪哇省', 'East Java'], ['서자와주', '西ジャワ州', '西爪哇省', 'West Java'], ['반텐주', 'バンテン州', '万丹省', 'Banten'], ['리아우 제도주', 'リアウ諸島州', '廖内群岛省', 'Riau Islands'], ['루앙프라방', 'ルアンパバーン', '琅勃拉邦', 'Luang Prabang'], ['참빠삭', 'チャンパーサック', '占巴塞', 'Champasak'], ['보라카이', 'ボラカイ', '长滩岛', 'Boracay'], ['타가이타이', 'タガイタイ', '大雅台', 'Tagaytay'], ['오아후', 'オアフ島', '瓦胡岛', 'Oahu'], ['하와이섬', 'ハワイ島', '夏威夷岛', 'Hawaii Island'], ['뉴사우스웨일스주', 'ニューサウスウェールズ州', '新南威尔士州', 'New South Wales'], ['빅토리아주', 'ビクトリア州', '维多利亚州', 'Victoria'], ['퀸즐랜드주', 'クイーンズランド州', '昆士兰州', 'Queensland'], ['사우스오스트레일리아주', '南オーストラリア州', '南澳大利亚州', 'South Australia'], ['웨스턴오스트레일리아주', '西オーストラリア州', '西澳大利亚州', 'Western Australia'], ['태즈메이니아주', 'タスマニア州', '塔斯马尼亚州', 'Tasmania'], ['노던준주', 'ノーザンテリトリー', '北领地', 'Northern Territory'], ['오클랜드', 'オークランド', '奥克兰', 'Auckland'], ['노스랜드', 'ノースランド', '北地', 'Northland'], ['와이카토', 'ワイカト', '怀卡托', 'Waikato'], ['베이오브플렌티', 'ベイ・オブ・プレンティ', '丰盛湾', 'Bay of Plenty'], ['호크스베이', 'ホークスベイ', '霍克斯湾', 'Hawke’s Bay'], ['광둥(광동) Guangdong', '広東', '广东', 'Guangdong'], ['광시(광서) Guangxi', '広西', '广西', 'Guangxi'], ['구이저우(귀주) Guizhou', '貴州', '贵州', 'Guizhou'], ['네이멍구(내몽고) Inner Mongolia', '内モンゴル', '内蒙古', 'Inner Mongolia'], ['랴오닝(요녕) Liaoning', '遼寧', '辽宁', 'Liaoning'], ['마카오 Macau', 'マカオ', '澳门', 'Macau'], ['베이징(북경) Beijing', '北京', '北京', 'Beijing'], ['산둥(산동) Shandong', '山東', '山东', 'Shandong'], ['산시(섬서) Shaanxi', '陝西', '陕西', 'Shaanxi'], ['상하이(상해) Shanghai', '上海', '上海', 'Shanghai'], ['쓰촨(사천) Sichuan', '四川', '四川', 'Sichuan'], ['안후이(안휘) Anhui', '安徽', '安徽', 'Anhui'], ['윈난(운남) Yunnan', '雲南', '云南', 'Yunnan'], ['장시(강서) Jiangxi', '江西', '江西', 'Jiangxi'], ['장쑤(강소) Jiangsu', '江蘇', '江苏', 'Jiangsu'], ['저장(절강) Zhejiang', '浙江', '浙江', 'Zhejiang'], ['충칭(중경) Chongqing', '重慶', '重庆', 'Chongqing'], ['칭하이(청해) Qinghai', '青海', '青海', 'Qinghai'], ['톈진(천진) Tianjin', '天津', '天津', 'Tianjin'], ['푸젠(복건) Fujian', '福建', '福建', 'Fujian'], ['하이난(해남) Hainan', '海南', '海南', 'Hainan'], ['허난(하남) Henan', '河南', '河南', 'Henan'], ['허베이(하북) Hebei', '河北', '河北', 'Hebei'], ['홍콩 Hong Kong', '香港', '香港', 'Hong Kong'], ['후난(호남) Hunan', '湖南', '湖南', 'Hunan'], ['후베이(호북) Hubei', '湖北', '湖北', 'Hubei'],
    ['치앙마이', 'チェンマイ', '清迈', 'Chiang Mai'], ['푸켓·사무이', 'プーケット・サムイ', '普吉・苏梅', 'Phuket · Samui'], ['기타 지역', 'その他', '其他地区', 'Other areas'],
    ['하노이·하이퐁', 'ハノイ・ハイフォン', '河内・海防', 'Hanoi · Hai Phong'], ['다낭·호이안', 'ダナン・ホイアン', '岘港・会安', 'Da Nang · Hoi An'], ['나트랑·달랏', 'ニャチャン・ダラット', '芽庄・大叻', 'Nha Trang · Da Lat'], ['호치민·푸꾸옥', 'ホーチミン・フーコック', '胡志明・富国岛', 'Ho Chi Minh · Phu Quoc'],
    ['도쿄 주변', '東京周辺', '东京周边', 'Around Tokyo'], ['오사카 주변', '大阪周辺', '大阪周边', 'Around Osaka'],
  ];

  // 일본 현 이름: 한국어 표기 → [일본어·중국어(한자), 영어]
  const PREF = { '홋카이도 (삿포로)': ['北海道（札幌）', 'Hokkaido (Sapporo)'], '아오모리현 (아오모리)': ['青森県（青森）', 'Aomori'], '이와테현 (모리오카)': ['岩手県（盛岡）', 'Iwate (Morioka)'], '미야기현 (센다이)': ['宮城県（仙台）', 'Miyagi (Sendai)'], '아키타현 (아키타)': ['秋田県（秋田）', 'Akita'], '야마가타현 (야마가타)': ['山形県（山形）', 'Yamagata'], '후쿠시마현 (고리야마)': ['福島県（郡山）', 'Fukushima (Koriyama)'],
    '이바라키현 (도쿄 근교·미토)': ['茨城県（東京近郊・水戸）', 'Ibaraki (near Tokyo · Mito)'], '도치기현 (우쓰노미야·닛코)': ['栃木県（宇都宮・日光）', 'Tochigi (Utsunomiya · Nikko)'], '군마현 (다카사키)': ['群馬県（高崎）', 'Gunma (Takasaki)'], '사이타마현 (도쿄 근교)': ['埼玉県（東京近郊）', 'Saitama (near Tokyo)'], '지바현 (도쿄 근교·나리타)': ['千葉県（東京近郊・成田）', 'Chiba (near Tokyo · Narita)'], '도쿄도 (도쿄)': ['東京都', 'Tokyo'],
    '가나가와현 (요코하마·하코네)': ['神奈川県（横浜・箱根）', 'Kanagawa (Yokohama · Hakone)'], '니가타현 (니가타)': ['新潟県（新潟）', 'Niigata'], '도야마현 (도야마)': ['富山県（富山）', 'Toyama'], '이시카와현 (가나자와)': ['石川県（金沢）', 'Ishikawa (Kanazawa)'], '후쿠이현 (후쿠이)': ['福井県（福井）', 'Fukui'], '야마나시현 (후지산·고후)': ['山梨県（富士山・甲府）', 'Yamanashi (Mt Fuji · Kofu)'],
    '나가노현 (가루이자와·나가노)': ['長野県（軽井沢・長野）', 'Nagano (Karuizawa · Nagano)'], '기후현 (나고야 근교)': ['岐阜県（名古屋近郊）', 'Gifu (near Nagoya)'], '시즈오카현 (후지산·시즈오카)': ['静岡県（富士山・静岡）', 'Shizuoka (Mt Fuji · Shizuoka)'], '아이치현 (나고야)': ['愛知県（名古屋）', 'Aichi (Nagoya)'], '미에현 (나고야 근교·이세)': ['三重県（名古屋近郊・伊勢）', 'Mie (near Nagoya · Ise)'],
    '시가현 (교토 근교)': ['滋賀県（京都近郊）', 'Shiga (near Kyoto)'], '교토부 (교토)': ['京都府（京都）', 'Kyoto'], '오사카부 (오사카)': ['大阪府（大阪）', 'Osaka'], '효고현 (고베·오사카 근교)': ['兵庫県（神戸・大阪近郊）', 'Hyogo (Kobe · near Osaka)'], '나라현 (나라·오사카 근교)': ['奈良県（奈良・大阪近郊）', 'Nara (near Osaka)'], '와카야마현 (와카야마·시라하마)': ['和歌山県（和歌山・白浜）', 'Wakayama (Shirahama)'],
    '돗토리현 (요나고)': ['鳥取県（米子）', 'Tottori (Yonago)'], '시마네현 (이즈모·마쓰에)': ['島根県（出雲・松江）', 'Shimane (Izumo · Matsue)'], '오카야마현 (오카야마)': ['岡山県（岡山）', 'Okayama'], '히로시마현 (히로시마)': ['広島県（広島）', 'Hiroshima'], '야마구치현 (후쿠오카 근교·시모노세키)': ['山口県（福岡近郊・下関）', 'Yamaguchi (near Fukuoka · Shimonoseki)'],
    '도쿠시마현 (도쿠시마)': ['徳島県（徳島）', 'Tokushima'], '가가와현 (다카마쓰)': ['香川県（高松）', 'Kagawa (Takamatsu)'], '에히메현 (마쓰야마)': ['愛媛県（松山）', 'Ehime (Matsuyama)'], '고치현 (고치)': ['高知県（高知）', 'Kochi'], '후쿠오카현 (후쿠오카)': ['福岡県（福岡）', 'Fukuoka'], '사가현 (후쿠오카 근교·사가)': ['佐賀県（福岡近郊・佐賀）', 'Saga (near Fukuoka)'],
    '나가사키현 (나가사키)': ['長崎県（長崎）', 'Nagasaki'], '구마모토현 (구마모토)': ['熊本県（熊本）', 'Kumamoto'], '오이타현 (벳푸·오이타)': ['大分県（別府・大分）', 'Oita (Beppu · Oita)'], '미야자키현 (미야자키)': ['宮崎県（宮崎）', 'Miyazaki'], '가고시마현 (가고시마)': ['鹿児島県（鹿児島）', 'Kagoshima'], '오키나와현 (나하)': ['沖縄県（那覇）', 'Okinawa (Naha)'] };
  // 가까운 도시: 한국어 → [한자, 영어]
  const CITY = { '삿포로': ['札幌', 'Sapporo'], '신치토세 공항': ['新千歳空港', 'New Chitose Airport'], '아사히카와': ['旭川', 'Asahikawa'], '하코다테': ['函館', 'Hakodate'], '오비히로': ['帯広', 'Obihiro'], '아오모리': ['青森', 'Aomori'], '모리오카': ['盛岡', 'Morioka'], '센다이': ['仙台', 'Sendai'], '아키타': ['秋田', 'Akita'], '야마가타': ['山形', 'Yamagata'],
    '고리야마': ['郡山', 'Koriyama'], '후쿠시마': ['福島', 'Fukushima'], '미토': ['水戸', 'Mito'], '쓰쿠바': ['つくば', 'Tsukuba'], '우쓰노미야': ['宇都宮', 'Utsunomiya'], '닛코': ['日光', 'Nikko'], '나스': ['那須', 'Nasu'], '다카사키': ['高崎', 'Takasaki'], '마에바시': ['前橋', 'Maebashi'], '도쿄': ['東京', 'Tokyo'],
    '사이타마': ['さいたま', 'Saitama'], '지바': ['千葉', 'Chiba'], '나리타 공항': ['成田空港', 'Narita Airport'], '요코하마': ['横浜', 'Yokohama'], '하코네': ['箱根', 'Hakone'], '니가타': ['新潟', 'Niigata'], '도야마': ['富山', 'Toyama'], '가나자와': ['金沢', 'Kanazawa'], '후쿠이': ['福井', 'Fukui'], '고후': ['甲府', 'Kofu'],
    '가와구치코': ['河口湖', 'Kawaguchiko'], '가루이자와': ['軽井沢', 'Karuizawa'], '나가노': ['長野', 'Nagano'], '마쓰모토': ['松本', 'Matsumoto'], '기후': ['岐阜', 'Gifu'], '다카야마': ['高山', 'Takayama'], '시즈오카': ['静岡', 'Shizuoka'], '하마마쓰': ['浜松', 'Hamamatsu'], '고텐바': ['御殿場', 'Gotemba'], '아타미': ['熱海', 'Atami'],
    '나고야': ['名古屋', 'Nagoya'], '주부 공항': ['中部空港', 'Chubu Airport'], '쓰': ['津', 'Tsu'], '이세': ['伊勢', 'Ise'], '욧카이치': ['四日市', 'Yokkaichi'], '오쓰': ['大津', 'Otsu'], '교토': ['京都', 'Kyoto'], '오사카': ['大阪', 'Osaka'], '간사이 공항': ['関西空港', 'Kansai Airport'], '고베': ['神戸', 'Kobe'],
    '히메지': ['姫路', 'Himeji'], '나라': ['奈良', 'Nara'], '와카야마': ['和歌山', 'Wakayama'], '시라하마': ['白浜', 'Shirahama'], '돗토리': ['鳥取', 'Tottori'], '요나고': ['米子', 'Yonago'], '마쓰에': ['松江', 'Matsue'], '이즈모': ['出雲', 'Izumo'], '오카야마': ['岡山', 'Okayama'], '구라시키': ['倉敷', 'Kurashiki'],
    '히로시마': ['広島', 'Hiroshima'], '후쿠야마': ['福山', 'Fukuyama'], '야마구치': ['山口', 'Yamaguchi'], '시모노세키': ['下関', 'Shimonoseki'], '도쿠시마': ['徳島', 'Tokushima'], '다카마쓰': ['高松', 'Takamatsu'], '마쓰야마': ['松山', 'Matsuyama'], '고치': ['高知', 'Kochi'], '후쿠오카': ['福岡', 'Fukuoka'], '기타큐슈': ['北九州', 'Kitakyushu'],
    '구루메': ['久留米', 'Kurume'], '사가': ['佐賀', 'Saga'], '나가사키': ['長崎', 'Nagasaki'], '사세보': ['佐世保', 'Sasebo'], '구마모토': ['熊本', 'Kumamoto'], '아소': ['阿蘇', 'Aso'], '오이타': ['大分', 'Oita'], '벳푸': ['別府', 'Beppu'], '미야자키': ['宮崎', 'Miyazaki'], '가고시마': ['鹿児島', 'Kagoshima'],
    '가고시마 공항': ['鹿児島空港', 'Kagoshima Airport'], '나하': ['那覇', 'Naha'], '나고(오키나와)': ['名護', 'Nago'], '미야코지마': ['宮古島', 'Miyakojima'], '이시가키': ['石垣', 'Ishigaki'] };

  const WD = { 일: [0], 월: [1], 화: [2], 수: [3], 목: [4], 금: [5], 토: [6] };
  const WDN = { ja: '日月火水木金土', zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = (m, d, w) => { const i = WD[w] ? WD[w][0] : -1; if (L === 'ja') return `${m}月${d}日${i >= 0 ? `(${WDN.ja[i]})` : ''}`; if (L === 'zh') return `${m}月${d}日${i >= 0 ? `(${WDN.zh[i]})` : ''}`; return `${i >= 0 ? WDN.en[i] + ', ' : ''}${MON[m - 1]} ${d}`; };
  const fmtTime = (mo, d, ap, hm) => { let [h, mi] = hm.split(':').map(Number); if (ap === '오후' && h < 12) h += 12; if (ap === '오전' && h === 12) h = 0; const t = `${h}:${String(mi).padStart(2, '0')}`; return L === 'en' ? `${MON[mo - 1]} ${d} ${t}` : `${mo}/${d} ${t}`; };

  const MAP = new Map();
  if (L !== 'ko') {
    const i = IDX[L];
    for (const r of D) MAP.set(r[0], r[i + 1]);
    for (const [k, v] of Object.entries(PREF)) MAP.set(k, L === 'en' ? v[1] : v[0]);
    for (const [k, v] of Object.entries(CITY)) if (!MAP.has(k)) MAP.set(k, L === 'en' ? v[1] : v[0]);
    for (const k of ['§D', '§T', '§D §T']) MAP.set(k, k);
    // 해외 시·군(방콕 > 빠툼타니): 사이트 빌드가 넣어 주는 영어 이름. 일본어·중국어 화면도 한국어 음차보다 낫도록 같은 이름을 써요.
    for (const [k, v] of Object.entries(window.TG_PLACES || {})) if (!MAP.has(k)) MAP.set(k, v);
  }
  const HAN = /[가-힣]/;
  function lookup(key) {
    if (MAP.has(key)) return MAP.get(key);
    let m;
    if ((m = key.match(/^(.+)에서 약 #km$/)) && CITY[m[1]]) { const c = L === 'en' ? CITY[m[1]][1] : CITY[m[1]][0]; return L === 'ja' ? `${c}から約#km` : L === 'zh' ? `距${c}约#km` : `~#km from ${c}`; }
    if ((m = key.match(/^(.+) 시내$/)) && CITY[m[1]]) { const c = L === 'en' ? CITY[m[1]][1] : CITY[m[1]][0]; return L === 'ja' ? `${c}市内` : L === 'zh' ? `${c}市区` : `in ${c}`; }
    if ((m = key.match(/^📍 (.+) IC #km (이내|이상)$/))) return L === 'en' ? `📍 ${m[1]} IC ${m[2] === '이내' ? 'within' : 'over'} #km` : `📍 ${m[1]}IC #km${m[2] === '이내' ? (L === 'ja' ? '以内' : '以内') : (L === 'ja' ? '以上' : '以上')}`;
    if ((m = key.match(/^(.+) 외 #(개|곳)$/))) { const t = L === 'ja' ? `${m[1]} ほか#件` : L === 'zh' ? `${m[1]} 等另#个` : `${m[1]} +# more`; return t; }
    if ((m = key.match(/^(?:(이글|버디) 표시는 )?최근 (?:2주 |#일 )?(주말|평일)(?: (새벽|오전|오후|야간|트와일라잇))? 평균가 (.+?)보다 #% 싼 티타임(이에요\.)?$/))) {
      const badge = m[1] ? (MAP.get(m[1]) || m[1]) : '', dk = MAP.get(m[2] === '주말' ? '§주말' : '§평일'), sl = m[3] ? MAP.get(m[3]) || m[3] : '';
      const body = L === 'ja' ? `最近の${dk}${sl ? sl : ''}平均${m[4]}より#%安いティータイム` : L === 'zh' ? `比近期${dk}${sl ? sl : ''}均价${m[4]}便宜#%` : `recent ${dk}${sl ? ' ' + sl.toLowerCase() : ''} average ${m[4]}, this one #% lower`;
      return badge ? (L === 'en' ? `${badge}: ${body}.` : `${badge}：${body}${L === 'ja' ? 'です。' : '。'}`) : body + (m[5] ? (L === 'en' ? '.' : L === 'ja' ? 'です。' : '。') : '');
    }
    if ((m = key.match(/^#년 #월$/))) return L === 'en' ? '#/#' : '#年#月';
    if ((m = key.match(/^(.+) · #곳$/))) { const a = lookup(m[1]); if (a != null) return `${a} · #`; }
    if ((m = key.match(/^(.+) 주변$/))) { const a = lookup(m[1]); if (a != null) return L === 'en' ? `Around ${a}` : `${a}周辺`.replace('周辺', L === 'zh' ? '周边' : '周辺'); }
    if ((m = key.match(/^#홀 코스$/))) return L === 'en' ? '# holes' : L === 'ja' ? '#ホール' : '#洞';
    if ((m = key.match(/^(.+) 코스$/)) && !HAN.test(m[1])) return L === 'en' ? `${m[1]} course` : `${m[1]}コース`;
    // 대한민국 코스 이름(여름 코스·하늘 코스·OUT(하우스) 코스)은 고유 이름이라 소리대로 옮깁니다(뜻 번역 안 함).
    if ((m = key.match(/^(.+) 코스$/)) && L !== 'zh') return L === 'en' ? `${romKo(m[1])} course` : `${romKo(m[1])}コース`;
    return null;
  }
  // 대한민국 시·군 이름('권역 > 충주')은 사전에 다 넣기 어려워, 영어는 국어의 로마자 표기법, 일본어는 가타카나로 소리대로 바꿉니다.
  const RI = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  const RV = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  const RF = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  const KI = ['カ', 'ッカ', 'ナ', 'タ', 'ッタ', 'ラ', 'マ', 'パ', 'ッパ', 'サ', 'ッサ', 'ア', 'チャ', 'ッチャ', 'チャ', 'カ', 'タ', 'パ', 'ハ'];
  const KV = { a: 'ア', ae: 'エ', ya: 'ヤ', yae: 'イェ', eo: 'オ', e: 'エ', yeo: 'ヨ', ye: 'イェ', o: 'オ', wa: 'ワ', wae: 'ウェ', oe: 'ウェ', yo: 'ヨ', u: 'ウ', wo: 'ウォ', we: 'ウェ', wi: 'ウィ', yu: 'ユ', eu: 'ウ', ui: 'ウィ', i: 'イ' };
  const KF = { '': '', k: 'ク', n: 'ン', t: 'ッ', l: 'ル', m: 'ム', p: 'プ', ng: 'ン' };
  const ROW = { カ: 'カキクケコ', ナ: 'ナニヌネノ', タ: 'タチツテト', ラ: 'ラリルレロ', マ: 'マミムメモ', パ: 'パピプペポ', サ: 'サシスセソ', ア: 'アイウエオ', ハ: 'ハヒフヘホ', チャ: ['チャ', 'チ', 'チュ', 'チェ', 'チョ'] };
  const VI = { a: 0, i: 1, u: 2, eu: 2, e: 3, ae: 3, o: 4, eo: 4 };
  function cityRom(w) {
    if (L === 'zh') return null;
    const sy = [...w].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]; });
    if (L === 'en') { const r = sy.map(([i, v, f], k) => (k === 0 ? RI[i].replace(/^r/, 'r') : RI[i]) + RV[v] + RF[f]).join(''); return r.charAt(0).toUpperCase() + r.slice(1); }
    // 가타카나: 첫소리 행 + 모음 단. 낱말 가운데 예사소리(ㄱㄷㅂㅈ)는 탁음(충주 → チュンジュ).
    const VOICE = { 0: 'ガ', 3: 'ダ', 7: 'バ', 12: 'ジャ' };
    const R5 = { カ: 'カキクケコ', ガ: 'ガギグゲゴ', ナ: 'ナニヌネノ', タ: 'タチツテト', ダ: 'ダヂヅデド', ラ: 'ラリルレロ', マ: 'マミムメモ', パ: 'パピプペポ', バ: 'バビブベボ', サ: 'サシスセソ', ア: 'アイウエオ', ハ: 'ハヒフヘホ',
      チャ: ['チャ', 'チ', 'チュ', 'チェ', 'チョ'], ジャ: ['ジャ', 'ジ', 'ジュ', 'ジェ', 'ジョ'] };
    const SMALL = { ya: 'ャ', yae: 'ェ', yeo: 'ョ', ye: 'ェ', yo: 'ョ', yu: 'ュ' };
    return sy.map(([i, v, f], k) => {
      const head = (k > 0 && VOICE[i]) || KI[i].replace(/^ッ/, ''), vv = RV[v], row = R5[head] || R5.ア;
      const col = (x) => row[VI[x]];
      let kk;
      if (VI[vv] != null) kk = col(vv);
      else if (/^y/.test(vv)) kk = head === 'ア' ? KV[vv] : (head === 'チャ' || head === 'ジャ' ? row[{ ya: 0, yae: 3, yeo: 4, ye: 3, yo: 4, yu: 2 }[vv]] : row[1] + SMALL[vv]);
      else kk = head === 'ア' ? KV[vv] : (head === 'ハ' ? 'フ' : row[2]) + ({ wa: 'ァ', wo: 'ォ', we: 'ェ', wae: 'ェ', oe: 'ェ', wi: 'ィ', ui: 'ィ' }[vv] || '');
      return kk + KF[RF[f]];
    }).join('');
  }
  function tr(text) {
    if (!HAN.test(text)) return text;
    const lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0];
    let s = text.trim().replace(/\s+/g, ' ');
    let pre = '', post = '';
    { const a = s.match(/^·\s*/), b = s.match(/\s*·$/); if (a) { pre = a[0]; s = s.slice(a[0].length); } if (b && s.length > b[0].length) { post = b[0]; s = s.slice(0, -b[0].length); } }
    const dates = [], times = [];
    s = s.replace(/(\d{1,2})\. (\d{1,2})\. (오전|오후) (\d{1,2}:\d{2})/g, (_, a, b, c, d) => { times.push(fmtTime(+a, +b, c, d)); return '§T'; });
    s = s.replace(/(\d{1,2})월 (\d{1,2})일(?:\(([일월화수목금토])\))?/g, (_, a, b, c) => { dates.push(fmtDate(+a, +b, c)); return '§D'; });
    const nums = [];
    const key = s.replace(/\d[\d,.]*/g, (n) => { nums.push(n); return '#'; });
    // 번역문에서 '1인' 같은 숫자를 뺀 경우(예: '#인 총액' → '1人総額'), 한국어 쪽의 그 숫자를 건너뜁니다.
    const fill = (t, k, N, Ds, Ts) => {
      let use = N;
      const need = (t.match(/#/g) || []).length;
      if (need < N.length) {
        const pos = []; let q = -1; while ((q = k.indexOf('#', q + 1)) >= 0) pos.push(q);
        const drop = new Set();
        const pri = [/^#인 (총액|그린피)/, /^#인 #대/, /^#대/, /^#인\)/, /^#인이/, /^#인$/, /^#인/];
        for (const re of pri) for (let i = 0; i < pos.length && pos.length - drop.size > need; i++) if (!drop.has(i) && re.test(k.slice(pos[i]))) drop.add(i);
        use = N.filter((_, i) => !drop.has(i));
      }
      let ni = 0, di = 0, ti = 0; return t.replace(/#|§D|§T/g, (x) => (x === '#' ? use[ni++] ?? '' : x === '§D' ? Ds[di++] ?? '' : Ts[ti++] ?? ''));
    };
    let out = lookup(key);
    if (out != null) return lead + pre + fill(out, key, nums, dates, times) + post + tail;
    // 조각 번역: 조각마다 자기 숫자·날짜만 채웁니다. 못 찾은 조각은 그대로 둡니다.
    const parts = key.split(/( · | > |: |, |\. )/);
    if (parts.length === 1) return text;
    let ni = 0, di = 0, ti = 0;
    out = parts.map((p, pi) => {
      const n = (p.match(/#/g) || []).length, nd = (p.match(/§D/g) || []).length, nt = (p.match(/§T/g) || []).length;
      const N = nums.slice(ni, ni + n), Ds = dates.slice(di, di + nd), Ts = times.slice(ti, ti + nt); ni += n; di += nd; ti += nt;
      if (!p || /^( · | > |: |, |\. )$/.test(p)) return p;
      const prev = parts[pi - 1];
      const t = lookup(p) ?? lookup(p.replace(/\.$/, '')) ?? (prev === ' > ' && /^[가-힣]{1,4}$/.test(p) ? cityRom(p) : null) ?? p;
      return fill(t, p, N, Ds, Ts);
    }).join('');
    return lead + pre + out + post + tail;
  }
  const ATTR = ['placeholder', 'title', 'aria-label'];
  const SKIP = 'SCRIPT,STYLE,TEXTAREA,INPUT,H4,H2.notr';
  // 한글 낱말만 소리대로 바꿉니다(영어: Shaindeil CC, 일본어: シャインデイルCC). 중국어 화면은 그대로.
  const KO_WORD = [['컨트리클럽', 'Country Club', 'カントリークラブ'], ['골프클럽', 'Golf Club', 'ゴルフクラブ'], ['골프앤리조트', 'Golf & Resort', 'ゴルフ&リゾート'], ['골프장', 'Golf Club', 'ゴルフ場'], ['골프', 'Golf', 'ゴルフ'], ['리조트', 'Resort', 'リゾート'], ['클럽', 'Club', 'クラブ'], ['컨트리', 'Country', 'カントリー'], ['레이크', 'Lake', 'レイク'], ['힐스', 'Hills', 'ヒルズ'], ['밸리', 'Valley', 'バレー'], ['파크', 'Park', 'パーク'], ['대중제', 'Public', 'パブリック'], ['회원제', 'Members', 'メンバーシップ'], ['퍼블릭', 'Public', 'パブリック']];
  function romKo(t) {
    if (L === 'zh') return t;
    const i = L === 'en' ? 1 : 2;
    let o = t;
    for (const w of KO_WORD) o = o.split(w[0]).join(' ' + w[i] + ' ');
    o = o.replace(/[가-힣]+/g, (w) => cityRom(w) || w);
    // 'IbeundeilCC' → 'Ibeundeil CC', 겹친 빈칸 정리
    o = o.replace(/([^\s(])(CC|GC|C\.C)\b/g, '$1 $2').replace(/\s+([&)])/g, (m, c) => (c === '&' ? ' &' : c)).replace(/\(\s+/g, '(').replace(/\s{2,}/g, ' ').replace(/^\s+|\s+$/g, '');
    return (t.match(/^\s*/)[0]) + o + (t.match(/\s*$/)[0]);
  }
  // 대한민국 골프장 이름(카드 제목): 영어는 예약처가 준 영문 이름이 있으면 그걸 쓰고 아래 중복 줄은 숨기며, 없으면 소리대로.
  function krTitle(node) {
    const card = node.parentElement && node.parentElement.closest('#list .card.kr h4') && node.parentElement.closest('.card');
    if (!card || L === 'zh') return false;
    const sub = card.querySelector('.ja');
    const en = sub && /^[\x20-\x7e]+$/.test(sub.textContent.trim()) ? sub.textContent.trim() : '';
    if (L === 'en' && en) { node.nodeValue = en; sub.style.display = 'none'; } else node.nodeValue = romKo(node.nodeValue);
    return true;
  }
  function walk(root) {
    if (root.nodeType === 3) { const v = root.nodeValue; if (HAN.test(v) && !krTitle(root)) { const n = tr(v); if (n !== v) root.nodeValue = n; } return; }
    if (root.nodeType !== 1) return;
    if (root.matches && (root.matches('script,style,textarea') || root.closest('[translate="no"],.ja,.orig'))) return;
    for (const a of ATTR) { const v = root.getAttribute(a); if (v && HAN.test(v)) { const n = tr(v); if (n !== v) root.setAttribute(a, n); } }
    for (const c of root.childNodes) walk(c);
  }
  let obs = null;
  function start() {
    document.documentElement.lang = L === 'zh' ? 'zh-Hans' : L;
    if (L === 'ko') return;
    document.title = tr(document.title);
    walk(document.body);
    obs = new MutationObserver((ms) => {
      obs.disconnect();
      for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') walk(m.target); else if (m.type === 'attributes') walk(m.target); }
      obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  // 데이터 쪽: 일본 골프장은 일본어(영어는 영어 이름), 동남아는 영어 이름, 일본 플랜명은 원문으로 보여줍니다.
  function data(C) {
    if (L === 'ko') return C;
    for (const c of C) {
      if (c.country === 'JP') {
        const nm = L === 'en' ? c.nameEn || c.nameJa : c.nameJa;
        if (nm) { c.nameKo = c.name; c.name = nm; c.nameEn = undefined; c.nameJa = nm; }
        for (const o of c.offers || []) if (o.planJa) o.plan = o.planJa;
      } else if (c.nameEn) { c.nameKo = c.name; c.name = c.nameEn; c.nameEn = undefined; }
    }
    return C;
  }
  function picker() {
    const sel = document.createElement('select');
    sel.id = 'lang'; sel.setAttribute('aria-label', 'Language'); sel.setAttribute('translate', 'no'); sel.className = 'langsel';
    sel.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === L ? ' selected' : ''}>${v}</option>`).join('');
    sel.onchange = () => { try { localStorage.setItem('tg-lang', sel.value); } catch (e) {} location.reload(); };
    return sel;
  }
  window.TGI18N = { lang: L, tr, data, start, picker };
})();
