const BASE = [
 ['IONQ','아이온큐','QQQ',['아이온큐','아이노큐','아이온q','ionq','ion q']],
 ['QLD','나스닥 100 2배 ETF','QQQ',['큐엘디','큐엘드','qld']],
 ['QQQ','나스닥 100 ETF','QQQ',['큐큐큐','qqq']],
 ['UPRO','S&P 500 3배 ETF','SPY',['유프로','upro']],
 ['TQQQ','나스닥 100 3배 ETF','QQQ',['티큐큐큐','tqqq']],
 ['SPY','S&P 500 ETF','SPY',['스파이','spy']],
 ['VOO','S&P 500 ETF','SPY',['voo','부우']],
 ['GOOGL','알파벳 A','QQQ',['구글','알파벳','알파벳 a','googl','google']],
 ['GOOG','알파벳 C','QQQ',['알파벳 c','goog']],
 ['NVDA','엔비디아','QQQ',['엔비디아','앤비디아','nvidia','nvda']],
 ['AAPL','애플','QQQ',['애플','apple','aapl']],
 ['TSLA','테슬라','QQQ',['테슬라','tesla','tsla']],
 ['MSFT','마이크로소프트','QQQ',['마이크로소프트','마소','microsoft','msft']],
 ['AMZN','아마존','QQQ',['아마존','amazon','amzn']],
 ['META','메타','QQQ',['메타','meta']],
 ['AMD','AMD','QQQ',['에이엠디','amd']],
 ['AVGO','브로드컴','QQQ',['브로드컴','avgo','broadcom']],
 ['PLTR','팔란티어','QQQ',['팔란티어','palantir','pltr']],
 ['ETN','이튼','SPY',['이튼','eaton','etn']],
 ['CEG','콘스텔레이션 에너지','SPY',['콘스텔레이션','컨스텔레이션','ceg']],
 ['PWR','콴타 서비스','SPY',['콴타','퀀타서비스','quanta services','pwr']],
 ['UNH','유나이티드헬스','SPY',['유나이티드헬스','유나이티드 헬스','unitedhealth','unh']],
 ['VRT','버티브','SPY',['버티브','vertiv','vrt']],
 ['LRCX','램리서치','QQQ',['램리서치','램 리서치','lam research','lrcx']],
 ['FIX','컴포트 시스템즈','SPY',['컴포트시스템즈','컴포트 시스템즈','fix']],
 ['RKLB','로켓랩','QQQ',['로켓랩','rocket lab','rklb']],
 ['RGTI','리게티','QQQ',['리게티','rigetti','rgti']],
 ['QBTS','디웨이브','QQQ',['디웨이브','디 웨이브','d-wave','qbts']],
 ['QUBT','퀀텀 컴퓨팅','QQQ',['퀀텀컴퓨팅','qubt']],
 ['MSTR','스트래티지','QQQ',['마이크로스트래티지','스트래티지','mstr']],
 ['COIN','코인베이스','QQQ',['코인베이스','coinbase','coin']],
 ['SMCI','슈퍼마이크로','QQQ',['슈퍼마이크로','smci']],
 ['HOOD','로빈후드','QQQ',['로빈후드','hood']],
 ['SOFI','소파이','QQQ',['소파이','sofi']],
 ['MU','마이크론','QQQ',['마이크론','micron','mu']],
 ['TSM','TSMC ADR','QQQ',['tsmc','대만반도체','tsm']],
 ['ASML','ASML ADR','QQQ',['asml','에이에스엠엘']],
 ['AMAT','어플라이드 머티어리얼즈','QQQ',['어플라이드','amat']],
 ['INTC','인텔','QQQ',['인텔','intel','intc']],
 ['NFLX','넷플릭스','QQQ',['넷플릭스','netflix','nflx']],
 ['COST','코스트코','SPY',['코스트코','costco','cost']],
 ['WMT','월마트','SPY',['월마트','walmart','wmt']],
 ['JPM','JP모건','SPY',['제이피모건','jp모건','jpm']],
 ['KO','코카콜라','SPY',['코카콜라','coca cola','ko']],
 ['LLY','일라이 릴리','SPY',['일라이릴리','일라이 릴리','릴리','lly']],
 ['NVO','노보 노디스크 ADR','SPY',['노보노디스크','노보 노디스크','nvo']],
 ['CRWD','크라우드스트라이크','QQQ',['크라우드스트라이크','crwd']],
 ['ORCL','오라클','QQQ',['오라클','oracle','orcl']],
 ['ANET','아리스타 네트웍스','QQQ',['아리스타','anet']],
 ['ARM','ARM ADR','QQQ',['암홀딩스','arm holdings','arm']],
 ['SHOP','쇼피파이','QQQ',['쇼피파이','shopify','shop']]
];

