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
  // 일본어·중국어 주소(/ja/…, /zh/…)는 저장한 언어나 브라우저 언어보다 주소의 언어가 먼저예요.
  const PAGE = LANGS[window.TG_LANG] ? window.TG_LANG : '';
  try { L = PAGE || localStorage.getItem('tg-lang') || ''; } catch (e) { L = PAGE; }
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
    ['말레이시아', 'マレーシア', '马来西亚', 'Malaysia'], ['필리핀', 'フィリピン', '菲律宾', 'Philippines'], ['캄보디아', 'カンボジア', '柬埔寨', 'Cambodia'], ['인도네시아', 'インドネシア', '印度尼西亚', 'Indonesia'], ['라오스', 'ラオス', '老挝', 'Laos'], ['미얀마', 'ミャンマー', '缅甸', 'Myanmar'], ['중국', '中国', '中国', 'China'], ['싱가포르', 'シンガポール', '新加坡', 'Singapore'], ['골프세이버스', 'Golfsavers', 'Golfsavers', 'Golfsavers'], ['마이투어', 'Maitour', 'Maitour', 'Maitour'], ['블루투어', 'Blue Tour', 'Blue Tour', 'Blue Tour'], ['트래블라오', 'TravelLao', 'TravelLao', 'TravelLao'], ['스윙치앙마이', 'Swing Chiangmai', 'Swing Chiangmai', 'Swing Chiangmai'], ['타이골프', 'タイゴルフ', 'ThaiGolf.jp', 'ThaiGolf.jp'], ['블루망고투어', 'Blue Mango Tour', 'Blue Mango Tour', 'Blue Mango Tour'], ['투어파이브', 'Tour5', 'Tour5', 'Tour5'], ['말레이시아 골프부킹', 'マレーシアゴルフ予約', 'Malaysia Golf Booking', 'Malaysia Golf Booking'], ['북골프 베트남', 'BookGolf.vn', 'BookGolf.vn', 'BookGolf.vn'], ['골프푸켓', 'Golf Phuket', 'Golf Phuket', 'Golf Phuket'], ['푸켓골프넷', 'PhuketGolf.net', 'PhuketGolf.net', 'PhuketGolf.net'], ['캄보디아 골프딜', 'Cambodia Golf Deal', 'Cambodia Golf Deal', 'Cambodia Golf Deal'], ['푸켓골프레저', 'Phuket Golf Leisure', 'Phuket Golf Leisure', 'Phuket Golf Leisure'], ['고골프', 'GoGolf', 'GoGolf', 'GoGolf'], ['베이골프', 'BayGolf', 'BayGolf', 'BayGolf'], ['플라이트골프', 'FlightGolf', 'FlightGolf', 'FlightGolf'], ['티타임스 베트남', 'TeeTimes Vietnam', 'TeeTimes Vietnam', 'TeeTimes Vietnam'], ['골프부킹비엣남', 'GolfBooking Vietnam', 'GolfBooking Vietnam', 'GolfBooking Vietnam'], ['골프T', 'GolfT', 'GolfT', 'GolfT'], ['지역 단위 · 골프딕·바이골프·라쿠텐·골프T', 'エリア単位 · Golfdigg・BaiGolf・楽天・GolfT', '按地区 · Golfdigg・BaiGolf・乐天・GolfT', 'By area · Golfdigg, BaiGolf, Rakuten, GolfT'], ['지역 단위 · 골프세이버스', 'エリア単位 · Golfsavers', '按地区 · Golfsavers', 'By area · Golfsavers'], ['시엠립', 'シェムリアップ', '暹粒', 'Siem Reap'], ['프놈펜', 'プノンペン', '金边', 'Phnom Penh'], ['비엔티안', 'ビエンチャン', '万象', 'Vientiane'], ['양곤', 'ヤンゴン', '仰光', 'Yangon'], ['마닐라', 'マニラ', '马尼拉', 'Manila'], ['세부', 'セブ', '宿务', 'Cebu'], ['클락', 'クラーク', '克拉克', 'Clark'], ['쿠알라룸푸르', 'クアラルンプール', '吉隆坡', 'Kuala Lumpur'], ['코타키나발루', 'コタキナバル', '亚庇', 'Kota Kinabalu'], ['발리', 'バリ', '巴厘岛', 'Bali'], ['빈탄', 'ビンタン', '民丹岛', 'Bintan'], ['바탐', 'バタム', '巴淡岛', 'Batam'], ['하이난', '海南', '海南', 'Hainan'], ['광둥', '広東', '广东', 'Guangdong'],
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
    ['외 #곳', 'ほか#件', '另有#家', '+# more'], ['외 #개', 'ほか#件', '另有#个', '+# more'], ['평소보다 싼 티타임 있음', 'いつもより安い枠あり', '有比平时便宜的开球时间', 'Below-usual tee times'], ['2주 평균보다 최대 #% 저렴', '2週間平均より最大#%安い', '比近两周均价最多便宜#%', 'Up to #% below 2-week average'], ['#일 평균보다 최대 #% 저렴', '#日間平均より最大#%安い', '比近#天均价最多便宜#%', '#-day average: up to #% lower'], ['#일 평균 ₩#', '#日間平均 ₩#', '近#天均价 ₩#', '#-day avg ₩#'], ['2주 평균 ₩#', '2週間平均 ₩#', '近两周均价 ₩#', '2-week avg ₩#'], ['최근 평균보다 싸게 나온 티타임', '最近の平均より安いティータイム', '比近期均价便宜的开球时间', 'Tee times below recent average'], ['평소보다 싸게 나온 티타임', 'いつもより安いティータイム', '比平时便宜的开球时间', 'Tee times cheaper than usual'], ['평소보다 싸거나 가격이 낮은 티타임', 'いつもより安い・料金が低いティータイム', '比平时便宜或价格较低的开球时间', 'Below-usual or low-priced tee times'], ['가격이 낮은 티타임', '料金が低いティータイム', '价格较低的开球时间', 'Low-priced tee times'], ['평소보다 싼 곳과 인기 골프장', 'いつもより安いコースと人気コース', '比平时便宜的球场与热门球场', 'Below-usual deals and popular courses'], ['지금 예약할 수 있는 인기 골프장', '今予約できる人気コース', '现在可预订的热门球场', 'Popular courses you can book now'],
    ['티타임 #개', 'ティータイム #件', '开球时间 #个', '# tee times'], ['플랜 #개', 'プラン #件', '套餐 #个', '# plans'], ['접기', '閉じる', '收起', 'Close'], ['실시간', 'リアルタイム', '实时', 'Live'], ['셀프 플레이 (노캐디)', 'セルフプレー（キャディなし）', '自助打球（无球童）', 'Self play (no caddie)'], ['#인 단독', '#名・単独プレー', '#人・单独成组', '# players · private group'], ['#인 조인', '#名・組み合わせ', '#人・拼组', '# players · joined with others'], ['단독', '単独', '单独', 'Private'], ['조인', '組み合わせ', '拼组', 'Joined'],
    ['리뷰 #', 'レビュー #', '评价 #', '# reviews'], ['티고다 평점', 'ティゴダ評価', 'Teegoda 评分', 'Teegoda score'], ['티고다 평점 #', 'ティゴダ評価 #', 'Teegoda 评分 #', 'Teegoda score #'], ['#곳 종합', '#サイト総合', '综合#家', '# sites combined'], ['평점 출처', '評価の出典', '评分来源', 'Rating sources'], ['평점 #', '評価 #', '评分 #', 'Rating #'], ['없음', 'なし', '无', 'None'], ['대중제', 'パブリック', '公众球场', 'Public'],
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
    ['가격 비교', '料金比較', '价格比较', 'Compare prices'], ['평점·후기', '評価・レビュー', '评分・评价', 'Ratings & reviews'], ['마우이', 'マウイ島', '毛伊岛', 'Maui'], ['카우아이', 'カウアイ島', '考艾岛', 'Kauai'],
    ['이용객 리뷰 #개', '利用者レビュー#件', '用户评价#条', '# player reviews'], ['비중 #%', '比重#%', '占比#%', '#% weight'], ['예약처 #곳', '予約サイト#件', '#个预订网站', '# booking sites'],
    ['# 티타임 ₩# 예약처 #곳 중 가장 싸고, 가장 비싼 곳보다 ₩# 아껴요.', '#のティータイム ₩#。#サイト中で最安、最高値より₩#お得です。', '#开球 ₩#，是#个网站中最便宜的，比最贵的省₩#。', '# tee time at ₩#: cheapest of # sites, ₩# less than the priciest.'],
    ['에서 플랜 #개를 읽었어요. 최저가는 ¥#', 'でプラン#件を取得しました。最安値は¥#', '读取了#个套餐。最低价¥#', ': # plans read. Lowest ¥#'], ['에서 티타임 #개를 읽었어요. 최저가는 # 티타임 ฿#', 'でティータイム#件を取得しました。最安値は#の฿#', '读取了#个开球时间。最低价为#的฿#', ': # tee times read. Lowest: # at ฿#'],
    ['티고다 크루의 그린 읽기 · 공이 홀컵에서 멀수록 비싼 예약처예요', 'ティゴダクルーのグリーンリーディング・ボールがカップから遠いほど高い予約サイトです', 'Teegoda小队读果岭・球离洞越远，网站越贵', 'Teegoda crew’s green read: the farther from the cup, the pricier the site'],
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
    ['#인 그린피 · 캐디·카트 확인필요', '1人グリーンフィー・キャディ・カート要確認', '每人果岭费・球童球车待确认', 'Green fee per player · caddie & cart unconfirmed'], ['#인 그린피', '1人グリーンフィー', '每人果岭费', 'Green fee per player'], ['캐디·카트 확인필요', 'キャディ・カート要確認', '球童球车待确认', 'caddie & cart unconfirmed'], ['캐디·카트 별도', 'キャディ・カート別', '球童球车另计', 'Caddie & cart extra'], ['그린피만', 'グリーンフィーのみ', '仅果岭费', 'Green fee only'], ['그린피 포함', 'グリーンフィー込み', '含果岭费', 'Green fee incl.'], ['캐디 별도', 'キャディ別', '球童另计', 'Caddie extra'], ['카트 별도', 'カート別', '球车另计', 'Cart extra'], ['캐디 확인필요', 'キャディ要確認', '球童待确认', 'Caddie unconfirmed'], ['카트 확인필요', 'カート要確認', '球车待确认', 'Cart unconfirmed'], ['#인 기준', '1人あたり', '每人', 'Per player'], ['캐디·카트 확인필요(최저가 비교 제외)', 'キャディ・カート要確認（最安比較から除外）', '球童球车待确认（不参与最低价比较）', 'caddie & cart unconfirmed (not in lowest-price compare)'], ['그린피만', 'グリーンフィーのみ', '仅果岭费', 'Green fee only'], ['노캐디 셀프라운드', 'ノーキャディ・セルフプレー', '无球童自助打球', 'No caddie (self-play)'], ['노캐디 셀프라운드 #인', '1人・ノーキャディ セルフプレー', '每人・无球童自助打球', 'Per player · no caddie (self-play)'], ['노캐디 셀프라운드 #인 최종 금액', '1人・ノーキャディ セルフプレー', '每人・无球童自助打球', 'Per player · no caddie (self-play)'], ['캐디 선택', 'キャディ任意', '球童可选', 'Caddie optional'], ['캐디피 별도', 'キャディ代別', '球童费另计', 'Caddie fee extra'], ['캐디·카트 모두 포함 #인', '1人・キャディ・カート込み', '每人・含球童球车', 'Per player · caddie & cart incl.'], ['캐디·카트 모두 포함', 'キャディ・カート込み', '含球童球车', 'Caddie & cart incl.'], ['기준 다름(최저가 비교 제외)', '基準が異なる（最安比較から除外）', '标准不同（不参与最低价比较）', 'different basis (not in lowest-price compare)'], ['이 예약처 가격은 그린피만이고 캐디·카트 포함 여부는 확인필요예요. 예약 페이지에서 꼭 확인해 주세요. 그래서 최저가 비교에서 뺐어요.', 'この予約サイトの価格はグリーンフィーのみで、キャディ・カートの有無は要確認です。予約ページで必ずご確認ください。そのため最安比較から除外しています。', '该预订网站的价格仅为果岭费，是否含球童球车待确认。请务必在预订页面确认。因此未参与最低价比较。', 'This site\'s price is the green fee only; whether caddie & cart are included is unconfirmed. Please check on the booking page. It is left out of the lowest-price comparison.'], ['캐디·카트를 더한 #인 금액이에요(캐디 팁 별도). 예약처가 캐디·카트 포함 여부를 알려주지 않은 칸은 \'그린피만 · 확인필요\'로 표시했어요. 칸을 누르면 그 날짜 예약처 페이지로 가요.', 'キャディ・カート代を含む1人料金です（キャディチップ別）。予約サイトがキャディ・カートの有無を示していない枠は「グリーンフィーのみ・要確認」と表示しています。枠を押すとその日の予約ページへ移動します。', '为含球童球车的每人金额（球童小费另计）。预订网站未说明是否含球童球车的格子标为“仅果岭费・待确认”。点击格子前往当日的预订页面。', 'Per-player price with caddie & cart added (caddie tip extra). Cells where the site doesn\'t say whether caddie & cart are included show \'Green fee only · unconfirmed\'. Tap a cell to open that date\'s booking page.'],
    // 동남아 캐디·카트
    ['그린피 ฿#', 'グリーンフィー ฿#', '果岭费 ฿#', 'Green fee ฿#'], ['그린피 ₫#', 'グリーンフィー ₫#', '果岭费 ₫#', 'Green fee ₫#'], ['캐디피 ฿#', 'キャディ代 ฿#', '球童费 ฿#', 'Caddie ฿#'], ['캐디피 ₫#', 'キャディ代 ₫#', '球童费 ₫#', 'Caddie ₫#'],
    ['카트 ฿#(#인 #대)', 'カート ฿#（1人1台）', '球车 ฿#（每人1辆）', 'Cart ฿# (1 per player)'], ['카트 ฿#(#인 #대, 선택)', 'カート ฿#（1人1台・任意）', '球车 ฿#（每人1辆，可选）', 'Cart ฿# (1 per player, optional)'],
    ['카트 ₫#(#인 #대)', 'カート ₫#（1人1台）', '球车 ₫#（每人1辆）', 'Cart ₫# (1 per player)'], ['카트 ₫#(#인 #대, 선택)', 'カート ₫#（1人1台・任意）', '球车 ₫#（每人1辆，可选）', 'Cart ₫# (1 per player, optional)'],
    ['걸어서 치면 ₩#', '徒歩なら ₩#', '步行打球 ₩#', 'Walking ₩#'], ['걸어서 치면 ฿#', '徒歩なら ฿#', '步行打球 ฿#', 'Walking ฿#'], ['걸어서 치면 ₫#', '徒歩なら ₫#', '步行打球 ₫#', 'Walking ₫#'],
    ['1인 최종 금액', '1人お支払い額', '每人最终金额', 'Final price per player'], ['캐디 포함', 'キャディ込み', '含球童', 'Caddie included'], ['카트 포함', 'カート込み', '含球车', 'Cart included'], ['캐디 선택(별도)', 'キャディ任意(別料金)', '球童可选(另计)', 'Caddie optional (extra)'], ['카트 선택(별도)', 'カート任意(別料金)', '球车可选(另计)', 'Cart optional (extra)'], ['카트비 현장 별도', 'カート代は現地払い', '球车费现场另付', 'Cart paid on site'],  ['카트 현장 별도', 'カート代は現地払い', '球车费现场另付', 'Cart paid on site'], ['캐디 없음', 'キャディなし', '无球童', 'No caddie'], ['카트 없음', 'カートなし', '无球车', 'No cart'],
    ['#개 지역', '#エリア', '#个地区', '# areas'], ['#곳', '#件', '#家', '#'], ['#개', '#件', '#个', '#'],
    ['§주말', '週末', '周末', 'weekend'], ['§평일', '平日', '工作日', 'weekday'], ['§공휴일', '祝日', '节假日', 'holiday'], ['야간', '夜間', '夜场', 'Night'], ['트와일라잇', 'トワイライト', '黄昏', 'Twilight'], ['실제 수집 데이터', '実際の取得データ', '实际采集数据', 'Collected data'], ['수집 §T 기준', '§T 時点', '§T 采集', 'as of §T'],
    ['가격·사진 출처', '価格・写真の出典', '价格・图片来源', 'Prices & photos'], ['가격 출처', '価格の出典', '价格来源', 'Prices'], ['$#부터', '$#から', '$#起', 'from $#'], ['¥#부터', '¥#から', '¥#起', 'from ¥#'], ['₩#부터', '₩#から', '₩#起', 'from ₩#'],
    ['티스캐너', 'TeeScanner', 'TeeScanner', 'TeeScanner'], ['골팡', 'Golfpang', 'Golfpang', 'Golfpang'], ['그린라이트', 'Greenlight', 'Greenlight', 'Greenlight'], ['이츠골프', 'ItsGolf', 'ItsGolf', 'ItsGolf'], ['티업', 'Teeup', 'Teeup', 'Teeup'], ['골프락', 'Golfrock', 'Golfrock', 'Golfrock'],
    ['그린라이트 양도', 'Greenlight 譲渡', 'Greenlight 转让', 'Greenlight transfer'], ['카카오골프', 'Kakao Golf', 'Kakao Golf', 'Kakao Golf'], ['골프몬', 'Golfmon', 'Golfmon', 'Golfmon'], ['골프랜드', 'Golfland', 'Golfland', 'Golfland'], ['골프랜드 양도', 'Golfland 譲渡', 'Golfland 转让', 'Golfland transfer'], ['골프랜드 조인', 'Golfland ジョイン', 'Golfland 拼组', 'Golfland join'],
    ['골팡 조인', 'Golfpang ジョイン', 'Golfpang 拼组', 'Golfpang join'], ['이츠골프 조인', 'ItsGolf ジョイン', 'ItsGolf 拼组', 'ItsGolf join'], ['골페이스', 'Golface', 'Golface', 'Golface'], ['골프부킹', 'Golfbooking', 'Golfbooking', 'Golfbooking'], ['자란골프', 'じゃらんゴルフ', 'Jalan Golf', 'Jalan Golf'],
    ['하루', '1日', '单日', '1 day'], ['기간', '期間', '期间', 'Range'], ['점심 포함 플랜', '昼食付きプラン', '含午餐套餐', 'Lunch included plan'], ['🍱 점심 포함 플랜', '🍱 昼食付きプラン', '🍱 含午餐套餐', '🍱 Lunch included plan'],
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
    // 2026-12-22 외국어 화면 점검에서 빠져 있던 문구
    ['티고다 소개', 'ティゴダについて', '关于Teegoda', 'About Teegoda'],
    ['개인정보 처리방침', 'プライバシーポリシー', '隐私政策', 'Privacy policy'],
    ['날짜 고르는 방식', '日付の選び方', '日期选择方式', 'How to pick dates'],
    ['완료', '完了', '完成', 'Done'],
    ['시작일을 골라 주세요', '開始日を選んでください', '请选择开始日期', 'Pick a start date'],
    ['§D ~ 끝날을 골라 주세요', '§D ~ 終了日を選んでください', '§D ~ 请选择结束日期', '§D ~ pick an end date'],
    ['#/#(#) ~ 끝날을 골라 주세요', '#/#(#) ~ 終了日を選んでください', '#/#(#) ~ 请选择结束日期', '#/#(#) ~ pick an end date'],
    ['시작일부터 최대 #일까지 고를 수 있어요', '開始日から最大#日間まで選べます', '从开始日期起最多可选#天', 'Up to # days from the start date'],
    ['최대 #일 기간의 날짜별 가격을 한 표로 비교해요', '最大#日間の日別料金を1つの表で比較します', '用一张表比较最多#天的每日价格', 'Compare daily prices for up to # days in one table'],
    ['다른 날짜를 누르면 새로 고릅니다', '別の日付を押すと選び直せます', '点击其他日期可重新选择', 'Tap another date to start over'],
    ['초록 점이 있는 날짜에 수집된 가격이 있어요', '緑の点がある日付に価格データがあります', '有绿点的日期有价格数据', 'Dates with a green dot have prices'],
    ['한 달 넘게 남은 날짜는 일주일에 한 번 새로 받아요', '1か月以上先の日付は週1回更新します', '一个月以后的日期每周更新一次', 'Dates more than a month away are refreshed weekly'],
    ['§D ~ §D', '§D ~ §D', '§D ~ §D', '§D ~ §D'],
    ['#일', '#日間', '#天', '# days'],
    ['#일 비교', '#日間を比較', '比较#天', '# days compared'],
    ['#/#일 가능', '#/#日 予約可', '#/#天可订', '# of # days available'],
    ['기간 최저', '期間最安', '期间最低', 'Lowest in range'],
    ['날짜', '日付', '日期', 'Date'],
    ['날짜별 최저', '日別最安', '每日最低', 'Lowest per day'],
    ['플랜 (#개)', 'プラン（#件）', '套餐（#个）', 'Plans (#)'],
    ['예약처 (#개)', '予約サイト（#件）', '预订网站（#个）', 'Booking sites (#)'],
    ['예약처 #개 날짜별 보기', '予約サイト#件を日別に見る', '按日期查看#个预订网站', '# sites by date'],
    ['플랜 #개 날짜별 보기', 'プラン#件を日別に見る', '按日期查看#个套餐', '# plans by date'],
    ['조회 중', '確認中', '查询中', 'Checking'],
    ['확인 불가', '確認不可', '无法确认', 'Unavailable'],
    ['기간 조회 중 #/#일', '期間を確認中 #/#日', '正在查询 #/#天', 'Checking # of # days'],
    ['기간의 날짜별 가격을 불러오는 중이에요', '期間の日別料金を読み込んでいます', '正在加载各日期的价格', 'Loading daily prices for this range'],
    ['예약 페이지로', '予約ページへ', '前往预订页面', 'go to booking page'],
    ['9홀 하프 · 최저가 제외', '9ホールハーフ・最安対象外', '9洞・不计入最低价', '9 holes · not in lowest price'],
    ['9홀 하프만', '9ホールハーフのみ', '仅9洞', '9 holes only'],
    ['#홀 코스', '#ホールコース', '#洞球场', '#-hole course'],
    ['##홀 가격 확인 필요', '##ホール料金か要確認', '需确认是否为##洞价格', 'Check if ##-hole price'],
    ['#홀 코스 · ##홀 가격인지 미확인 · 최저가 비교 제외', '#ホールコース・##ホール料金か未確認・最安比較対象外', '#洞球场・未确认是否为##洞价格・不参与最低价比较', '#-hole course · ##-hole price unconfirmed · not in lowest-price comparison'],
    ['늦은 티타임만', '遅いティータイムのみ', '仅晚开球时间', 'Late tee times only'],
    ['해 지기 전 ##홀 확인 필요 · 최저가 비교 제외', '日没前の##ホール要確認・最安比較対象外', '需确认日落前能否打完##洞・不参与最低价比较', 'Check ## holes before sunset · not in lowest-price comparison'],
    ['##홀 확인 필요', '##ホール要確認', '需确认##洞', 'Check ## holes'],
    ['9홀 하프', '9ホールハーフ', '9洞', '9 holes'],
    ['9홀 하프 · 최저가 비교 제외', '9ホールハーフ・最安比較対象外', '9洞・不参与最低价比较', '9 holes · not in lowest-price comparison'],
    ['숙박객 전용', '宿泊者限定', '仅限住客', 'Resort guests only'],
    ['리조트 숙박객 전용 · 최저가 비교 제외', 'リゾート宿泊者限定・最安比較対象外', '仅限度假村住客・不参与最低价比较', 'Resort guests only · not in lowest-price comparison'],
    ['수수료 별도', '手数料別', '手续费另计', 'Fee extra'],
    ['평점·영상 후기', '評価・動画レビュー', '评分·视频评价', 'Ratings & videos'],
    ['18홀 가격 확인 필요', '18ホールの料金か要確認', '是否为18洞价格待确认', '18-hole price to confirm'],
    ['다른 예약처보다 많이 낮아 예약 때 금액 확인(최저가 비교 제외)', '他の予約サイトよりかなり安いため予約時に要確認（最安比較対象外）', '比其他预订网站低很多，预订时请确认金额（不参与最低价比较）', 'Much lower than other sites, check when booking (not in lowest-price comparison)'],
    ['서비스 수수료 별도(최저가 비교 제외)', 'サービス手数料別（最安比較対象外）', '服务费另计（不参与最低价比较）', 'Service fee extra (not in lowest-price comparison)'],
    ['기준 다름(최저가 비교 제외)', '基準が異なる（最安比較対象外）', '标准不同（不参与最低价比较）', 'Different basis (not in lowest-price comparison)'],
    ['캐디', 'キャディ', '球童', 'Caddie'],
    ['카트', 'カート', '球车', 'Cart'],
    ['캐디피', 'キャディフィー', '球童费', 'Caddie fee'],
    ['카트비', 'カート代', '球车费', 'Cart fee'],
    ['그린피', 'グリーンフィー', '果岭费', 'Green fee'],
    ['걸어서 치면', '歩きなら', '步行打球', 'Walking'],
    ['캐디 선택', 'キャディ任意', '球童可选', 'Caddie optional'],
    ['카트 선택', 'カート任意', '球车可选', 'Cart optional'],
    ['캐디피 별도', 'キャディフィー別', '球童费另计', 'Caddie fee extra'],
    ['카트 현장 별도', 'カート現地払い', '球车现场另付', 'Cart paid on site'],
    ['카트 없음', 'カートなし', '无球车', 'No cart'],
    ['캐디 포함', 'キャディ込み', '含球童', 'Caddie incl.'],
    ['카트 포함', 'カート込み', '含球车', 'Cart incl.'],
    ['잔여 #팀', '残り#組', '剩#组', '# groups left'],
    ['#:#~#:# 중 배정', '#:#〜#:#の間で決定', '#:#–#:#之间安排', 'Assigned #:#–#:#'],
    ['시간', '時間', '时间', 'Time'],
    ['(추정)', '（推定）', '（估算）', '(estimate)'],
    ['평소 교통을 더해 추정한 시간이라 실제와 다를 수 있어요', '普段の交通量を加えた推定時間のため、実際とは異なる場合があります', '此为加入平时路况后的估算时间，可能与实际不同', 'Estimated with typical traffic; actual time may vary'],
    ['시간 자유', '時間自由', '时间自由', 'Any time'],
    ['자유 · 예약 페이지에서 티오프 시각 선택', '自由・予約ページでティーオフ時刻を選択', '自由・在预订页面选择开球时间', 'any · pick the tee-off time on the booking page'],
    ['자유', '自由', '自由', 'any'],
    ['예약 페이지에서 티오프 시각 선택', '予約ページでティーオフ時刻を選択', '在预订页面选择开球时间', 'pick the tee-off time on the booking page'],
    ['전체 보기', 'すべて見る', '查看全部', 'See all'],
    ['예약·양도·조인', '予約・譲渡・合流', '预订・转让・拼组', 'Bookings, transfers & joins'],
    ['상품 #개', '商品 #件', '#个产品', '# products'],
    ['단체 예약', '団体予約', '团体预订', 'Group booking'],
    ['단체', '団体', '团体', 'Group'],
    ['4인 1팀', '4人1組', '4人1组', 'Group of 4'],
    ['#인 조인', '#人合流', '#人拼组', '#-player join'],
    ['이하', '以下', '以下', 'or less'],
    ['점심', '昼食', '午餐', 'Lunch'],
    ['라쿠텐', '楽天', '乐天', 'Rakuten'],
    ['아코디아', 'アコーディア', 'Accordia', 'Accordia'],
    ['골프장 공식 홈페이지', 'ゴルフ場公式サイト', '球场官网', 'the course’s official site'],
    ['골프장 공식 홈페이지로 이동합니다', 'ゴルフ場公式サイトへ移動します', '即将前往球场官网', 'Going to the course’s official site'],
    ['외부 사이트로 이동합니다', '外部サイトへ移動します', '即将前往外部网站', 'Going to an external site'],
    ['이동한 사이트', '移動先のサイト', '所前往的网站', 'the site you are going to'],
    ['카카오골프예약', 'カカオゴルフ予約', 'Kakao Golf', 'Kakao Golf'],
    ['참고 이미지', '参考画像', '参考图片', 'Illustrative photo'],
    ['비중', '比重', '权重', 'weight'],
    ['파3 코스', 'パー3コース', '三杆洞球场', 'Par-3 course'],
    ['강북/경춘', 'ソウル北部・京春', '首尔以北・京春', 'North of Seoul · Gyeongchun'],
    ['한강이남', '漢江以南', '汉江以南', 'South of the Han River'],
    ['원주/영동', '原州・嶺東', '原州・岭东', 'Wonju · Yeongdong'],
    ['충청', '忠清', '忠清', 'Chungcheong'],
    ['영남', '嶺南', '岭南', 'Yeongnam'],
    ['호남', '湖南', '湖南', 'Honam'],
    ['남아프리카공화국', '南アフリカ', '南非', 'South Africa'],
    ['모로코', 'モロッコ', '摩洛哥', 'Morocco'],
    ['사우디아라비아', 'サウジアラビア', '沙特阿拉伯', 'Saudi Arabia'],
    // 검색 결과 메모·취소 규정
    ['이 시간 범위 안에서 티오프', 'この時間帯内でティーオフ', '在此时段内开球', 'tee off within this window'],
    ['그린피·캐디피·카트(#인 #대)', 'グリーンフィー・キャディ・カート（#人#台）', '果岭费・球童费・球车（#人#辆）', 'Green fee, caddie & cart (# player, # cart)'],
    ['외국인 요금', '外国人料金', '外国人价格', 'Foreign visitor rate'],
    ['사전 결제', '事前決済', '提前付款', 'Prepaid'],
    ['현장 결제', '現地払い', '现场付款', 'Pay on site'],
    ['현장결제', '現地払い', '现场付款', 'Pay on site'],
    ['선결제', '事前決済', '提前付款', 'Prepaid'],
    ['보증금', 'デポジット', '押金', 'Deposit'],
    ['#인 예약 기준', '#人予約時の料金', '按#人预订计价', 'Price for a group of #'],
    ['#인 예약은 #인 #원', '#人予約は#人#ウォン', '#人预订每#人#韩元', 'For # players: per # person KRW #'],
    ['#인 예약은 #인 #엔', '#人予約は#人#円', '#人预订每#人#日元', 'For # players: per # person JPY #'],
    ['숙소 왕복 단독 차량 포함', '宿泊先との往復専用車込み', '含住处往返专车', 'Private round-trip transfer included'],
    ['카트 없는 골프장', 'カートのないゴルフ場', '无球车球场', 'No carts at this course'],
    ['캐디피 #페소 현장 별도', 'キャディフィー#ペソは現地払い', '球童费#比索现场另付', 'Caddie fee PHP # paid on site'],
    ['캐디피 약 #페소 현장 별도', 'キャディフィー約#ペソは現地払い', '球童费约#比索现场另付', 'Caddie fee about PHP # paid on site'],
    ['카트비 #대 #페소 현장 별도', 'カート#台#ペソは現地払い', '球车#辆#比索现场另付', '# cart PHP #, paid on site'],
    ['카트비 #대 약 #페소 현장 별도', 'カート#台約#ペソは現地払い', '球车#辆约#比索现场另付', '# cart about PHP #, paid on site'],
    ['카트비 #대 #~#페소 현장 별도', 'カート#台#~#ペソは現地払い', '球车#辆#~#比索现场另付', '# cart PHP #-#, paid on site'],
    ['캐디피·카트비 현장 별도', 'キャディフィー・カート代は現地払い', '球童费、球车费现场另付', 'Caddie and cart fees paid on site'],
    ['기사 수고비·식대 현장 별도', '運転手へのチップ・食事代は現地払い', '司机小费、餐费现场另付', 'Driver tip and meal paid on site'],
    ['홀수 인원은 카트 추가 요금', '奇数人数はカート追加料金あり', '单数人数加收球车费', 'Odd-numbered groups pay extra for the cart'],
    ['#홀을 두 번 도는 #홀', '#ホールを2周する#ホール', '#洞打两圈共#洞', '# holes played twice (# in total)'],
    ['핸디캡 증명서 필요', 'ハンディキャップ証明書が必要', '需差点证明', 'Handicap certificate required'],
    ['카트비 ฿#', 'カート代 ฿#', '球车费 ฿#', 'Cart fee ฿#'],
    ['예약 요청 후 확정', '予約リクエスト後に確定', '提交预订后确认', 'Confirmed after request'],
    ['#월 요금표 기준', '#月の料金表による', '按#月价目表', 'Based on month # price list'],
    ['#시간 안에 확정', '#時間以内に確定', '#小时内确认', 'Confirmed within # hours'],
    ['#:#~#:# 중 희망 시간 요청', '#:#~#:# の希望時間をリクエスト', '#:#~#:# 之间申请希望时间', 'Request a time between #:# and #:#'],
    ['희망 시간 요청', '希望時間をリクエスト', '申请希望时间', 'Request your preferred time'],
    ['희망 시간 요청 후 확정', '希望時間のリクエスト後に確定', '申请希望时间后确认', 'Confirmed after you request a time'],
    ['추가금 #동 안내가 있음(조건은 예약 때 확인)', '追加料金 #ドンの案内あり（条件は予約時に確認）', '有#越南盾附加费说明（条件请在预订时确认）', 'Surcharge of VND # listed (ask for conditions when booking)'],
    ['캐디피 포함 여부 미확인', 'キャディフィー込みか未確認', '是否含球童费未确认', 'Caddie fee inclusion not confirmed'],
    ['캐디·카트 포함 여부 미확인', 'キャディ・カート込みか未確認', '是否含球童、球车未确认', 'Caddie and cart inclusion not confirmed'],
    ['카트를 혼자 타면 #동 추가', 'カートに1人で乗ると#ドン追加', '单人用车加收#越南盾', 'VND # extra for a single cart'],
    ['해외 예약·송금 수수료 별도', '海外予約・送金手数料は別', '海外预订、汇款手续费另计', 'Overseas booking and transfer fees extra'],
    ['캐디 선택 RM#', 'キャディ任意 RM#', '球童可选 RM#', 'Optional caddie RM#'],
    ['캐디 선택 S$#', 'キャディ任意 S$#', '球童可选 S$#', 'Optional caddie S$#'],
    ['캐디피 RM#', 'キャディフィー RM#', '球童费 RM#', 'Caddie fee RM#'],
    ['홀수 인원은 카트비 RM# 추가', '奇数人数はカート代 RM#追加', '单数人数加收球车费 RM#', 'Odd-numbered groups pay RM# extra for the cart'],
    ['홀수 인원은 카트비 Rp# 추가', '奇数人数はカート代 Rp#追加', '单数人数加收球车费 Rp#', 'Odd-numbered groups pay Rp# extra for the cart'],
    ['#:# 이전 티오프', '#:# 以前にティーオフ', '#:# 前开球', 'Tee off before #:#'],
    ['한국인 요금', '韓国人料金', '韩国人价格', 'Korean guest rate'],
    ['바우처에 따라 금액이 달라짐', 'バウチャーにより金額が変動', '金额因兑换券而异', 'Price depends on the voucher'],
    ['#일 전까지 예약', '#日前までに予約', '需提前#天预订', 'Book at least # days ahead'],
    ['금액 확인 필요', '料金要確認', '金额待确认', 'check price'],
    ['캐디·카트 확인 필요', 'キャディ・カート要確認', '球童球车待确认', 'check caddie & cart'],
    ['요청 예약', 'リクエスト予約', '申请预订', 'On request'],
    ['리퀘스트 예약', 'リクエスト予約', '申请预订', 'On request'],
    ['전화 예약', '電話予約', '电话预订', 'Phone booking'],
    ['일반캐디', '一般キャディ', '普通球童', 'Regular caddie'],
    ['#명 모집', '#名募集', '招募#人', '# wanted'],
    ['#인 필수', '#人必須', '须满#人', '# players required'],
    ['#인 보장 있음', '#人プレー保証あり', '保证#人成行', '#-player play guaranteed'],
    ['#인 보장 없음', '#人プレー保証なし', '不保证#人成行', '#-player play not guaranteed'],
    ['#인 이상', '#人以上', '#人以上', '#+ players'],
    ['#인 가능', '#人可', '可#人', '# players OK'],
    ['#인 #카트', '#人#カート', '#人#球车', '# player, # cart'],
    ['#명 접수', '#名受付', '受理#人', '# players'],
    ['#명 이상 접수', '#名以上受付', '受理#人以上', '#+ players'],
    ['무관', '不問', '不限', 'Any'],
    ['남녀무관', '男女不問', '男女不限', 'Any gender'],
    ['임박', '直前', '临近', 'Last minute'],
    ['특가', '特価', '特价', 'Special'],
    ['실시간', 'リアルタイム', '实时', 'Live'],
    ['노캐디', 'ノーキャディ', '无球童', 'No caddie'],
    ['부부커플', '夫婦・カップル', '夫妻・情侣', 'Couples'],
    ['부부/커플', '夫婦・カップル', '夫妻・情侣', 'Couples'],
    ['식사 포함', '食事付き', '含餐', 'Meal incl.'],
    ['픽업 없음', '送迎なし', '无接送', 'No pickup'],
    ['합승 픽업 포함', '相乗り送迎付き', '含拼车接送', 'Shared pickup incl.'],
    ['비고 필독', '備考必読', '请务必阅读备注', 'Read the notes'],
    ['전일', '終日', '全天', 'All day'],
    ['퍼블릭', 'パブリック', '公众球场', 'Public'],
    ['서비스 수수료 별도(금액 확인 중)', 'サービス手数料別（金額確認中）', '服务费另计（金额确认中）', 'Service fee extra (amount being checked)'],
    ['최저가 비교 제외', '最安比較対象外', '不参与最低价比较', 'Not in lowest-price comparison'],
    ['서비스 수수료 #인 KRW # 포함', 'サービス手数料 #人 KRW # 込み', '含服务费 每#人 KRW #', 'Service fee incl. (# player, KRW #)'],
    ['엔화 결제 ¥# (환산가)', '円決済 ¥#（換算額）', '日元付款 ¥#（换算价）', 'Paid in yen ¥# (converted)'],
    ['취소료 있음 (원문 확인)', 'キャンセル料あり（原文を確認）', '有取消费（请看原文）', 'Cancellation fee applies (see original)'],
    ['취소료 있음', 'キャンセル料あり', '有取消费', 'Cancellation fee'],
    ['취소료 없음', 'キャンセル料なし', '无取消费', 'No cancellation fee'],
    ['플레이일 #일 전부터 #인당 #엔', 'プレー日の#日前から1人#円', '打球日前#天起每人#日元', 'from # days before play, ¥# per player'],
    ['플레이일 #일 전부터 #엔', 'プレー日の#日前から#円', '打球日前#天起#日元', 'from # days before play, ¥#'],
    ['플레이일 #일 전부터 (금액은 원문 확인)', 'プレー日の#日前から（金額は原文を確認）', '打球日前#天起（金额请看原文）', 'from # days before play (see original for amount)'],
    ['당일 취소 시 (금액은 원문 확인)', '当日キャンセル時（金額は原文を確認）', '当天取消时（金额请看原文）', 'on same-day cancellation (see original for amount)'],
    ['당일 취소 시 #엔', '当日キャンセル時#円', '当天取消时#日元', '¥# on same-day cancellation'],
    ['당일 취소 시 #인당 #엔', '当日キャンセル時1人#円', '当天取消时每人#日元', '¥# per player on same-day cancellation'],
    ['취소 규정 원문 보기', 'キャンセル規定の原文を見る', '查看取消规定原文', 'See original cancellation policy'],
    // 상세 화면
    ['이용객 리뷰', '利用者レビュー', '用户评价', 'Player reviews'],
    ['리뷰 수 비공개', 'レビュー数非公開', '评价数未公开', 'review count hidden'],
    ['예약처 리뷰', '予約サイトのレビュー', '预订网站评价', 'Booking-site reviews'],
    ['각 예약처에 이용객이 남긴 5점 평점을 모았어요. 예약처마다 점수를 후하게·짜게 주는 습관이 달라서 그 차이를 맞춘 뒤, 리뷰가 많은 곳일수록 크게 반영해 10점으로 바꿨어요. 리뷰가 적으면 티고다 평점은 숨기고 출처만 보여드려요. 구글·트립어드바이저 평점은 약관상 섞지 않아요.', '各予約サイトに利用者が残した5点満点の評価を集めました。サイトごとの採点の甘辛を補正し、レビューが多いほど重みを大きくして10点満点に換算しています。レビューが少ない場合はティゴダ評価を出さず、出典のみ表示します。GoogleとTripadvisorの評価は規約上混ぜていません。', '我们汇总了用户在各预订网站留下的5分制评分，修正各网站打分偏高偏低的差异，并按评价数量加权换算为10分制。评价较少时不显示Teegoda评分，只显示来源。按条款不混入Google和Tripadvisor评分。', 'We gather the 5-point ratings players leave on each booking site, adjust for sites that score high or low, weight them by number of reviews and convert to a 10-point score. With few reviews we hide the Teegoda score and show sources only. Google and Tripadvisor ratings are not mixed in, per their terms.'],
    ['영상·블로그 후기를 찾고 있어요', '動画・ブログのレビューを探しています', '正在查找视频和博客评价', 'Looking for video and blog reviews'],
    ['아직 모은 평점·후기가 없어요', 'まだ評価・レビューがありません', '暂无评分和评价', 'No ratings or reviews yet'],
    ['영상 후기', '動画レビュー', '视频评价', 'Video reviews'],
    ['블로그 후기', 'ブログレビュー', '博客评价', 'Blog reviews'],
    ['블로그·카페 후기', 'ブログ・カフェのレビュー', '博客・社区评价', 'Blog & forum reviews'],
    ['다음 검색', 'Daum検索', 'Daum搜索', 'Daum Search'],
    ['다음에서 더 보기 ›', 'Daumでもっと見る ›', '在Daum查看更多 ›', 'More on Daum ›'],
    ['네이버 블로그', 'NAVERブログ', 'NAVER博客', 'Naver Blog'],
    ['네이버 블로그에서 더 보기 ›', 'NAVERブログでもっと見る ›', '在NAVER博客查看更多 ›', 'More on Naver Blog ›'],
    ['검색 결과 제공 Daum', '検索結果提供 Daum', '搜索结果由Daum提供', 'Search results by Daum'],
    ['검색 결과 제공 NAVER', '検索結果提供 NAVER', '搜索结果由NAVER提供', 'Search results by NAVER'],
    ['2인승 카트', '2人乗りカート', '2人球车', '2-seat cart'],
    ['4·5인승 카트', '4・5人乗りカート', '4・5人球车', '4–5-seat cart'],
    ['전동 카트', '電動カート', '电动球车', 'Electric cart'],
    ['수동 카트', '手引きカート', '手推球车', 'Pull cart'],
    ['✓ 2인승 카트', '✓ 2人乗りカート', '✓ 2人球车', '✓ 2-seat cart'],
    ['✓ 4·5인승 카트', '✓ 4・5人乗りカート', '✓ 4・5人球车', '✓ 4–5-seat cart'],
    ['✓ 전동 카트', '✓ 電動カート', '✓ 电动球车', '✓ Electric cart'],
    ['✓ 수동 카트', '✓ 手引きカート', '✓ 手推球车', '✓ Pull cart'],
    ['✓ 카트', '✓ カート', '✓ 球车', '✓ Cart'],
    ['특가 플랜', '特価プラン', '特价套餐', 'Special-price plan'],
    ['취소 대기', 'キャンセル待ち', '候补', 'Waitlist'],
    ['남은 예약 #팀', '残り#組', '剩#组', '# groups left'],
    ['기간 한정', '期間限定', '限时', 'Limited period'],
    ['9홀 하프 · 최저가 비교 제외', '9ホールハーフ・最安比較対象外', '9洞・不参与最低价比较', '9 holes · not in lowest-price comparison'],
    ['#라운드', '#ラウンド', '#轮', '# round'],
    ['#.5라운드', '#.5ラウンド', '#.5轮', '#.5 rounds'],
    ['✓ 점심 포함', '✓ 昼食付き', '✓ 含午餐', '✓ Lunch incl.'],
    ['✓ 음료 포함', '✓ ドリンク付き', '✓ 含饮料', '✓ Drinks incl.'],
    ['✓ 숙박 포함', '✓ 宿泊付き', '✓ 含住宿', '✓ Stay incl.'],
    ['컴페(단체) 플랜', 'コンペ（団体）プラン', '团体赛套餐', 'Group event plan'],
    ['#~#명 예약', '#〜#名で予約', '#–#人可订', '# to # players'],
    ['2인 플레이 보장', '2人プレー保証', '保证2人成行', '2-player play guaranteed'],
    ['4인 할인', '4人割引', '4人优惠', '4-player discount'],
    ['#인 시 #인 +¥#', '#人の場合 #人 +¥#', '#人时 每#人 +¥#', '# players: # player +¥#'],
    ['#인 플레이 할증 (1인)', '#人プレー割増（1人）', '#人打球加价（每人）', '#-player surcharge (per player)'],
    ['#인 합계', '#人合計', '#人合计', 'Total for # players'],
    ['#인 합계 ¥#', '#人合計 ¥#', '#人合计 ¥#', 'Total for # players ¥#'],
    ['#인 합계 ₩#', '#人合計 ₩#', '#人合计 ₩#', 'Total for # players ₩#'],
    ['원문', '原文', '原文', 'Original'],
    ['⚡ 즉시 확정', '⚡ 即時確定', '⚡ 即时确认', '⚡ Instant confirmation'],
    ['⏳ 확정까지 시간이 걸릴 수 있음', '⏳ 確定まで時間がかかる場合あり', '⏳ 确认可能需要时间', '⏳ Confirmation may take time'],
    ['이 인원·조건으로 예약할 수 있는 플랜이 없습니다.', 'この人数・条件で予約できるプランはありません。', '没有符合该人数和条件的套餐。', 'No plans available for this group size and filters.'],
    ['정확한 티오프 시각은 예약 페이지에서 선택', '正確なティーオフ時刻は予約ページで選択', '具体开球时间请在预订页面选择', 'pick the exact tee-off time on the booking page'],
    ['시간대', '時間帯', '时段', 'Time slot'],
    ['날씨 예보', '天気予報', '天气预报', 'Weather forecast'],
    ['지도', '地図', '地图', 'Map'],
    ['구글 지도에서 열기', 'Googleマップで開く', '在Google地图中打开', 'Open in Google Maps'],
    ['티고다가 모은 이 골프장 최근 같은 요일·시간대 평균 판매가', 'ティゴダが集めたこのゴルフ場の直近の同じ曜日・時間帯の平均販売価格', 'Teegoda采集的该球场近期相同星期、时段的平均售价', 'Average recent price at this course for the same day type and time slot, collected by Teegoda'],
    // 골프장 왕복 차량(제휴 상품) 창
    ['골프장 왕복 차량', 'ゴルフ場往復送迎', '球场往返用车', 'Round-trip golf transfer'],
    ['이 지역 골프장 차량 상품', 'このエリアのゴルフ送迎商品', '该地区球场用车产品', 'Golf transfers in this area'],
    ['직접 운전한다면 · 렌터카', '自分で運転するなら・レンタカー', '自驾・租车', 'Driving yourself · rental cars'],
    ['현지 데이터 · eSIM', '現地データ通信・eSIM', '当地流量・eSIM', 'Local data · eSIM'],
    ['가격은 각 예약처에 공개된 시작가(#-#-#~# 확인)예요. 날짜·인원·차종에 따라 달라지고, 예약과 결제는 예약처에서 해요.', '料金は各予約サイトの公開開始価格です（#-#-#〜#確認）。日付・人数・車種で変わり、予約と支払いは予約サイトで行います。', '价格为各预订网站公开的起价（#-#-#~#确认），会因日期、人数、车型而变，预订和付款在预订网站完成。', 'Prices are each site’s published starting price (checked #-#-#~#). They vary by date, group size and vehicle; you book and pay on the booking site.'],
    ['예약하러 가기 ↗', '予約する ↗', '去预订 ↗', 'Book now ↗'],
    ['왕복 최저가', '往復最安', '往返最低价', 'Lowest round trip'],
    ['최저가', '最安', '最低价', 'Lowest'],
    ['사이트에서 확인', 'サイトで確認', '在网站查看', 'See site'],
    ['견적 받기', '見積もりを取る', '获取报价', 'Get a quote'],
    ['클룩', 'Klook', 'Klook', 'Klook'],
    ['와그', 'WAUG', 'WAUG', 'WAUG'],
    ['왕복+대기', '往復＋待機', '往返+等候', 'Round trip + waiting'],
    ['왕복', '往復', '往返', 'Round trip'],
    ['편도', '片道', '单程', 'One way'],
    ['골프+차량', 'ゴルフ＋車', '高尔夫+用车', 'Golf + car'],
    ['시간제', '時間制', '按小时', 'Hourly'],
    ['공항 픽업', '空港送迎', '机场接送', 'Airport transfer'],
    ['골프 패키지', 'ゴルフパッケージ', '高尔夫套餐', 'Golf package'],
    ['왕복 견적', '往復見積もり', '往返报价', 'Round-trip quote'],
    ['렌터카', 'レンタカー', '租车', 'Rental car'],
    ['방콕 골프장 왕복 전세 · 18홀 대기 6시간', 'バンコクのゴルフ場往復貸切・18ホール待機6時間', '曼谷球场往返包车・18洞等候6小时', 'Private round trip to Bangkok courses · 6-hour wait for 18 holes'],
    ['방콕 골프장 왕복 전세 · 같은 공급사', 'バンコクのゴルフ場往復貸切・同じ催行会社', '曼谷球场往返包车・同一供应商', 'Private round trip to Bangkok courses · same operator'],
    ['무앙깨우 골프 18홀 + 왕복 차량', 'ムアンケオ18ホール＋往復送迎', 'Muang Kaew 18洞+往返用车', 'Muang Kaew 18 holes + round-trip car'],
    ['TTD Global 기사 포함 대절 · 골프백은 못 싣는다고 표기', 'TTD Global 運転手付き貸切・ゴルフバッグ積載不可と表記', 'TTD Global 含司机包车・注明不可装球包', 'TTD Global car with driver · says golf bags can’t be carried'],
    ['방콕·파타야 12시간 밴 대절', 'バンコク・パタヤ 12時間バン貸切', '曼谷・芭提雅12小时包车', 'Bangkok & Pattaya 12-hour van charter'],
    ['방콕 공항↔방콕·파타야·후아힌 숙소 · 공항 대기 2시간', 'バンコク空港↔バンコク・パタヤ・ホアヒンの宿・空港待機2時間', '曼谷机场↔曼谷・芭提雅・华欣酒店・机场等候2小时', 'Bangkok airport ↔ Bangkok, Pattaya or Hua Hin hotels · 2-hour airport wait'],
    ['파타야 하드록 호텔 + 54홀 + 11인승 전용 밴 (공항 픽업 포함)', 'パタヤ ハードロックホテル＋54ホール＋11人乗り専用バン（空港送迎付き）', '芭提雅硬石酒店+54洞+11座专车（含机场接送）', 'Hard Rock Hotel Pattaya + 54 holes + private 11-seat van (airport pickup incl.)'],
    ['방콕↔후아힌 전용차 · 골프백은 미리 알리면 적재', 'バンコク↔ホアヒン専用車・ゴルフバッグは事前連絡で積載可', '曼谷↔华欣专车・提前告知可装球包', 'Private car Bangkok ↔ Hua Hin · golf bags OK if you tell them in advance'],
    ['로열 치앙마이 골프 18홀 · 시내 왕복 차량 옵션', 'ロイヤルチェンマイ18ホール・市内往復車オプション', 'Royal Chiang Mai 18洞・可选市区往返用车', 'Royal Chiang Mai 18 holes · optional round-trip car from town'],
    ['노스힐 골프 18홀 · 시내↔골프장 전용 밴 옵션', 'ノースヒル18ホール・市内↔ゴルフ場専用バンオプション', 'North Hill 18洞・可选市区↔球场专车', 'North Hill 18 holes · optional private van from town'],
    ['치앙마이 2박 3일 · 2라운드 + 공항·골프장 전용 밴', 'チェンマイ2泊3日・2ラウンド＋空港・ゴルフ場専用バン', '清迈3天2晚・2轮+机场・球场专车', 'Chiang Mai 3 days 2 nights · 2 rounds + private van for airport and courses'],
    ['푸켓 공항↔빠똥·까론·올드타운 숙소 전용차', 'プーケット空港↔パトン・カロン・オールドタウンの宿 専用車', '普吉机场↔芭东・卡伦・老城酒店专车', 'Private car Phuket airport ↔ Patong, Karon or Old Town hotels'],
    ['푸켓 8시간 기사 포함 대절 · 골프백은 예약 전 확인', 'プーケット8時間運転手付き貸切・ゴルフバッグは予約前に確認', '普吉8小时含司机包车・球包请预订前确认', 'Phuket 8-hour car with driver · check golf bags before booking'],
    ['태국 공항↔숙소 전용차 · 경로 넣으면 정찰가', 'タイの空港↔宿 専用車・ルート入力で定額表示', '泰国机场↔酒店专车・输入路线显示固定价', 'Private car, Thai airports ↔ hotel · fixed price for your route'],
    ['호텔→골프장 경로를 넣으면 기사들이 가격 제시', 'ホテル→ゴルフ場のルートを入れるとドライバーが価格を提示', '输入酒店→球场路线，由司机报价', 'Enter hotel → course and drivers send offers'],
    ['태국 현지 렌터카 업체 예약 (국제운전면허 필요)', 'タイ現地レンタカー会社を予約（国際免許が必要）', '预订泰国当地租车公司（需国际驾照）', 'Local Thai rental companies (international permit required)'],
    ['태국 데이터 eSIM · QR로 바로 개통', 'タイのデータeSIM・QRですぐ開通', '泰国流量eSIM・扫码即开通', 'Thailand data eSIM · instant QR activation'],
    ['태국 데이터 eSIM · 앱으로 설치', 'タイのデータeSIM・アプリで設定', '泰国流量eSIM・用App安装', 'Thailand data eSIM · install by app'],
    ['도쿄 23구↔골프장 정액 왕복 · 4인 · 수수료 없음', '東京23区↔ゴルフ場 定額往復・4人・手数料なし', '东京23区↔球场定价往返・4人・无手续费', 'Flat-rate round trip, central Tokyo ↔ course · 4 players · no fee'],
    ['도쿄→지바·사이타마·이바라키 골프장 전세 · 9인', '東京→千葉・埼玉・茨城のゴルフ場 貸切・9人', '东京→千叶・埼玉・茨城球场包车・9人', 'Private van Tokyo → Chiba, Saitama or Ibaraki courses · 9 people'],
    ['지바 PGM 골프 + 나리타산 투어 · 2인~ · 10시간', '千葉PGMゴルフ＋成田山ツアー・2人〜・10時間', '千叶PGM高尔夫+成田山游・2人起・10小时', 'Chiba PGM golf + Naritasan tour · 2+ people · 10 hours'],
    ['일본 공항↔호텔 픽업 · 차종 선택', '日本の空港↔ホテル送迎・車種選択', '日本机场↔酒店接送・可选车型', 'Japan airport ↔ hotel transfer · choose your car'],
    ['공항↔호텔 픽업 · 기사가 이름표 들고 마중', '空港↔ホテル送迎・ネームボードでお出迎え', '机场↔酒店接送・司机举牌迎接', 'Airport ↔ hotel transfer · driver meets you with a name sign'],
    ['공항↔호텔 픽업 · 차종 선택', '空港↔ホテル送迎・車種選択', '机场↔酒店接送・可选车型', 'Airport ↔ hotel transfer · choose your car'],
    ['여러 렌터카 회사 가격 비교', '複数のレンタカー会社を比較', '比较多家租车公司价格', 'Compare many rental companies'],
    ['현지 렌터카 업체 예약', '現地レンタカー会社を予約', '预订当地租车公司', 'Book local rental companies'],
    ['렌터카 가격 비교·예약', 'レンタカー比較・予約', '租车比价・预订', 'Compare and book rental cars'],
    ['일본 데이터 eSIM · QR로 바로 개통', '日本のデータeSIM・QRですぐ開通', '日本流量eSIM・扫码即开通', 'Japan data eSIM · instant QR activation'],
    ['일본 데이터 eSIM · 앱으로 설치', '日本のデータeSIM・アプリで設定', '日本流量eSIM・用App安装', 'Japan data eSIM · install by app'],
    ['도쿄 출발 후지 지역 골프 전세 · 10시간', '東京発 富士エリアゴルフ貸切・10時間', '东京出发富士地区高尔夫包车・10小时', 'Private car from Tokyo to Mt Fuji golf · 10 hours'],
    ['나하↔골프장 셔틀 7·10시간', '那覇↔ゴルフ場シャトル 7・10時間', '那霸↔球场班车 7・10小时', 'Naha ↔ course shuttle · 7 or 10 hours'],
    ['나하↔골프장 전용차 · 최대 9명', '那覇↔ゴルフ場専用車・最大9名', '那霸↔球场专车・最多9人', 'Private car Naha ↔ course · up to 9 people'],
    ['신치토세·삿포로↔골프장 전용차', '新千歳・札幌↔ゴルフ場専用車', '新千岁・札幌↔球场专车', 'Private car New Chitose or Sapporo ↔ course'],
    ['다낭 호텔↔골프장 왕복 · 몽고메리·BRG·바나힐 등', 'ダナンのホテル↔ゴルフ場往復・モンゴメリー・BRG・バナヒルズなど', '岘港酒店↔球场往返・Montgomerie、BRG、Ba Na Hills等', 'Da Nang hotel ↔ course round trip · Montgomerie, BRG, Ba Na Hills and more'],
    ['다낭↔몽고메리 링크스 전용차', 'ダナン↔モンゴメリーリンクス専用車', '岘港↔Montgomerie Links专车', 'Private car Da Nang ↔ Montgomerie Links'],
    ['다낭 시내↔몽고메리 링크스 전용차', 'ダナン市内↔モンゴメリーリンクス専用車', '岘港市区↔Montgomerie Links专车', 'Private car Da Nang city ↔ Montgomerie Links'],
    ['다낭 공항↔빈펄 남호이안 골프', 'ダナン空港↔ビンパール南ホイアンゴルフ', '岘港机场↔Vinpearl Nam Hoi An高尔夫', 'Da Nang airport ↔ Vinpearl Golf Nam Hoi An'],
    ['하노이 골프장 왕복', 'ハノイのゴルフ場往復', '河内球场往返', 'Hanoi golf course round trip'],
    ['스카이레이크 18홀 + 전용차', 'スカイレイク18ホール＋専用車', 'Sky Lake 18洞+专车', 'Sky Lake 18 holes + private car'],
    ['호치민 골프장 왕복', 'ホーチミンのゴルフ場往復', '胡志明市球场往返', 'Ho Chi Minh City golf course round trip'],
    ['호치민↔남부 골프장 전용차 · 세단 백 1개, MPV 2개, 밴 4개', 'ホーチミン↔南部ゴルフ場専用車・セダン1、MPV2、バン4バッグ', '胡志明市↔南部球场专车・轿车1、MPV 2、面包车4个球包', 'Private car Ho Chi Minh City ↔ southern courses · sedan 1 bag, MPV 2, van 4'],
    ['송베 골프 18홀 + 전용차', 'ソンベゴルフ18ホール＋専用車', 'Song Be 18洞+专车', 'Song Be 18 holes + private car'],
    ['더 블러프 호짬 18홀 + 전용차', 'ザ・ブラフス ホーチャム18ホール＋専用車', 'The Bluffs Ho Tram 18洞+专车', 'The Bluffs Ho Tram 18 holes + private car'],
    ['노바월드 판티엣 18홀 + 전용차 · 편도 약 2시간 45분', 'ノバワールド ファンティエット18ホール＋専用車・片道約2時間45分', 'NovaWorld Phan Thiet 18洞+专车・单程约2小时45分', 'NovaWorld Phan Thiet 18 holes + private car · about 2 h 45 min each way'],
    ['나트랑 골프장 왕복', 'ニャチャンのゴルフ場往復', '芽庄球场往返', 'Nha Trang golf course round trip'],
    ['빈펄 푸꾸옥 18홀 + 전용차', 'ビンパール フーコック18ホール＋専用車', 'Vinpearl Phu Quoc 18洞+专车', 'Vinpearl Phu Quoc 18 holes + private car'],
    ['나트랑 4·8시간 기사 포함 대절 · 골프백은 예약 전 확인', 'ニャチャン4・8時間運転手付き貸切・ゴルフバッグは予約前に確認', '芽庄4・8小时含司机包车・球包请预订前确认', 'Nha Trang 4- or 8-hour car with driver · check golf bags before booking'],
    ['호이안·다낭 4·8·12시간 기사 포함 대절 (거리 한도 있음) · 골프백은 예약 전 확인', 'ホイアン・ダナン4・8・12時間運転手付き貸切（距離制限あり）・ゴルフバッグは予約前に確認', '会安・岘港4・8・12小时含司机包车（有里程限制）・球包请预订前确认', 'Hoi An & Da Nang 4-, 8- or 12-hour car with driver (distance limit) · check golf bags before booking'],
    ['베트남 공항↔숙소 전용차 · 경로 넣으면 정찰가', 'ベトナムの空港↔宿 専用車・ルート入力で定額表示', '越南机场↔酒店专车・输入路线显示固定价', 'Private car, Vietnam airports ↔ hotel · fixed price for your route'],
    ['베트남 데이터 eSIM · QR로 바로 개통', 'ベトナムのデータeSIM・QRですぐ開通', '越南流量eSIM・扫码即开通', 'Vietnam data eSIM · instant QR activation'],
    ['베트남 데이터 eSIM · 앱으로 설치', 'ベトナムのデータeSIM・アプリで設定', '越南流量eSIM・用App安装', 'Vietnam data eSIM · install by app'],
    // 지역·메모 보충
    ['충청도', '忠清道', '忠清道', 'Chungcheong'],
    ['경상', '慶尚', '庆尚', 'Gyeongsang'],
    ['전라', '全羅', '全罗', 'Jeolla'],
    ['여주권', '驪州エリア', '骊州地区', 'Yeoju area'],
    ['용인권', '龍仁エリア', '龙仁地区', 'Yongin area'],
    ['파주권', '坡州エリア', '坡州地区', 'Paju area'],
    ['서귀포시', '西帰浦市', '西归浦市', 'Seogwipo'],
    ['남성요청', '男性希望', '限男性', 'Men requested'],
    ['여성요청', '女性希望', '限女性', 'Women requested'],
    ['남', '男性', '男', 'Men'],
    ['여', '女性', '女', 'Women'],
    ['서비스 수수료 #인 JPY # 포함', 'サービス手数料 #人 JPY # 込み', '含服务费 每#人 JPY #', 'Service fee incl. (# player, JPY #)'],
    ['서비스 수수료 #인 CNY # 포함', 'サービス手数料 #人 CNY # 込み', '含服务费 每#人 CNY #', 'Service fee incl. (# player, CNY #)'],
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

  const KR = window.TG_KR || {};
  const MAP = new Map();
  if (L !== 'ko') {
    const i = IDX[L];
    for (const r of D) MAP.set(r[0], r[i + 1]);
    for (const [k, v] of Object.entries(PREF)) MAP.set(k, L === 'en' ? v[1] : v[0]);
    for (const [k, v] of Object.entries(CITY)) if (!MAP.has(k)) MAP.set(k, L === 'en' ? v[1] : v[0]);
    for (const k of ['§D', '§T', '§D §T']) MAP.set(k, k);
    // 해외 시·군(방콕 > 빠툼타니): 사이트 빌드가 넣어 주는 영어 이름. 일본어·중국어 화면도 한국어 음차보다 낫도록 같은 이름을 써요.
    for (const [k, v] of Object.entries(window.TG_PLACES || {})) if (!MAP.has(k)) MAP.set(k, v);
    // 대한민국 골프장 이름·시군. 카드 제목뿐 아니라 추천 골프장·상세·지도 창 어디에 나와도 바뀌게 사전에도 넣습니다.
    for (const [k, v] of Object.entries(KR.names || {})) if (!MAP.has(k)) MAP.set(k, v[i === 2 ? 0 : i + 1]);
  }
  // 사전 문구에 숫자가 그대로 들어 있으면('2주 평균 ₩#', '파3 코스') 화면 글자는 숫자가 모두 #로 바뀐 뒤라 맞지 않아요.
  // 그래서 숫자를 #로 바꾼 꼴로도 찾고, 적힌 숫자와 화면 숫자가 같은지 확인한 뒤 나머지 숫자만 번역문에 채웁니다.
  const LIT = new Map();
  for (const [k, v] of MAP) {
    if (!/\d/.test(k)) continue;
    const want = [], nk = k.replace(/#|\d[\d,.]*/g, (x) => { want.push(x === '#' ? null : x); return '#'; });
    if (!LIT.has(nk)) LIT.set(nk, []);
    LIT.get(nk).push({ want, v });
  }
  const HAN = /[가-힣]/;
  // 찾은 번역문과, 거기에 채울 숫자를 돌려줍니다.
  function find(key, N) {
    for (const e of LIT.get(key) || []) if (e.want.length === N.length && e.want.every((w, i) => w == null || w === N[i])) return [e.v, N.filter((_, i) => e.want[i] == null)];
    const t = lookup(key);
    return t == null ? null : [t, N];
  }
  const MONEY = '[^\\s가-힣()]*#[^\\s가-힣()]*';
  const MON1 = new RegExp(`^(\\()?(약 )?(${MONEY})(\\))?$`), MONL = new RegExp(`^(캐디피|캐디|카트비|카트|그린피|걸어서 치면|원화)( 약)? (${MONEY})(\\(티고다 조사\\))?( \\(카트 선택\\))?$`);
  const FEE = new RegExp(`^(?:결제 수수료 #%|수수료) (${MONEY}) 포함$`), AVG = new RegExp(`^#(주|일) 평균 (${MONEY})$`);
  // 예약처 메모처럼 조합이 많은 글은 낱말 표로 옮깁니다. 한 글자라도 한국어가 남으면 쓰지 않아요(반만 바뀐 글 방지).
  const GLOSS = [
    ['공항 ~ 코스 간 픽업 포함', '空港〜コース送迎付き', '含机场~球场接送', 'airport–course pickup incl.'],
    ['공항 → 골프장 직 행', '空港→ゴルフ場直行', '机场→球场直达', 'airport → course direct'],
    ['합승 픽업 포함 플랜', '相乗り送迎付きプラン', '含拼车接送套餐', 'shared pickup plan'],
    ['시내 호텔 픽업 포함', '市内ホテル送迎付き', '含市区酒店接送', 'city hotel pickup incl.'],
    ['전세 전용 車 픽업', '専用車送迎', '专车接送', 'private car pickup'],
    ['픽업 없음', '送迎なし', '无接送', 'no pickup'],
    ['픽업 포함', '送迎付き', '含接送', 'pickup incl.'],
    ['사전 결제', '事前決済', '提前付款', 'prepaid'],
    ['현장 결제', '現地払い', '现场付款', 'pay on site'],
    ['이상 접수', '以上受付', '以上受理', 'or more'],
    ['보장 없음', '保証なし', '不保证', 'not guaranteed'],
    ['보장 있음', '保証あり', '保证', 'guaranteed'],
    ['이른 시간', '早い時間', '早时段', 'early'],
    ['늦은 시간', '遅い時間', '晚时段', 'late'],
    ['트와일라잇', 'トワイライト', '黄昏', 'twilight'],
    ['운전캐디', '運転キャディ', '驾车球童', 'driving caddie'],
    ['실시간', 'リアルタイム', '实时', 'live'],
    ['파타야', 'パタヤ', '芭提雅', 'Pattaya'],
    ['到着일', '到着日', '抵达日', 'arrival day'],
    ['그린피', 'グリーンフィー', '果岭费', 'green fee'],
    ['스마트', 'スマート', '智能', 'smart'],
    ['플레이', 'プレー', '打球', 'play'],
    ['라운드', 'ラウンド', '轮', ' round'],
    ['숙박객', '宿泊者', '住客', 'guests'],
    ['접수', '受付', '受理', 'accepted'],
    ['플랜', 'プラン', '套餐', 'plan'],
    ['평일', '平日', '平日', 'weekday'],
    ['휴일', '休日', '假日', 'holiday'],
    ['방콕', 'バンコク', '曼谷', 'Bangkok'],
    ['캐디', 'キャディ', '球童', 'caddie'],
    ['카트', 'カート', '球车', 'cart'],
    ['식사', '食事', '餐', 'meal'],
    ['포함', '込み', '含', 'incl.'],
    ['별도', '別', '另计', 'extra'],
    ['필수', '必須', '必须', 'required'],
    ['가능', '可', '可', 'OK'],
    ['이상', '以上', '以上', 'or more'],
    ['이하', '以下', '以下', 'or less'],
    ['주말', '週末', '周末', 'weekend'],
    ['오전', '午前', '上午', 'morning'],
    ['오후', '午後', '下午', 'afternoon'],
    ['영종', '永宗', '永宗', 'Yeongjong'],
    ['있음', 'あり', '有', 'yes'],
    ['없음', 'なし', '无', 'no'],
    ['호텔', 'ホテル', '酒店', 'hotel'],
    ['픽업', '送迎', '接送', 'pickup'],
    ['용', '用', '用', ''],
    ['홀', 'ホール', '洞', ' holes'],
    ['인', '人', '人', ' players'],
    ['명', '名', '人', ' players'],
  ];
  function gloss(p) {
    let o = p;
    for (const g of GLOSS) o = o.split(g[0]).join(L === 'en' ? ` ${g[3]} ` : g[IDX[L] + 1]);
    return HAN.test(o) ? null : o.replace(/ {2,}/g, ' ').replace(/ ([)\]])/g, '$1').replace(/([[(]) /g, '$1').trim();
  }
  function lookup(key) {
    if (MAP.has(key)) return MAP.get(key);
    let m;
    if (KR.cityZh && KR.cityZh[key]) return cityRom(key);
    if ((m = key.match(/^(.+)에서 약 #km$/)) && CITY[m[1]]) { const c = L === 'en' ? CITY[m[1]][1] : CITY[m[1]][0]; return L === 'ja' ? `${c}から約#km` : L === 'zh' ? `距${c}约#km` : `~#km from ${c}`; }
    if ((m = key.match(/^(.+) 시내$/)) && CITY[m[1]]) { const c = L === 'en' ? CITY[m[1]][1] : CITY[m[1]][0]; return L === 'ja' ? `${c}市内` : L === 'zh' ? `${c}市区` : `in ${c}`; }
    if ((m = key.match(/^📍 (.+) IC #km (이내|이상)$/))) return L === 'en' ? `📍 ${m[1]} IC ${m[2] === '이내' ? 'within' : 'over'} #km` : `📍 ${m[1]}IC #km${m[2] === '이내' ? (L === 'ja' ? '以内' : '以内') : (L === 'ja' ? '以上' : '以上')}`;
    if ((m = key.match(/^(.+) 외 #(개|곳)$/))) { const a = lookup(m[1]) ?? m[1]; return L === 'ja' ? `${a} ほか#件` : L === 'zh' ? `${a} 等另#个` : `${a} +# more`; }
    // '이글 표시는 최근 2주 주말 오전 평균가 ₩100,000보다 30% 싼 티타임이에요.' (숫자 순서: 기간, 평균가, %)
    if ((m = key.match(/^(?:(이글|버디) 표시는 )?최근 (?:#(주|일) )?(주말|평일|공휴일)(?: (새벽|오전|오후|야간|트와일라잇))? 평균가 (.+?)보다 #% 싼 티타임(이에요\.?)?$/))) {
      const badge = m[1] ? MAP.get(m[1]) || m[1] : '', dk = MAP.get('§' + m[3]), sl = m[4] ? MAP.get(m[4]) || m[4] : '';
      const pd = !m[2] ? '' : L === 'ja' ? (m[2] === '주' ? '#週間の' : '#日間の') : L === 'zh' ? (m[2] === '주' ? '#周' : '#天') : m[2] === '주' ? '#-week ' : '#-day ';
      const body = L === 'ja' ? `最近${pd || 'の'}${dk}${sl}平均${m[5]}より#%安いティータイム` : L === 'zh' ? `比近${pd || '期'}${dk}${sl}均价${m[5]}便宜#%` : `recent ${pd}${dk}${sl ? ' ' + sl.toLowerCase() : ''} average ${m[5]}, this one #% lower`;
      return badge ? (L === 'en' ? `${badge}: ${body}.` : `${badge}：${body}${L === 'ja' ? 'です。' : '。'}`) : (m[6] ? body[0].toUpperCase() + body.slice(1) : body) + (m[6] ? (L === 'en' ? '.' : L === 'ja' ? 'です。' : '。') : '');
    }
    if ((m = key.match(AVG))) return L === 'ja' ? `#${m[1] === '주' ? '週間' : '日間'}平均 ${m[2]}` : L === 'zh' ? `近#${m[1] === '주' ? '周' : '天'}均价 ${m[2]}` : `#-${m[1] === '주' ? 'week' : 'day'} avg ${m[2]}`;
    if ((m = key.match(FEE))) { const pc = key.startsWith('결제'); return L === 'ja' ? `${pc ? '決済手数料#%' : '手数料'} ${m[1]}込み` : L === 'zh' ? `含${pc ? '支付手续费#%' : '手续费'} ${m[1]}` : `incl. ${pc ? '#% payment fee' : 'fee'} ${m[1]}`; }
    if ((m = key.match(MONL))) { const a = MAP.get(m[1]) || m[1], ab = m[2] ? (L === 'en' ? 'approx. ' : L === 'ja' ? '約' : '约') : ''; return `${a} ${ab}${m[3]}${m[4] ? (L === 'ja' ? '（ティゴダ調べ）' : L === 'zh' ? '（Teegoda调查）' : ' (Teegoda estimate)') : ''}${m[5] ? (L === 'ja' ? '（カート任意）' : L === 'zh' ? '（球车可选）' : ' (cart optional)') : ''}`; }
    if (key.includes('약 ') && (m = key.match(MON1)) && m[2]) { const t = L === 'en' ? `approx. ${m[3]}` : L === 'ja' ? `約${m[3]}` : `约${m[3]}`; return `${m[1] || ''}${t}${m[4] || ''}`; }
    if ((m = key.match(/^(.+) 전체$/))) { const a = lookup(m[1]); if (a != null) return L === 'en' ? `All of ${a}` : L === 'ja' ? `${a}すべて` : `${a}全部`; }
    if ((m = key.match(/^(.+) 사이트로 이동합니다$/))) { const a = lookup(m[1]) ?? m[1]; return L === 'en' ? `Going to ${a}` : L === 'ja' ? `${a}のサイトへ移動します` : `即将前往${a}网站`; }
    if ((m = key.match(/^예약·결제·취소는 (.+)에서 진행돼요$/))) { const a = lookup(m[1]) ?? m[1]; return L === 'en' ? `Booking, payment and cancellation are handled by ${a}` : L === 'ja' ? `予約・支払い・キャンセルは${a}で行います` : `预订、付款和取消均在${a}进行`; }
    if ((m = key.match(/^(.+)에서 보기 ↗$/))) { const a = lookup(m[1]) ?? m[1]; return L === 'en' ? `View on ${a} ↗` : L === 'ja' ? `${a}で見る ↗` : `在${a}查看 ↗`; }
    if ((m = key.match(/^([^가-힣]*#[^가-힣]*)부터$/))) return L === 'en' ? `from ${m[1]}` : L === 'ja' ? `${m[1]}から` : `${m[1]}起`;
    if ((m = key.match(/^#년 #월$/))) return L === 'en' ? '#/#' : '#年#月';
    if ((m = key.match(/^(.+) · #곳$/))) { const a = lookup(m[1]); if (a != null) return m[1] === '§D' ? (L === 'en' ? `${a} · # courses` : L === 'ja' ? `${a} · #件` : `${a} · #家`) : `${a} · #`; }
    if ((m = key.match(/^(.+) 주변$/))) { const a = lookup(m[1]); if (a != null) return L === 'en' ? `Around ${a}` : `${a}周辺`.replace('周辺', L === 'zh' ? '周边' : '周辺'); }
    if ((m = key.match(/^(.+) ›$/)) || (m = key.match(/^#\/# (.+)$/))) { const a = lookup(m[1]); if (a != null) return key.replace(m[1], () => a); }
    if ((m = key.match(/^\(([일월화수목금토])\)$/))) return `(${WDN[L][WD[m[1]][0]]})`;
    if ((m = key.match(/^([^가-힣]*#) \(약 (\S+)\)$/))) return L === 'en' ? `${m[1]} (approx. ${m[2]})` : L === 'ja' ? `${m[1]}（約${m[2]}）` : `${m[1]}（约${m[2]}）`;
    if ((m = key.match(/^#홀 코스$/))) return L === 'en' ? '# holes' : L === 'ja' ? '#ホール' : '#洞';
    if ((m = key.match(/^(.+) 코스$/)) && !HAN.test(m[1])) return L === 'en' ? `${m[1]} course` : `${m[1]}${L === 'ja' ? 'コース' : '场'}`;
    // 대한민국 코스 이름(여름 코스·하늘 코스·OUT(하우스) 코스)은 고유 이름이라 소리대로 옮깁니다(뜻 번역 안 함).
    if ((m = key.match(/^(.+) 코스$/))) return L === 'en' ? `${romKo(m[1])} course` : L === 'ja' ? `${romKo(m[1])}コース` : `${romKo(m[1])}场`;
    return null;
  }
  // 대한민국 시·군 이름('권역 > 충주')은 사전에 다 넣기 어려워, 영어는 국어의 로마자 표기법, 일본어는 가타카나로 소리대로 바꿉니다. 중국어는 한자 표(TG_KR.cityZh)를 쓰고, 표에 없으면 로마자로 적습니다.
  const RI = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  const RV = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  const RF = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  const KI = ['カ', 'ッカ', 'ナ', 'タ', 'ッタ', 'ラ', 'マ', 'パ', 'ッパ', 'サ', 'ッサ', 'ア', 'チャ', 'ッチャ', 'チャ', 'カ', 'タ', 'パ', 'ハ'];
  const KV = { a: 'ア', ae: 'エ', ya: 'ヤ', yae: 'イェ', eo: 'オ', e: 'エ', yeo: 'ヨ', ye: 'イェ', o: 'オ', wa: 'ワ', wae: 'ウェ', oe: 'ウェ', yo: 'ヨ', u: 'ウ', wo: 'ウォ', we: 'ウェ', wi: 'ウィ', yu: 'ユ', eu: 'ウ', ui: 'ウィ', i: 'イ' };
  const KF = { '': '', k: 'ク', n: 'ン', t: 'ッ', l: 'ル', m: 'ム', p: 'プ', ng: 'ン' };
  const ROW = { カ: 'カキクケコ', ナ: 'ナニヌネノ', タ: 'タチツテト', ラ: 'ラリルレロ', マ: 'マミムメモ', パ: 'パピプペポ', サ: 'サシスセソ', ア: 'アイウエオ', ハ: 'ハヒフヘホ', チャ: ['チャ', 'チ', 'チュ', 'チェ', 'チョ'] };
  const VI = { a: 0, i: 1, u: 2, eu: 2, e: 3, ae: 3, o: 4, eo: 4 };
  // 로마자 표기법에서 소리가 바뀌는 곳은 정해진 표기를 씁니다(강릉 Gangneung, 밀양 Miryang).
  const CITY_EN = { 강릉: 'Gangneung', 밀양: 'Miryang', 남원읍: 'Namwon-eup' };
  function cityRom(w) {
    if (L === 'zh' && KR.cityZh && KR.cityZh[w]) return KR.cityZh[w];
    if (L === 'en' && CITY_EN[w]) return CITY_EN[w];
    const sy = [...w].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]; });
    if (L !== 'ja') { const r = sy.map(([i, v, f], k) => (k === 0 ? RI[i].replace(/^r/, 'r') : RI[i]) + RV[v] + RF[f]).join(''); return r.charAt(0).toUpperCase() + r.slice(1); }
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
  // 문장 틀: 숫자·금액·이름($1, $2…)이 끼는 안내 문장입니다. [한국어, ja, zh, en]. 여러 문장이 이어진 글은 문장마다 따로 찾습니다.
  // $n은 그대로, @n은 다시 번역해서 넣습니다. 화면 문구를 고치면 여기도 같이 고쳐 주세요(tests/i18n.test.mjs가 확인).
  const SENT = [
    [/^(?:(\d+:\d+) 티타임 )(\S*(?: ?[\d,.]*\d)?)\. 예약처 (\d+)곳 중 가장 싸고, 가장 비싼 곳보다 (.+?) 아껴요\.$/, ' $1スタート $2。$3サイト中で最安、最も高いサイトより$4お得です。', ' $1开球 $2。在$3个网站中最便宜，比最贵的省$4。', ' $1 tee time, $2. Cheapest of $3 sites, $4 less than the priciest.'],
    [/^(\S*(?: ?[\d,.]*\d)?)\. 예약처 (\d+)곳 중 가장 싸고, 가장 비싼 곳보다 (.+?) 아껴요\.$/, '$1。$2サイト中で最安、最も高いサイトより$3お得です。', '$1。在$2个网站中最便宜，比最贵的省$3。', '$1. Cheapest of $2 sites, $3 less than the priciest.'],
    [/^(?:(\d+:\d+) 티타임 )(\S*(?: ?[\d,.]*\d)?)\. 예약처 (\d+)곳의 최저가가 같아요\.$/, ' $1スタート $2。$3サイトとも最安値は同じです。', ' $1开球 $2。$3个网站的最低价相同。', ' $1 tee time, $2. All $3 sites have the same lowest price.'],
    [/^(\S*(?: ?[\d,.]*\d)?)\. 예약처 (\d+)곳의 최저가가 같아요\.$/, '$1。$2サイトとも最安値は同じです。', '$1。$2个网站的最低价相同。', '$1. All $2 sites have the same lowest price.'],
    [/^에서 (?:티타임|플랜) (\d+)개를 읽었어요\. 최저가는 ?(\d+:\d+) 티타임 (.+?)\.$/, 'で$1件を確認しました。最安は$2スタートの$3です。', '上的$1个选项。最低价为$2开球的$3。', ' ($1 options). The lowest is $3 at $2.'],
    [/^에서 (?:티타임|플랜) (\d+)개를 읽었어요\. 최저가는 ?(.+?)\.$/, 'で$1件を確認しました。最安は$2です。', '上的$1个选项。最低价为$2。', ' ($1 options). The lowest is $2.'],
    [/^캐디·카트 포함 1인 기준, 최저가 라인은$/, 'キャディ・カート込みの1人料金で、最安ラインは', '按含球童球车的每人价格，最低价路线是', 'Per player incl. caddie & cart, the lowest-price line is'],
    [/^(\d+)인 1명 기준 1인 총액\(할증·세금 포함\)이에요\.$/, '$1名プレー時の1人あたり総額（割増・税込み）です。', '$1人同组时的每人总价（含附加费和税）。', 'Total per player in a group of $1 (surcharges & tax incl.).'],
    [/^단체 1명 기준 1인 총액\(할증·세금 포함\)이에요\.$/, '団体プレー時の1人あたり総額（割増・税込み）です。', '团体的每人总价（含附加费和税）。', 'Total per player for a large group (surcharges & tax incl.).'],
    [/^칸을 누르면 그 날짜·플랜의 예약 페이지로 가요\.$/, 'マスを押すと、その日・プランの予約ページへ移動します。', '点击格子即可前往该日期、方案的预订页面。', 'Tap a cell to open the booking page for that date and plan.'],
    [/^칸을 누르면 그 날짜 예약처 페이지로 가요\.$/, 'マスを押すと、その日の予約サイトへ移動します。', '点击格子即可前往该日期的预订网站。', 'Tap a cell to open the booking site for that date.'],
    [/^정확한 티오프 시각은 예약 페이지에서 고릅니다\.$/, '正確なスタート時間は予約ページで選びます。', '具体开球时间请在预订页面选择。', 'Pick the exact tee time on the booking page.'],
    [/^캐디·카트를 더한 1인 금액이에요\(캐디 팁 별도\)\.$/, 'キャディ・カートを加えた1人料金です（キャディチップ別）。', '此为含球童和球车的每人价格（球童小费另计）。', 'Per-player price including caddie & cart (caddie tip extra).'],
    [/^예약처가 캐디·카트 포함 여부를 알려주지 않은 칸은 '그린피만 · 확인필요'로 표시했어요\.$/, '予約サイトがキャディ・カート込みかどうかを示していないマスは「グリーンフィーのみ・要確認」と表示しています。', '预订网站未说明是否含球童球车的格子，标为“仅果岭费・待确认”。', 'Cells where the site does not say whether caddie & cart are included are marked "green fee only · unconfirmed".'],
    [/^1인 그린피 기준이에요\(캐디피·카트비는 보통 현장에서 따로 내요\)\.$/, '1人あたりのグリーンフィーです（キャディ・カート代は通常、現地で別払い）。', '此为每人果岭费（球童费、球车费通常在现场另付）。', 'Green fee per player (caddie & cart are usually paid at the course).'],
    [/^티고다는 예약을 대신하지 않아요\.$/, 'ティゴダは予約を代行しません。', 'Teegoda不代办预订。', 'Teegoda does not make the booking for you.'],
    [/^가격과 남은 자리는 티고다가 모은 시점 기준이라 지금과 다를 수 있어요\.$/, '料金と空き枠はティゴダが取得した時点のもので、現在と異なる場合があります。', '价格和余位以Teegoda采集时为准，可能与现在不同。', 'Prices and availability are as of when Teegoda collected them and may have changed.'],
    [/^최종 금액은 예약 화면에서 확인해 주세요\.$/, '最終金額は予約画面でご確認ください。', '最终金额请以预订页面为准。', 'Please check the final amount on the booking page.'],
    [/^현지 통화로 결제돼요\.$/, '現地通貨での決済です。', '以当地货币结算。', 'You pay in the local currency.'],
    [/^원화 금액은 참고용이며 환율·카드 수수료에 따라 달라질 수 있어요\.$/, 'ウォン表示は参考で、為替・カード手数料により変わります。', '韩元金额仅供参考，会因汇率和银行卡手续费而变化。', 'KRW amounts are for reference and vary with exchange rates and card fees.'],
    [/^캐디 팁과 현장 추가 요금은 가격에 들어 있지 않아요\.$/, 'キャディチップと現地での追加料金は含まれていません。', '价格不含球童小费和现场附加费用。', 'Caddie tips and on-site extras are not included.'],
    [/^캐디 팁\(보통 18홀 (.+?), 현장 현금\)과 현장 추가 요금은 가격에 들어 있지 않아요\.$/, 'キャディチップ（通常18ホール$1、現地で現金）と現地での追加料金は含まれていません。', '价格不含球童小费（18洞通常为$1，现场付现金）和现场附加费用。', 'Caddie tips (usually $1 for 18 holes, cash on site) and on-site extras are not included.'],
    [/^이 예약처 가격은 캐디·카트 모두 포함이에요\.$/, 'このサイトの料金はキャディ・カートとも込みです。', '该网站价格已含球童和球车。', "This site's price includes both caddie and cart."],
    [/^이 예약처 가격은 그린피만이고 캐디·카트 포함 여부는 확인필요예요\.$/, 'このサイトの料金はグリーンフィーのみで、キャディ・カート込みかは要確認です。', '该网站价格仅为果岭费，是否含球童球车待确认。', "This site's price is the green fee only; whether caddie & cart are included is unconfirmed."],
    [/^예약 페이지에서 꼭 확인해 주세요\.$/, '予約ページで必ずご確認ください。', '请务必在预订页面确认。', 'Please check on the booking page.'],
    [/^그래서 최저가 비교에서 뺐어요\.$/, 'そのため最安値比較から除いています。', '因此未计入最低价比较。', 'So we left it out of the lowest-price comparison.'],
    [/^이 예약처 가격에는 (.+)가 빠져 있어요\.$/, 'このサイトの料金には@1が含まれていません。', '该网站价格未含@1。', "This site's price does not include: @1."],
    [/^예약할 때 따로 고르거나 현장에서 내요\.$/, '予約時に選ぶか、現地で支払います。', '可在预订时另选或现场支付。', 'You add it when booking or pay at the course.'],
    [/^티고다 금액\(1인 (.+)\)은 이걸 더한 금액이에요\.$/, 'ティゴダの金額（1人$1）はこれを加えたものです。', 'Teegoda显示的金额（每人$1）已加上此费用。', "Teegoda's price ($1 per player) already adds it."],
    [/^카트는 선택이에요\(1인 (.+)\)\.$/, 'カートは任意です（1人$1）。', '球车可选（每人$1）。', 'The cart is optional ($1 per player).'],
    [/^티고다 금액은 카트를 타는 기준이에요\.$/, 'ティゴダの金額はカート利用の場合です。', 'Teegoda显示的金额按乘坐球车计算。', "Teegoda's price assumes you ride."],
    [/^카트는 선택이고 요금은 따로예요\.$/, 'カートは任意で、料金は別です。', '球车可选，费用另计。', 'The cart is optional and charged separately.'],
    [/^캐디는 필수이고 캐디피는 현장에서 따로 내요\.$/, 'キャディは必須で、キャディ代は現地で別払いです。', '必须配球童，球童费现场另付。', 'A caddie is required; the caddie fee is paid at the course.'],
    [/^더할 요금을 몰라 최저가 비교에서 뺐어요\.$/, '加える料金が不明なため、最安値比較から除いています。', '因附加费用不明，未计入最低价比较。', 'We do not know the extra fee, so it is left out of the lowest-price comparison.'],
    [/^예약처가 결제 때 받는 결제 처리 수수료\(결제 금액의 (.+?)%\) 1인 (.+)를 더한 금액이에요\.$/, '予約サイトの決済手数料（決済額の$1%）1人$2を加えた金額です。', '已加上预订网站付款时收取的手续费（付款金额的$1%）每人$2。', "Includes the site's payment processing fee ($1% of the payment), $2 per player."],
    [/^예약처가 결제 때 받는 서비스 수수료 1인 (.+)를 더한 금액이에요\.$/, '予約サイトのサービス手数料1人$1を加えた金額です。', '已加上预订网站付款时收取的服务费每人$1。', "Includes the site's service fee, $1 per player."],
    [/^예약처가 결제 때 서비스 수수료를 따로 받는데 금액을 아직 확인하지 못해 최저가 비교에서 뺐어요\.$/, '予約サイトが決済時に別途サービス手数料を取りますが、金額が未確認のため最安値比較から除いています。', '预订网站付款时另收服务费，金额尚未确认，故未计入最低价比较。', 'The site adds a service fee at checkout that we have not confirmed, so it is left out of the lowest-price comparison.'],
    [/^노란 칸이 이 골프장의 최저가\(홀컵\)입니다\.$/, '黄色のマスがこのゴルフ場の最安値（カップ）です。', '黄色格子是该球场的最低价（洞杯）。', 'The yellow cell is the lowest price at this course (the cup).'],
    [/^해외 골프장은 카드와 같이 캐디·카트를 더한 1인 금액으로 비교합니다\.$/, '海外ゴルフ場はキャディ・カートを加えた1人料金で比較します。', '海外球场按含球童和球车的每人价格比较。', 'Overseas courses are compared per player including caddie & cart.'],
    [/^가격 칸을 누르면 해당 예약처 화면으로 이동합니다\.$/, '料金のマスを押すと予約サイトへ移動します。', '点击价格格子即可前往对应的预订网站。', 'Tap a price to open that booking site.'],
    [/^가격은 (\d+)\. (\d+)\. (\d+)\. (오전|오후) (\d+:\d+)(?::\d+)? 기준으로 각 예약처 공개 화면에서 모은 값이라 실제와 다를 수 있습니다\.$/, '料金は%T時点で各予約サイトの公開画面から集めたもので、実際と異なる場合があります。', '价格为%T时从各预订网站公开页面采集，可能与实际不同。', 'Prices were collected from public booking pages as of %T and may differ from the current price.'],
    [/^환산은 1엔=(.+?)(?:위안|달러) 참고 환율입니다\.$/, '換算は参考レートです。', '人民币按1日元=$1元的参考汇率换算。', 'USD uses a reference rate of ¥1 = US$$1.'],
    [/^표시 금액은 예약처의 엔화 금액 그대로이며 실제 결제도 엔화로 진행됩니다\.$/, '表示金額は予約サイトの円建て料金そのままで、実際の決済も日本円です。', '显示金额为预订网站的日元价格，实际也以日元结算。', 'Prices are the booking site’s own yen prices; you also pay in yen.'],
    [/^표시 금액은 (?:(.+?) )?환율 1엔=(.+?)(?:위안|달러)\((.+?)\) 기준으로 환산한 금액이며 실제 결제는 엔화로 진행됩니다\.$/, '表示金額は@1のレートで換算したもので、実際の決済は日本円です。', '显示金额按@1汇率1日元=$2元人民币（@3）换算，实际以日元结算。', 'Amounts are converted at ¥1 = US$$2 (@1, @3); you pay in yen.'],
    [/^원화는 1엔=(.+)원 참고 환율입니다\.$/, 'ウォン換算は1円=$1ウォンの参考レートです。', '韩元按1日元=$1韩元的参考汇率换算。', 'KRW uses a reference rate of ¥1 = ₩$1.'],
    [/^표시 금액은 (?:(.+?) )?환율 1엔=(.+?)원\((.+?)\) 기준으로 환산한 금액이며 실제 결제는 엔화로 진행됩니다\.$/, '表示金額は@1のレート（1円=$2ウォン、@3）で換算したもので、実際の決済は日本円です。', '显示金额按@1汇率1日元=$2韩元（@3）换算，实际以日元结算。', 'Amounts are converted at ¥1 = ₩$2 (@1, @3); you pay in yen.'],
    [/^플랜명·취소 규정 번역은 골프 용어 사전으로 옮긴 참고용이니, 정확한 내용은 원문과 예약 페이지에서 확인해 주세요\.$/, 'プラン名・キャンセル規定は原文と予約ページでご確認ください。', '方案名称和取消规定的译文仅供参考，请以原文和预订页面为准。', 'Plan names and cancellation terms are translated for reference; please check the original and the booking page.'],
  ];
  function sent(x) {
    for (const r of SENT) {
      const m = x.match(r[0]);
      if (!m) continue;
      return r[IDX[L] + 1].replace(/\$(\d)/g, (_, i) => m[i] ?? '').replace(/@(\d)/g, (_, i) => (m[i] ? tr(m[i]) : '')).replace('%T', () => fmtTime(+m[2], +m[3], m[4], m[5]));
    }
    return null;
  }
  // '…요. …다. …'처럼 문장이 이어지면 문장마다 옮겨 잇습니다. 하나라도 틀이 없으면 원래 방식(조각 번역)에 맡깁니다.
  function sents(x) {
    const one = sent(x);
    if (one != null) return one;
    const ps = x.split(/(?<=[요다)]\.) /);
    if (ps.length < 2) return null;
    const o = ps.map((q) => { const v = sent(q); if (v != null) return v; const w = tr(q.replace(/\.$/, '')); return HAN.test(w) ? null : /[.。!?]$/.test(w) ? w : w + (L === 'en' ? '.' : '。'); });
    return o.includes(null) ? null : o.join(L === 'en' ? ' ' : '');
  }
  // 사전의 금액 문구는 대부분 ₩로 적혀 있어요. 엔·위안·달러로 적힌 같은 문구는 ₩로 바꿔 찾은 뒤 원래 기호로 되돌립니다.
  const SYM = /CN¥|US\$|¥|฿/g;
  function tr(text) {
    const out = tr0(text);
    if (!HAN.test(out) || text.includes('₩')) return out;
    const sy = [...new Set(text.match(SYM) || [])];
    if (sy.length !== 1) return out;
    const v = tr0(text.replace(SYM, '₩'));
    return HAN.test(v) ? out : v.split('₩').join(sy[0]);
  }
  function tr0(text) {
    if (!HAN.test(text)) return text;
    const lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0];
    let s = text.trim().replace(/\s+/g, ' ');
    let pre = '', post = '';
    { const a = s.match(/^·\s*/), b = s.match(/\s*·$/); if (a) { pre = a[0]; s = s.slice(a[0].length); } if (b && s.length > b[0].length) { post = b[0]; s = s.slice(0, -b[0].length); } }
    // '방콕 도심에서 차로 약 1시간 20분' (도심 이름표: collectors/geo/city-hubs.json → TG_HUBS)
    { const m = s.match(/^(\S+) 도심에서 차로 약 (?:(\d+)시간)? ?(?:(\d+)분)?$/);
      if (m) { const h = ((window.TG_HUBS || {})[m[1]] || [])[IDX[L]] || tr(m[1]), a = m[2], b = m[3];
        return lead + pre + (L === 'en' ? `~${[a && `${a} hr`, b && `${b} min`].filter(Boolean).join(' ')} drive from central ${h}` : L === 'ja' ? `${h}中心部から車で約${a ? `${a}時間` : ''}${b ? `${b}分` : ''}` : `距${h}市中心车程约${a ? `${a}小时` : ''}${b ? `${b}分钟` : ''}`) + post + tail; } }
    const dates = [], times = [];
    s = s.replace(/(\d{1,2})\. (\d{1,2})\. (오전|오후) (\d{1,2}:\d{2})/g, (_, a, b, c, d) => { times.push(fmtTime(+a, +b, c, d)); return '§T'; });
    s = s.replace(/(\d{1,2})월 (\d{1,2})일(?:\(([일월화수목금토])\))?/g, (_, a, b, c) => { dates.push(fmtDate(+a, +b, c)); return '§D'; });
    s = s.replace(/(\d{1,2})\/(\d{1,2})\(([일월화수목금토])\)/g, (_, a, b, c) => { const w = WDN[L][WD[c][0]]; dates.push(L === 'en' ? `${w} ${a}/${b}` : `${a}/${b}(${w})`); return '§D'; });
    { const v = /[요다)]\.$|최저가 라인은$/.test(s) ? sent(text.trim().replace(/\s+/g, ' ')) : null; if (v != null) return lead + v + tail; }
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
    const hit = find(key, nums);
    if (hit) return lead + pre + fill(hit[0], hit[1].length === nums.length ? key : '', hit[1], dates, times) + post + tail;
    if (/[요다)]\./.test(s)) { const v = sents(text.trim().replace(/\s+/g, ' ')); if (v != null) return lead + v + tail; }
    // 조각 번역: 조각마다 자기 숫자·날짜만 채웁니다. 못 찾은 조각은 그대로 둡니다.
    const parts = key.split(/( · | > |: |, |\. )/);
    if (parts.length === 1) { const g = gloss(key); return g == null ? text : lead + pre + fill(g, '', nums, dates, times) + post + tail; }
    let ni = 0, di = 0, ti = 0;
    const out = parts.map((p, pi) => {
      const n = (p.match(/#/g) || []).length, nd = (p.match(/§D/g) || []).length, nt = (p.match(/§T/g) || []).length;
      const N = nums.slice(ni, ni + n), Ds = dates.slice(di, di + nd), Ts = times.slice(ti, ti + nt); ni += n; di += nd; ti += nt;
      if (!p || /^( · | > |: |, |\. )$/.test(p)) return p === '. ' && L !== 'en' ? '。' : p;
      const prev = parts[pi - 1];
      const f = find(p, N) || find(p.replace(/\.$/, ''), N);
      if (f) return fill(f[0], f[1].length === N.length ? p : '', f[1], Ds, Ts);
      const t = (prev === ' > ' && /^[가-힣]{1,4}$/.test(p) ? cityRom(p) : null) ?? gloss(p) ?? p;
      return fill(t, p, N, Ds, Ts);
    }).join('');
    return lead + pre + out + post + tail;
  }
  const ATTR = ['placeholder', 'title', 'aria-label'];
  const SKIP = 'SCRIPT,STYLE,TEXTAREA,INPUT,H4,H2.notr';
  // 이름표(TG_KR)에 없는 이름만 소리대로 바꿉니다(영어·중국어: 로마자, 일본어: 가타카나).
  const KO_WORD = [['컨트리클럽', 'Country Club', 'カントリークラブ'], ['골프클럽', 'Golf Club', 'ゴルフクラブ'], ['골프앤리조트', 'Golf & Resort', 'ゴルフ&リゾート'], ['골프장', 'Golf Club', 'ゴルフ場'], ['골프', 'Golf', 'ゴルフ'], ['리조트', 'Resort', 'リゾート'], ['클럽', 'Club', 'クラブ'], ['컨트리', 'Country', 'カントリー'], ['레이크', 'Lake', 'レイク'], ['힐스', 'Hills', 'ヒルズ'], ['밸리', 'Valley', 'バレー'], ['파크', 'Park', 'パーク'], ['대중제', 'Public', 'パブリック'], ['회원제', 'Members', 'メンバーシップ'], ['퍼블릭', 'Public', 'パブリック'], ['마운틴', 'Mountain', 'マウンテン'], ['당일배정', 'same-day assignment', '当日決定'], ['식사 제공', 'meal incl.', '食事付き'], ['식사제공', 'meal incl.', '食事付き'], ['식사포함', 'meal incl.', '食事付き'], ['커피제공', 'coffee incl.', 'コーヒー付き'], ['카트별도', 'cart extra', 'カート別'], ['카트피별도', 'cart fee extra', 'カート代別'], ['캐디랜덤', 'random caddie', 'キャディ指定不可'], ['드라이빙캐디', 'driving caddie', 'ドライビングキャディ'], ['시니어캐디', 'senior caddie', 'シニアキャディ'], ['하우스캐디', 'house caddie', 'ハウスキャディ'], ['노캐디', 'no caddie', 'ノーキャディ'], ['캐디', 'caddie', 'キャディ'], ['하우스', 'House', 'ハウス'], ['옥스', 'Oaks', 'オークス'], ['필드', 'Field', 'フィールド'], ['클래식', 'Classic', 'クラシック'], ['로제', 'Rose', 'ロゼ'], ['실버', 'Silver', 'シルバー'], ['리버아웃', 'River OUT', 'リバーOUT'], ['리버인', 'River IN', 'リバーIN'], ['리버', 'River', 'リバー'], ['빌리', 'Billy', 'ビリー'], ['아리아', 'Aria', 'アリア'], ['웨스트', 'West', 'ウエスト'], ['이스트', 'East', 'イースト'], ['사우스', 'South', 'サウス'], ['듄스', 'Dunes', 'デューンズ'], ['피치', 'Peach', 'ピーチ'], ['글렌', 'Glen', 'グレン'], ['아쿠아마린', 'Aquamarine', 'アクアマリン'], ['에메랄드', 'Emerald', 'エメラルド'], ['토파즈', 'Topaz', 'トパーズ'], ['다이아', 'Diamond', 'ダイヤ'], ['루비', 'Ruby', 'ルビー'], ['사파이어', 'Sapphire', 'サファイア'], ['웨일즈', 'Wales', 'ウェールズ'], ['스코틀랜드', 'Scotland', 'スコットランド'], ['잉글랜드', 'England', 'イングランド'], ['드림', 'Dream', 'ドリーム'], ['비전', 'Vision', 'ビジョン'], ['스톤', 'Stone', 'ストーン'], ['파인', 'Pine', 'パイン'], ['오션', 'Ocean', 'オーシャン'], ['오크힐', 'Oak Hill', 'オークヒル'], ['팜파스', 'Pampas', 'パンパス'], ['샤인', 'Shine', 'シャイン'], ['스윙', 'Swing', 'スイング'], ['버치힐', 'Birch Hill', 'バーチヒル'], ['링크스', 'Links', 'リンクス'], ['샬롯', 'Charlotte', 'シャーロット'], ['캐슬', 'Castle', 'キャッスル'], ['팰리스', 'Palace', 'パレス'], ['데일', 'Dale', 'デール'], ['힐', 'Hill', 'ヒル'], ['비공개', 'undisclosed', '非公開'], ['가명', 'alias', '仮名'], ['홀', ' holes', 'ホール']];
  function romKo(t) {
    const i = L === 'ja' ? 2 : 1;
    let o = t;
    for (const w of KO_WORD) o = o.split(w[0]).join(' ' + w[i] + ' ');
    o = o.replace(/[가-힣]+/g, (w) => cityRom(w) || w);
    // 'IbeundeilCC' → 'Ibeundeil CC', 겹친 빈칸 정리
    o = o.replace(/([^\s(])(CC|GC|C\.C)\b/g, '$1 $2').replace(/\s+([&)])/g, (m, c) => (c === '&' ? ' &' : c)).replace(/\(\s+/g, '(').replace(/\s{2,}/g, ' ').replace(/^\s+|\s+$/g, '');
    return (t.match(/^\s*/)[0]) + o + (t.match(/\s*$/)[0]);
  }
  function walk(root) {
    if (root.nodeType === 3) { const v = root.nodeValue; if (HAN.test(v)) { const n = tr(v); if (n !== v) root.nodeValue = n; } return; }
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
      } else if (c.country === 'KR') {
        // 이름표에 없는 새 골프장은 소리대로. 검색창에는 한국어·영어 이름으로도 찾을 수 있게 남깁니다.
        const v = KR.names && KR.names[c.name];
        c.nameKo = c.name; c.nameAlt = v ? v[0] : c.nameEn; c.nameEn = undefined;
        c.name = v ? v[L === 'en' ? 0 : L === 'ja' ? 1 : 2] : romKo(c.name);
      } else if (c.nameEn) { c.nameKo = c.name; c.name = c.nameEn; c.nameEn = undefined; }
    }
    return C;
  }
  function picker() {
    const sel = document.createElement('select');
    sel.id = 'lang'; sel.setAttribute('aria-label', 'Language'); sel.setAttribute('translate', 'no'); sel.className = 'langsel';
    sel.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === L ? ' selected' : ''}>${v}</option>`).join('');
    // 언어별 주소가 따로 있는 페이지면 그 주소로 가요(없는 언어는 한국어 주소에서 고른 언어로 보여 줘요).
    sel.onchange = () => {
      try { localStorage.setItem('tg-lang', sel.value); } catch (e) {}
      const alt = document.querySelector(`link[rel=alternate][hreflang^="${sel.value}"]`) || document.querySelector('link[rel=alternate][hreflang="x-default"]');
      if (alt && new URL(alt.href).pathname !== location.pathname) location.href = new URL(alt.href).pathname + location.hash; else location.reload();
    };
    return sel;
  }
  window.TGI18N = { lang: L, tr, data, start, picker };
})();