// Curated navigation directory, not a claim of verified real-time listing or data coverage.
// Format: symbol|Korean company name|English search aliases. Benchmarks are broad-market proxies.
const EXTRA = {
 '반도체·AI': [
  'QCOM|퀄컴|qualcomm','ADI|아날로그 디바이시스|analog devices','TXN|텍사스 인스트루먼츠|texas instruments','KLAC|KLA|kla','MRVL|마벨 테크놀로지|marvell','ON|온세미|on semiconductor onsemi','MCHP|마이크로칩 테크놀로지|microchip','NXPI|NXP 반도체|nxp','GFS|글로벌파운드리스|globalfoundries','TER|테라다인|teradyne','ACLS|액셀리스|axcelis','SNPS|시놉시스|synopsys','CDNS|케이던스|cadence','DELL|델 테크놀로지스|dell','HPE|휴렛팩커드 엔터프라이즈|hewlett packard enterprise','HPQ|HP|hewlett packard','WDC|웨스턴디지털|western digital','STX|시게이트|seagate','SNDK|샌디스크|sandisk','ALAB|아스테라 랩스|astera labs','CRDO|크레도 테크놀로지|credo technology','AMD|AMD|advanced micro devices'
 ],
 '소프트웨어·인터넷': [
  'S|센티넬원|sentinelone sentinel one','PANW|팔로알토 네트웍스|palo alto networks','FTNT|포티넷|fortinet','ZS|지스케일러|zscaler','NET|클라우드플레어|cloudflare','DDOG|데이터독|datadog','SNOW|스노우플레이크|snowflake','NOW|서비스나우|servicenow','CRM|세일즈포스|salesforce','ADBE|어도비|adobe','TEAM|아틀라시안|atlassian','MDB|몽고DB|mongodb','OKTA|옥타|okta','DOCU|도큐사인|docusign','HUBS|허브스팟|hubspot','INTU|인튜이트|intuit','ADSK|오토데스크|autodesk','CSCO|시스코|cisco','IBM|IBM|international business machines','UBER|우버|uber','DASH|도어대시|doordash','ABNB|에어비앤비|airbnb','RBLX|로블록스|roblox','SPOT|스포티파이|spotify','PINS|핀터레스트|pinterest','SNAP|스냅|snapchat','RDDT|레딧|reddit','TTD|트레이드 데스크|the trade desk','APP|앱러빈|applovin','DUOL|듀오링고|duolingo','ZM|줌|zoom','BILL|빌 홀딩스|bill holdings','U|유니티 소프트웨어|unity software'
 ],
 '전력·에너지·인프라': [
  'GEV|GE 버노바|ge vernova','VST|비스트라|vistra','NRG|NRG 에너지|nrg energy','NEE|넥스트에라 에너지|nextera','DUK|듀크 에너지|duke energy','SO|서던 컴퍼니|southern company','AEP|아메리칸 일렉트릭 파워|american electric power','D|도미니언 에너지|dominion energy','EXC|엑셀론|exelon','SRE|셈프라|sempra','XEL|엑셀 에너지|xcel energy','AES|AES|aes corporation','BE|블룸 에너지|bloom energy','FSLR|퍼스트 솔라|first solar','ENPH|엔페이즈 에너지|enphase','CCJ|카메코|cameco','UUUU|에너지 퓨얼스|energy fuels','LEU|센트러스 에너지|centrus','OKLO|오클로|oklo','SMR|뉴스케일 파워|nuscale','XOM|엑슨모빌|exxon mobil exxonmobil','CVX|셰브론|chevron','COP|코노코필립스|conocophillips','SLB|슐럼버거|schlumberger','OXY|옥시덴털|occidental petroleum','LNG|셰니어 에너지|cheniere','KMI|킨더모건|kinder morgan','WMB|윌리엄스 컴퍼니|williams companies','EOG|EOG 리소시스|eog resources','PSX|필립스66|phillips 66','VLO|발레로 에너지|valero','HESM|헤스 미드스트림|hess midstream'
 ],
 '산업·우주·방산': [
  'GE|GE 에어로스페이스|ge aerospace','CAT|캐터필러|caterpillar','DE|디어|deere john deere','HON|허니웰|honeywell','RTX|RTX|raytheon','LMT|록히드마틴|lockheed martin','NOC|노스럽 그러먼|northrop grumman','GD|제너럴 다이내믹스|general dynamics','BA|보잉|boeing','TDG|트랜스다임|transdigm','HEI|하이코|heico','HWM|하우멧 에어로스페이스|howmet','EMR|에머슨 일렉트릭|emerson electric','ROK|록웰 오토메이션|rockwell automation','PH|파커하니핀|parker hannifin','ITW|일리노이 툴 웍스|illinois tool works','MMM|3M|3m company','URI|유나이티드 렌털스|united rentals','UNP|유니언 퍼시픽|union pacific','CSX|CSX|csx corporation','UPS|UPS|united parcel service','FDX|페덱스|fedex','DAL|델타항공|delta air lines','UAL|유나이티드 항공|united airlines','LUNR|인튜이티브 머신스|intuitive machines','ASTS|AST 스페이스모바일|ast spacemobile','RDW|레드와이어|redwire','AVAV|에어로바이런먼트|aerovironment','ACHR|아처 에비에이션|archer aviation','JOBY|조비 에비에이션|joby aviation'
 ],
 '금융·핀테크': [
  'BAC|뱅크오브아메리카|bank of america','WFC|웰스파고|wells fargo','C|씨티그룹|citigroup citi','GS|골드만삭스|goldman sachs','MS|모건스탠리|morgan stanley','BLK|블랙록|blackrock','SCHW|찰스슈왑|charles schwab','V|비자|visa','MA|마스터카드|mastercard','AXP|아메리칸 익스프레스|american express','PYPL|페이팔|paypal','XYZ|블록|block inc square','AFRM|어펌|affirm','UPST|업스타트|upstart','IBKR|인터랙티브 브로커스|interactive brokers','CME|CME 그룹|cme group','ICE|인터컨티넨털 익스체인지|intercontinental exchange','SPGI|S&P 글로벌|s&p global','MCO|무디스|moodys','BRK.B|버크셔 해서웨이 B|berkshire hathaway','PGR|프로그레시브|progressive','ALL|올스테이트|allstate','AIG|AIG|american international group','CB|처브|chubb','MET|메트라이프|metlife','PRU|푸르덴셜|prudential'
 ],
 '헬스케어·바이오': [
  'JNJ|존슨앤드존슨|johnson & johnson','ABBV|애브비|abbvie','MRK|머크|merck','PFE|화이자|pfizer','BMY|브리스톨마이어스스퀴브|bristol myers squibb','AMGN|암젠|amgen','GILD|길리어드 사이언스|gilead','VRTX|버텍스 파마슈티컬스|vertex pharmaceuticals','REGN|리제네론|regeneron','MRNA|모더나|moderna','BNTX|바이오엔테크|biontech','ISRG|인튜이티브 서지컬|intuitive surgical','TMO|써모피셔 사이언티픽|thermo fisher','DHR|다나허|danaher','ABT|애보트|abbott','MDT|메드트로닉|medtronic','BSX|보스턴 사이언티픽|boston scientific','SYK|스트라이커|stryker','CVS|CVS 헬스|cvs health','CI|시그나|cigna','ELV|엘리밴스 헬스|elevance health','HUM|휴매나|humana','HCA|HCA 헬스케어|hca healthcare','MCK|맥케슨|mckesson','CRSP|크리스퍼 테라퓨틱스|crispr therapeutics','NTLA|인텔리아|intellia'
 ],
 '소비재·리테일·통신': [
  'PG|프록터앤드갬블|procter & gamble','PEP|펩시코|pepsico','MCD|맥도날드|mcdonalds','SBUX|스타벅스|starbucks','NKE|나이키|nike','LULU|룰루레몬|lululemon','HD|홈디포|home depot','LOW|로우스|lowes','TGT|타깃|target','TJX|TJX 컴퍼니|tjx companies','KR|크로거|kroger','DG|달러 제너럴|dollar general','DLTR|달러트리|dollar tree','CMG|치폴레|chipotle','YUM|얌 브랜즈|yum brands','DIS|디즈니|disney','CMCSA|컴캐스트|comcast','VZ|버라이즌|verizon','T|AT&T|at&t','TMUS|T모바일|t-mobile','F|포드|ford','GM|제너럴 모터스|general motors','RIVN|리비안|rivian','LCID|루시드|lucid','BKNG|부킹 홀딩스|booking holdings','MAR|메리어트|marriott','HLT|힐튼|hilton','RCL|로열 캐리비안|royal caribbean'
 ],
 '부동산·소재': [
  'PLD|프롤로지스|prologis','AMT|아메리칸 타워|american tower','EQIX|에퀴닉스|equinix','DLR|디지털 리얼티|digital realty','O|리얼티 인컴|realty income','SPG|사이먼 프로퍼티|simon property','WELL|웰타워|welltower','PSA|퍼블릭 스토리지|public storage','LIN|린데|linde','APD|에어 프로덕츠|air products','SHW|셔윈윌리엄스|sherwin williams','FCX|프리포트 맥모란|freeport mcmoran','NEM|뉴몬트|newmont','NUE|뉴코|nucor','STLD|스틸 다이내믹스|steel dynamics','ALB|앨버말|albemarle','AA|알코아|alcoa','DOW|다우|dow inc','DD|듀폰|dupont'
 ],
 'ETF·레버리지': [
  'VTI|미국 전체 주식 ETF|vanguard total stock market','IWM|러셀2000 ETF|russell 2000','DIA|다우지수 ETF|dow jones etf','SPYG|S&P500 성장주 ETF|sp500 growth','SCHD|미국 배당 ETF|schwab dividend','VUG|미국 성장주 ETF|vanguard growth','VGT|미국 IT ETF|vanguard information technology','SOXX|반도체 ETF|ishares semiconductor','SMH|반도체 ETF|vaneck semiconductor','SOXL|반도체 3배 ETF|direxion semiconductor bull','SOXS|반도체 인버스 3배 ETF|direxion semiconductor bear','SQQQ|나스닥100 인버스 3배 ETF|proshares ultrapro short qqq','SPXL|S&P500 3배 ETF|direxion sp500 bull','SPXS|S&P500 인버스 3배 ETF|direxion sp500 bear','SSO|S&P500 2배 ETF|proshares ultra sp500','TECL|기술주 3배 ETF|direxion technology bull','FNGU|FANG+ 3배 ETN|fang plus etn','QTUM|양자컴퓨팅 ETF|defiance quantum','ARKK|아크 혁신 ETF|ark innovation','XLK|기술주 ETF|technology select sector','XLF|금융주 ETF|financial select sector','XLE|에너지 ETF|energy select sector','XLV|헬스케어 ETF|health care select sector','XLI|산업재 ETF|industrial select sector','XLU|유틸리티 ETF|utilities select sector','XLY|임의소비재 ETF|consumer discretionary select sector','XLP|필수소비재 ETF|consumer staples select sector','XLC|커뮤니케이션 ETF|communication services select sector','XLB|소재 ETF|materials select sector','XLRE|부동산 ETF|real estate select sector','PAVE|미국 인프라 ETF|us infrastructure development','TLT|미국 장기채 ETF|20 year treasury','GLD|금 ETF|spdr gold shares','SLV|은 ETF|ishares silver trust','IBIT|비트코인 현물 ETF|ishares bitcoin trust','ETHA|이더리움 현물 ETF|ishares ethereum trust'
 ]
};
const BASE_GROUPS = {
 '반도체·AI':'NVDA AMD AVGO LRCX MU TSM ASML AMAT INTC ANET ARM SMCI',
 '소프트웨어·인터넷':'GOOGL GOOG MSFT AAPL AMZN META NFLX CRWD ORCL PLTR SHOP',
 '전력·에너지·인프라':'ETN CEG PWR VRT FIX',
 '산업·우주·방산':'RKLB TSLA',
 '양자·고변동':'IONQ RGTI QBTS QUBT',
 '금융·핀테크':'JPM MSTR COIN HOOD SOFI',
 '헬스케어·바이오':'UNH LLY NVO',
 '소비재·리테일·통신':'COST WMT KO',
 'ETF·레버리지':'QLD QQQ UPRO TQQQ SPY VOO'
};
const categoryFor=s=>Object.keys(BASE_GROUPS).find(k=>BASE_GROUPS[k].split(' ').includes(s))||'기타';
const tech = new Set(['반도체·AI','소프트웨어·인터넷','양자·고변동']);
const bySymbol=new Map(BASE.map(([symbol,name,benchmark,aliases])=>[symbol,{symbol,name,benchmark,aliases,category:categoryFor(symbol),english:''}]));
for(const [category,rows] of Object.entries(EXTRA))for(const row of rows){
 const [symbol,name,english]=row.split('|');
 if(bySymbol.has(symbol))continue;
 // The English full company name is a matching alias; short ticker symbols are parsed separately.
 const aliases=[name.toLowerCase(),english.toLowerCase(),symbol.toLowerCase(),...({S:['sentinelone','sentinel one','센티넬 원'],ON:['onsemi','on semiconductor'],C:['citigroup','citi'],DE:['deere','john deere'],XOM:['exxon mobil','exxonmobil'],XYZ:['block inc','square'],'BRK.B':['berkshire hathaway','버크셔']} [symbol]||[])];
 bySymbol.set(symbol,{symbol,name,english,benchmark:tech.has(category)||['SOXX','SMH','SOXL','SOXS','SQQQ','TECL','FNGU','QTUM','ARKK','XLK','VGT'].includes(symbol)?'QQQ':'SPY',category,aliases});
}
export const catalog=Object.freeze([...bySymbol.values()]);
export const categories=Object.freeze([...new Set(catalog.map(x=>x.category))]);
const compact=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
export function searchCatalog(query='',category='전체'){
 const q=compact(query).replace(/^\$/,'');
 return catalog.filter(e=>(category==='전체'||e.category===category)&&(!q||[e.symbol,e.name,e.english,...e.aliases].some(x=>compact(x).includes(q))))
 .sort((a,b)=>q?Number(compact(b.symbol)===q)-Number(compact(a.symbol)===q):0);
}
export const SCAN_GROUPS=Object.freeze([
 {name:'기존 관심종목',symbols:['QLD','LRCX','IONQ','PWR','VRT','FIX']},
 {name:'핵심 관심종목',symbols:['ETN','GOOGL','CEG','PWR','UNH','IONQ','QLD']},
 {name:'빅테크',symbols:['NVDA','MSFT','AAPL','AMZN','META','GOOGL','AVGO','TSLA']},
 {name:'반도체·AI',symbols:['AMD','MU','TSM','ASML','AMAT','KLAC','MRVL','CRDO']},
 {name:'전력·인프라',symbols:['ETN','CEG','PWR','VRT','GEV','VST','FIX','BE']},
 {name:'양자·우주',symbols:['IONQ','RGTI','QBTS','QUBT','RKLB','ASTS','LUNR','RDW']},
 {name:'소프트웨어·보안',symbols:['PLTR','S','CRWD','PANW','NET','DDOG','SNOW','NOW']},
 {name:'금융·핀테크',symbols:['JPM','GS','V','MA','HOOD','SOFI','COIN','IBKR']},
 {name:'헬스케어',symbols:['UNH','LLY','NVO','JNJ','ABBV','ISRG','VRTX','AMGN']},
 {name:'소비재',symbols:['COST','WMT','MCD','SBUX','NKE','HD','PG','KO']},
 {name:'ETF',symbols:['QQQ','SPY','IWM','QLD','TQQQ','SOXX','SOXL','SCHD']}
]);
