/* ==========================================================================
   Cezeri Fil Saati Bilgi Düellosu — Sadeleştirilmiş Oyun Motoru
   - CevapIsle(durum, oyuncu, secenekId) sözde koduyla birebir uyumlu
   - 0'dan 6 aşamalı Fil Saati inşası + (-5..+5) kademe ilerlemesi
   - Giriş Ekranı, Ayarlar (Tema/Font/Ses), Solo (Süreli), Online (PeerJS),
     Mobil 2 Bölmeli ve A/B Simüle Et
   ========================================================================== */

(() => {
  'use strict';

  let N = 5;
  const BUILD_MAX = 6;
  const STATUS_PLAYING = 'PLAYING';
  const STATUS_FINISHED = 'FINISHED';
  const LETTERS = ['A', 'B', 'C', 'D'];
  const PEER_PREFIX = 'cezeri-filsaati-v1-';
  const PEERJS_CDN_URL = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const SETTINGS_STORAGE_KEY = 'cezeri_filsaati_settings_v1';
  const LEADERBOARD_STORAGE_KEY = 'cezeri_filsaati_masters_v1';
  const ACHIEVEMENTS_STORAGE_KEY = 'cezeri_filsaati_achievements_v1';
  const FAIR_STATS_STORAGE_KEY = 'cezeri_filsaati_fair_stats_v1';
  const KIOSK_TIMEOUT_SEC = 45;
  const KIOSK_ADMIN_PIN = '1206';
  const LIVE_SITE_URL = 'https://egekaya08.github.io/Cezeri-Fil-Saati/#/ana-menu';

  const ACHIEVEMENTS_CATALOG = [
    { id: 'first_gear', icon: '⚙', title: 'İlk Çark', desc: 'İlk doğru cevabını vererek Fil Saatini harekete geçir.' },
    { id: 'fast_gears', icon: '⚡', title: 'Hızlı Çark Ustası', desc: "3 üst üste doğru ile 'Çarklar Hızlandı (+2)' tetikle." },
    { id: 'lock_breaker', icon: '🔓', title: 'Kilit Kıran', desc: '⚡ Kilidi Zorla zor sorusunu doğru çözüp kilidi kır.' },
    { id: 'solo_architect', icon: '✦', title: 'Fil Saati Mimarı', desc: 'Solo modda 6/6 parçayı süre dolmadan tamamla.' },
    { id: 'fault_fixer', icon: '🛠', title: 'Arıza Giderici', desc: 'Solo ⚠ Arıza Modu içinde 6/6 parçayı tamamla.' },
    { id: 'cezeri_scholar', icon: '📜', title: 'Cezeri Bilgini', desc: 'Cezeri & Mekanik kategorisinden 5 farklı soruyu doğru bil.' }
  ];

  const MODE_LABELS = {
    duel: '2 Kişilik Düello',
    bot: "Bot'a Karşı",
    solo: 'Solo (Süreli)',
    online: 'Çevrimiçi',
    split: '2 Bölmeli (Mobil)',
    inspect: 'Fil Saati İnceleme',
    sim: 'A/B Simüle Et'
  };

  const BOT_CONFIG = {
    cirak: { label: 'Çırak Bot', accuracy: 0.55, delayMs: 1150 },
    kalfa: { label: 'Kalfa Bot', accuracy: 0.72, delayMs: 850 },
    ustat: { label: 'Üstat Bot', accuracy: 0.85, delayMs: 620 }
  };

  const MECH_SIM_STEPS = [
    {
      physics: 'Hidrostatik Denge & Batma',
      title: 'Delikli Kâse (Tarcehar) Suya Batar',
      desc: 'Filin karnındaki su haznesinde yüzen delikli bakır kâse, 30 dakika boyunca altındaki küçük delikten su dolarak ağırlaşır ve dibe batar.'
    },
    {
      physics: 'İp Gerilimi & Makara Aktarımı',
      title: 'İp Şamandırayı ve Çarkı Çeker',
      desc: 'Batan kâseye bağlı zincir ve ip, üst kuledeki makara ve dişli çarkı çekerek yarım saatlik mekanik tetiklemeyi başlatır.'
    },
    {
      physics: 'Dönel Hareket & Eksensel Aktarım',
      title: 'Üstteki Anka Kuşu Döner',
      desc: 'Kule tepesindeki pirinç kuş ekseni etrafında dönerek yarım saatin dolduğunu görsel olarak ilan eder ve üstteki bilye kanalını açar.'
    },
    {
      physics: 'Potansiyel → Kinetik Enerji',
      title: 'Bilye Ejderhanın Ağzından Düşer',
      desc: 'Serbest kalan pirinç bilye, iki başlı ejderhanın ağzından aşağı yuvarlanarak ejderha kollarını eğdirir ve alttaki kâseye düşer.'
    },
    {
      physics: 'Dişli Oranı & Açısal Gösterge',
      title: 'Kâtip Çubuğu Dakikayı İşaretler',
      desc: 'İp gerilimi ve dişli dönüşüyle kâtip figürü elindeki kalemle dairesel kadranda geçen dakikaları hassas biçimde gösterir.'
    },
    {
      physics: 'Mekanik Darbe & Akustik İkaz',
      title: 'Fil Bakıcısı (Mahout) Gong\'a Vurur',
      desc: 'Bilyenin ağırlığı fil bakıcısının kolunu harekete geçirir; tokmak gong\'a vurur, ses yankılanır ve kâse tekrar boşalarak yeni yarım saat başlar.'
    }
  ];

  const PART_INSPECTOR_DATA = {
    stage6: {
      name: 'Kubbe & Anka Kuşu (Mısır Sembolü)',
      physics: 'Dönel Hareket & Eksensel Aktarım',
      desc: 'Yarım saat dolduğunda kendi ekseni etrafında dönerek görsel işaret verir ve üstteki pirinç bilye kanalını tetikler.'
    },
    stage5: {
      name: 'İki Başlı Ejderha & Dişli Çark (Çin Sembolü)',
      physics: 'Potansiyel → Kinetik Enerji & Tork',
      desc: 'Ağzına bırakılan bilyenin ağırlığıyla kaldıraç gibi aşağı eğilir; bilyeyi alt mekanizmaya aktararak enerjiyi iletir.'
    },
    stage4: {
      name: 'Kâtip Figürü & Dakika Kadranı (İslam Bilim Sembolü)',
      physics: 'Dişli Oranı & Açısal Gösterge',
      desc: 'Tarcehar kâsesi battıkça dönen mile bağlıdır; elindeki kalemle 30 dakikalık kadranda geçen dakikaları sürekli gösterir.'
    },
    stage3: {
      name: 'Pirinç Kule Sütunları & Makara Hattı',
      physics: 'İp Gerilimi & Makara Aktarımı',
      desc: 'Filin içindeki su haznesinden gelen ip gerilimini üst kuledeki dişli ve bilye bırakma mekanizmasına dikey olarak taşır.'
    },
    tarceharBowl: {
      name: 'Delikli Bakır Kâse — Tarcehar (Yunan/Arşimet İlkesi)',
      physics: 'Hidrostatik Denge & Batma',
      desc: 'Altındaki kalibre delikten 30 dakikada su alarak ağırlaşır ve batar; tüm Fil Saati mekanizmasının hassas zaman ölçeridir.'
    },
    mahoutFigure: {
      name: 'Fil Bakıcısı — Mahout',
      physics: 'Mekanik Darbe & Akustik İkaz',
      desc: 'Ejderhadan düşen bilyenin kolunu harekete geçirmesiyle tokmağını gong\'a vurur ve yarım saatin dolduğunu sesle duyurur.'
    },
    stage2: {
      name: 'Su Haznesi (Filin Karnındaki Tank)',
      physics: 'Hidrostatik Basınç & Sabit Seviye',
      desc: 'Tarcehar kâsesinin yüzdüğü su deposudur; sabit su düzeyi sayesinde her yarım saatlik batma süresinin eşit kalmasını sağlar.'
    },
    stage1: {
      name: 'Hint Fili Gövdesi & Pirinç Kaide',
      physics: 'Taşıyıcı Gövde & Ağırlık Merkezi',
      desc: 'Tüm su haznesini, kule sütunlarını ve mekanizmayı dengede tutan sağlam taşıyıcı yapı; farklı medeniyetlerin ortak bilim mirasını simgeler.'
    }
  };

  const BUILD_STAGE_NAMES = [
    'Hint Fili',
    'Su Haznesi',
    'Kule Sütunları',
    'Kâtip',
    'Ejderha',
    'Kubbe & Kuş'
  ];

  const HYDRO_LAB_DEFAULTS = {
    diameterMm: 2.0,
    massG: 250,
    volumeMl: 750,
    waterDensityGPerCm3: 1.0,
    targetPeriodMin: 30,
    minDiameter: 1.0,
    maxDiameter: 3.0,
    minMass: 150,
    maxMass: 350,
    calToleranceMin: 0.15,
    simSpeedMinPerSec: 30 / 4.5
  };

  const AXIS_CENTER_Y = 330;
  const AXIS_HALF_SPAN_PX = 254;
  const CERT_CANVAS_WIDTH = 1600;
  const CERT_CANVAS_HEIGHT = 1130;

  const CERT_PALETTES = {
    parchment: {
      bgTop: '#FCF8EB',
      bgMid: '#F5EBD4',
      bgBot: '#EBDAB8',
      vignette: 'rgba(116, 84, 34, 0.16)',
      gridLine: 'rgba(138, 104, 48, 0.055)',
      watermark: 'rgba(156, 116, 43, 0.068)',
      borderOuter: '#8B6420',
      borderInner: '#B48A3B',
      borderHairline: '#CBB27E',
      accentA: '#1A365D',
      accentB: '#8B2E24',
      ribbonA: '#1A365D',
      ribbonB: '#8B2E24',
      inkPrimary: '#1D1711',
      inkSecondary: '#4A3D2E',
      inkMuted: '#6E5E48',
      titleColor: '#132744',
      eyebrowColor: '#7C5819',
      cardBg: 'rgba(255, 252, 244, 0.78)',
      cardStroke: '#C1A46B',
      engravingStroke: '#2D2216',
      engravingFill: 'rgba(156, 116, 43, 0.15)',
      engravingAccent: '#1A365D',
      engravingWater: 'rgba(26, 54, 93, 0.2)',
      brassLight: '#F2D78B',
      brassMid: '#C5973C',
      brassDark: '#7C5717',
      brassRim: '#52370A',
      sealInk: '#352307',
      sealHighlight: '#FFF3C4'
    },
    observatory: {
      bgTop: '#16253B',
      bgMid: '#101C2F',
      bgBot: '#0B1321',
      vignette: 'rgba(3, 6, 12, 0.44)',
      gridLine: 'rgba(214, 177, 98, 0.055)',
      watermark: 'rgba(214, 177, 98, 0.075)',
      borderOuter: '#C8A04B',
      borderInner: '#E2BF72',
      borderHairline: '#4A6282',
      accentA: '#7CB2ED',
      accentB: '#EC8A7C',
      ribbonA: '#1E4473',
      ribbonB: '#8A2E25',
      inkPrimary: '#F5EDD9',
      inkSecondary: '#CEC2AA',
      inkMuted: '#98A8BE',
      titleColor: '#E9C87B',
      eyebrowColor: '#D4B060',
      cardBg: 'rgba(23, 39, 63, 0.82)',
      cardStroke: '#587192',
      engravingStroke: '#E6D6B4',
      engravingFill: 'rgba(208, 168, 84, 0.18)',
      engravingAccent: '#6DA2DE',
      engravingWater: 'rgba(90, 142, 201, 0.28)',
      brassLight: '#F5DC93',
      brassMid: '#C99D44',
      brassDark: '#7F5B1A',
      brassRim: '#4A3208',
      sealInk: '#2D1D06',
      sealHighlight: '#FFF4CC'
    },
    iznik: {
      bgTop: '#F6FBF9',
      bgMid: '#EDF5F1',
      bgBot: '#DFECE6',
      vignette: 'rgba(22, 89, 82, 0.13)',
      gridLine: 'rgba(22, 89, 82, 0.05)',
      watermark: 'rgba(22, 89, 82, 0.058)',
      borderOuter: '#165952',
      borderInner: '#9E782E',
      borderHairline: '#92B4A8',
      accentA: '#165952',
      accentB: '#8B2E24',
      ribbonA: '#165952',
      ribbonB: '#8B2E24',
      inkPrimary: '#102421',
      inkSecondary: '#2D4C47',
      inkMuted: '#4E6E68',
      titleColor: '#0E3F3A',
      eyebrowColor: '#8B6620',
      cardBg: 'rgba(255, 255, 255, 0.82)',
      cardStroke: '#8EB1A5',
      engravingStroke: '#163631',
      engravingFill: 'rgba(158, 120, 46, 0.15)',
      engravingAccent: '#165952',
      engravingWater: 'rgba(22, 89, 82, 0.2)',
      brassLight: '#F2D78B',
      brassMid: '#C5973C',
      brassDark: '#7C5717',
      brassRim: '#4E350A',
      sealInk: '#2F1F06',
      sealHighlight: '#FFF3C4'
    },
    ink: {
      bgTop: '#FCFBF8',
      bgMid: '#F4F3EE',
      bgBot: '#E8E6DF',
      vignette: 'rgba(20, 20, 20, 0.12)',
      gridLine: 'rgba(34, 44, 58, 0.05)',
      watermark: 'rgba(34, 44, 58, 0.06)',
      borderOuter: '#222C3A',
      borderInner: '#7E6334',
      borderHairline: '#B8B1A3',
      accentA: '#222C3A',
      accentB: '#7A2820',
      ribbonA: '#222C3A',
      ribbonB: '#7A2820',
      inkPrimary: '#141414',
      inkSecondary: '#3A3A3A',
      inkMuted: '#5E5E5E',
      titleColor: '#11161E',
      eyebrowColor: '#5C4620',
      cardBg: 'rgba(255, 255, 255, 0.86)',
      cardStroke: '#B5AEA0',
      engravingStroke: '#1A1A1A',
      engravingFill: 'rgba(126, 99, 52, 0.12)',
      engravingAccent: '#222C3A',
      engravingWater: 'rgba(34, 44, 58, 0.16)',
      brassLight: '#EDD592',
      brassMid: '#B99242',
      brassDark: '#6E5019',
      brassRim: '#3F2D0C',
      sealInk: '#261B07',
      sealHighlight: '#FFF4CC'
    }
  };

  // questions.json ile otomatik senkronize edilir
  const FALLBACK_QUESTIONS =[
    {
      "id": "s01",
      "category": "Sıralama Mantığı",
      "difficulty": "Orta",
      "question": "Bir yarışmaya A, B, C, D, E ve F isimli altı kişi katılmıştır.\n• A, C'den önce bitirmiştir.\n• D, A'dan sonra fakat E'den önce bitirmiştir.\n• B, C'den sonra bitirmiştir.\n• F, yarışı sonuncu bitirmiştir.\n• C, D'den önce bitirmiştir.\nBuna göre doğru sıralama hangisidir?",
      "options": [
        "A – C – D – E – B – F",
        "C – A – D – B – E – F",
        "A – D – C – E – B – F",
        "A – C – E – D – B – F"
      ],
      "correctIndex": 0,
      "explanation": "A, C'den; C, D'den; D de E'den önce bitirdiğine göre A – C – D – E sırası korunur. B, C'den sonra ve F sonuncu olduğundan tüm koşulları sağlayan tek sıralama A – C – D – E – B – F'dir."
    },
    {
      "id": "s02",
      "category": "Şifre Çözme",
      "difficulty": "Zor",
      "question": "Üç basamaklı bir şifre için şu ipuçları verilmiştir:\n• 012: Yalnızca bir rakam doğru ve doğru yerdedir.\n• 014: Yalnızca bir rakam doğru fakat yanlış yerdedir.\n• 046: İki rakam doğru fakat ikisi de yanlış yerdedir.\n• 890: Hiçbir rakam doğru değildir.\nBuna göre şifre hangisidir?",
      "options": [
        "426",
        "462",
        "624",
        "246"
      ],
      "correctIndex": 1,
      "explanation": "890'dan 0 elenir. 046'dan 4 ve 6'nın doğru ama yanlış yerde olduğu, 014'ten 1'in de elendiği görülür. 012'ye göre 2 sonda yer alır; 4 başta ve 6 ortada olacağından şifre 462'dir."
    },
    {
      "id": "s03",
      "category": "Sayı Örüntüsü",
      "difficulty": "Temel",
      "question": "Aşağıdaki sayı dizisinde soru işareti yerine ne gelmelidir?\n3 – 8 – 18 – 38 – 78 – ?",
      "options": [
        "148",
        "156",
        "158",
        "162"
      ],
      "correctIndex": 2,
      "explanation": "Her sayı bir öncekinin 2 katının 2 fazlasıdır (veya artışlar +5, +10, +20, +40, +80 şeklinde ikiye katlanır): 78 × 2 + 2 = 158."
    },
    {
      "id": "s04",
      "category": "Şekil Örüntüsü",
      "difficulty": "Temel",
      "question": "Sıradaki şekil hangisidir?\n△  ●  □  ▲  ○  ■  △  ?",
      "options": [
        "■",
        "△",
        "●",
        "□"
      ],
      "correctIndex": 2,
      "explanation": "Şekiller Üçgen–Daire–Kare şeklinde 3'lü, renkler ise Beyaz–Siyah şeklinde 2'li tekrar eder. 8. sırada Siyah Daire (●) gelir."
    },
    {
      "id": "s05",
      "category": "Mantıksal Çıkarım",
      "difficulty": "Temel",
      "question": "Bir okulda dört öğrenci farklı kulüplere katılmıştır.\n• Ece, müzik kulübünde değildir.\n• Deniz, satranç kulübündedir.\n• Mert, resim veya müzik kulübündedir.\n• Selin, resim kulübünde değildir.\n• Ece, tiyatro kulübündedir.\nHer kulüpte yalnızca bir öğrenci olduğuna göre Mert hangi kulüptedir?",
      "options": [
        "Müzik",
        "Satranç",
        "Resim",
        "Tiyatro"
      ],
      "correctIndex": 2,
      "explanation": "Deniz satrançta, Ece tiyatrodadır. Kalan resim ve müzik kulüplerinden Selin resim kulübünde olmadığına göre Selin müzikte, Mert ise resim kulübündedir."
    },
    {
      "id": "s06",
      "category": "Sayı İlişkisi",
      "difficulty": "Orta",
      "question": "Aşağıdaki işlemlere göre soru işareti kaçtır?\n2 → 6 → 18\n3 → 12 → 48\n4 → 20 → ?",
      "options": [
        "80",
        "90",
        "100",
        "120"
      ],
      "correctIndex": 2,
      "explanation": "İlk satırda ×3, ikinci satırda ×4, üçüncü satırda ×5 kuralı uygulanır: 4 × 5 = 20 ve 20 × 5 = 100."
    },
    {
      "id": "s07",
      "category": "Yarışma Sıralaması",
      "difficulty": "Temel",
      "question": "Bir koşu yarışında beş kişi yarışmıştır.\n• Zeynep, Elif'ten önce bitirmiştir.\n• Ayşe, Zeynep'ten sonra bitirmiştir.\n• Merve, Elif'ten sonra bitirmiştir.\n• Duru, Ayşe'den önce bitirmiştir.\n• Elif, Duru'dan önce bitirmiştir.\nBuna göre birinci kim olmuştur?",
      "options": [
        "Zeynep",
        "Elif",
        "Duru",
        "Merve"
      ],
      "correctIndex": 0,
      "explanation": "Zeynep, Elif'ten; Elif de Duru, Ayşe ve Merve'den önce bitirdiği için birinci olan kişi Zeynep'tir."
    },
    {
      "id": "s08",
      "category": "Sayı Tablosu",
      "difficulty": "Orta",
      "question": "Aşağıdaki tabloda soru işareti yerine hangi sayı gelmelidir?\n4  |  9  |  20\n5  |  11 |  24\n7  |  15 |  ?",
      "options": [
        "28",
        "30",
        "32",
        "34"
      ],
      "correctIndex": 2,
      "explanation": "Her satırda 2. sayı = (1. sayı × 2) + 1 ve 3. sayı = (2. sayı × 2) + 2 kuralı işler: 15 × 2 + 2 = 32."
    },
    {
      "id": "s09",
      "category": "Harf Örüntüsü",
      "difficulty": "Temel",
      "question": "Aşağıdaki harf dizisinde soru işareti yerine hangisi gelmelidir?\nA – C – F – J – O – ?",
      "options": [
        "T",
        "U",
        "V",
        "W"
      ],
      "correctIndex": 1,
      "explanation": "Alfabe sırasına göre artışlar +2, +3, +4, +5, +6 şeklindedir: O (15) + 6 = U (21)."
    },
    {
      "id": "s10",
      "category": "Mantık Problemi",
      "difficulty": "Temel",
      "question": "Bir çekmecede kırmızı, mavi ve yeşil renkli toplam 18 kalem vardır.\n• Kırmızı kalem sayısı mavi kalem sayısının iki katıdır.\n• Yeşil kalem sayısı kırmızı kalem sayısından 2 eksiktir.\nBuna göre çekmecede kaç tane mavi kalem vardır?",
      "options": [
        "4",
        "5",
        "6",
        "7"
      ],
      "correctIndex": 0,
      "explanation": "Mavi = m, Kırmızı = 2m, Yeşil = 2m − 2 alınırsa 5m − 2 = 18 ⇒ 5m = 20 ⇒ m = 4 bulunur."
    },
    {
      "id": "s11",
      "category": "Şifre Mantığı",
      "difficulty": "Zor",
      "question": "Bir kasanın şifresi üç farklı rakamdan oluşmaktadır.\n• 123: İki rakam doğru fakat ikisi de yanlış yerde.\n• 456: Bir rakam doğru fakat yanlış yerde.\n• 784: Bir rakam doğru ve doğru yerde.\n• 159: Hiçbir rakam doğru değil.\nBuna göre şifre hangisidir?",
      "options": [
        "723",
        "486",
        "987",
        "234"
      ],
      "correctIndex": 3,
      "explanation": "159'dan 1, 5 ve 9 elenir. 456 ve 784 ipuçlarından 4'ün sonda (3. basamakta) olduğu bulunur. 123'ten 2 ve 3'ün yer değiştirerek 1. ve 2. basamakta yer almasıyla şifre 234 olur."
    },
    {
      "id": "s12",
      "category": "Sayı Dizisi",
      "difficulty": "Temel",
      "question": "Sayı dizisinde soru işareti yerine hangi sayı gelmelidir?\n2 – 5 – 11 – 23 – 47 – ?",
      "options": [
        "89",
        "93",
        "95",
        "97"
      ],
      "correctIndex": 2,
      "explanation": "Her terim bir öncekinin 2 katının 1 fazlasıdır: 47 × 2 + 1 = 95."
    },
    {
      "id": "s13",
      "category": "Şekil ve Renk Örüntüsü",
      "difficulty": "Orta",
      "question": "Diziyi inceleyiniz:\n▲  ■  ○  ▲  □  ●  △  ■  ?\nBuna göre soru işareti yerine hangi şekil gelmelidir?",
      "options": [
        "○",
        "●",
        "▲",
        "□"
      ],
      "correctIndex": 1,
      "explanation": "Şekiller üçerli (Üçgen–Kare–Daire) tekrar eder. Her üçlü grupta tek beyaz şekil 3. → 2. → 1. sıraya kaydığından 3. grubun son şekli Siyah Daire (●) olur."
    },
    {
      "id": "s14",
      "category": "Gün Hesaplama",
      "difficulty": "Temel",
      "question": "Bugün çarşamba ise 100 gün sonra haftanın hangi günü olacaktır?",
      "options": [
        "Perşembe",
        "Cuma",
        "Cumartesi",
        "Pazar"
      ],
      "correctIndex": 1,
      "explanation": "100 ÷ 7 işleminden kalan 2'dir. Çarşamba gününden 2 gün sonrası Cuma olur."
    },
    {
      "id": "s15",
      "category": "Yaş Problemi",
      "difficulty": "Orta",
      "question": "Bir annenin yaşı kızının yaşının 4 katıdır.\n12 yıl sonra annenin yaşı kızının yaşının 2 katı olacaktır.\nBuna göre annenin şimdiki yaşı kaçtır?",
      "options": [
        "18",
        "20",
        "24",
        "28"
      ],
      "correctIndex": 2,
      "explanation": "Kızın yaşı k, annenin yaşı 4k olsun. 12 yıl sonra 4k + 12 = 2(k + 12) ⇒ 2k = 12 ⇒ k = 6 bulunur. Annenin şimdiki yaşı 4 × 6 = 24'tür."
    },
    {
      "id": "s16",
      "category": "Sayı Tablosu",
      "difficulty": "Orta",
      "question": "Aşağıdaki tabloda her satırda aynı kural uygulanmaktadır:\n2  |  3  |  13\n4  |  5  |  41\n6  |  7  |  ?\nSoru işareti (?) yerine hangi sayı gelmelidir?",
      "options": [
        "75",
        "81",
        "85",
        "91"
      ],
      "correctIndex": 2,
      "explanation": "Her satırda ilk iki sayının karelerinin toplamı 3. sayıyı verir: 2²+3²=13, 4²+5²=41, 6²+7² = 36 + 49 = 85."
    },
    {
      "id": "s17",
      "category": "Mantıksal Sıralama",
      "difficulty": "Orta",
      "question": "A, B, C, D ve E isimli beş kitap bir rafa dizilecektir.\n• A, B'nin hemen solundadır.\n• E, B ile C arasındadır.\n• D, A'nın solundadır.\n• B, C'nin solundadır.\nBuna göre kitapların soldan sağa doğru sıralaması hangisidir?",
      "options": [
        "D – A – B – E – C",
        "A – D – B – C – E",
        "D – A – E – B – C",
        "E – D – A – B – C"
      ],
      "correctIndex": 0,
      "explanation": "A ile B bitişik (AB), D A'nın solunda ve E de B ile C arasında olduğundan tüm şartları sağlayan tek sıralama D – A – B – E – C'dir."
    },
    {
      "id": "s18",
      "category": "Sayı Örüntüsü",
      "difficulty": "Temel",
      "question": "Sayı örüntüsünde soru işareti yerine hangi sayı gelmelidir?\n1 – 4 – 10 – 22 – 46 – ?",
      "options": [
        "88",
        "90",
        "94",
        "96"
      ],
      "correctIndex": 2,
      "explanation": "Her sayı bir öncekinin 2 katının 2 fazlasıdır: 46 × 2 + 2 = 94."
    },
    {
      "id": "s19",
      "category": "Mantıksal Çıkarım",
      "difficulty": "Zor",
      "question": "Bir adada yaşayan insanların bir kısmı her zaman doğru, bir kısmı ise her zaman yalan söylemektedir.\n• Ali: \"Burak yalan söylüyor.\"\n• Burak: \"Cem yalan söylüyor.\"\n• Cem: \"Ali ve Burak farklı türde insanlardır.\"\nBuna göre aşağıdakilerden hangisi kesinlikle doğrudur?",
      "options": [
        "Ali doğru söylüyordur.",
        "Burak doğru söylüyordur.",
        "Cem yalan söylüyordur.",
        "Ali ve Burak aynı türdendir."
      ],
      "correctIndex": 0,
      "explanation": "Ali yalan söyleseydi Burak doğru, Cem yalan söylemiş olurdu; ancak bu durumda Ali ve Burak gerçekten farklı türde olacağından Cem doğru söylemiş sayılır ve çelişki doğar. Dolayısıyla Ali kesinlikle doğru söylüyordur."
    },
    {
      "id": "s20",
      "category": "Karma Mantık",
      "difficulty": "Temel",
      "question": "Bir sayı makinesine 6 sayısı girildiğinde 42, 8 sayısı girildiğinde 72, 10 sayısı girildiğinde 110 sonucu elde edilmektedir.\nBuna göre makineye 12 sayısı girildiğinde hangi sonuç elde edilir?",
      "options": [
        "132",
        "144",
        "156",
        "168"
      ],
      "correctIndex": 2,
      "explanation": "Makine girilen n sayısını (n + 1) ile çarpar: 6×7=42, 8×9=72, 10×11=110 ve 12×13 = 156."
    },
    {
      "id": "s21",
      "category": "Şekil ve Örüntü Dizileri",
      "difficulty": "Orta",
      "question": "Bir örüntüde her adım bir önceki adıma göre iki kural uygulayarak değişmektedir:\n• 1. Kural: Şeklin kenar sayısı 1 artar (3gen → 4gen → 5gen → 6gen...).\n• 2. Kural: İç dolgu sırasıyla Boş → Noktalı → Taralı → Siyah dolgusunu izler.\n1. adım Boş Üçgen ise, 7. adımdaki şekil aşağıdakilerden hangisidir?",
      "options": [
        "Noktalı Sekizgen",
        "Taralı Dokuzgen",
        "Siyah Dokuzgen",
        "Boş Sekizgen"
      ],
      "correctIndex": 1,
      "explanation": "7. adımda kenar sayısı 3 + 6 = 9 (Dokuzgen) olur. Dolgu 4'lü döngüyle ilerlediğinden 7. adım (3. ile aynı) Taralı olur: Taralı Dokuzgen."
    },
    {
      "id": "s22",
      "category": "Saat Yönü",
      "difficulty": "Orta",
      "question": "Bir ok saat yönünde her adımda 90° dönüyor ve içindeki yıldız sayısı şu kurala göre değişiyor:\n• Tek adımlarda (1, 3, 5...): Yıldız sayısı +2 artar.\n• Çift adımlarda (2, 4, 6...): Yıldız sayısı −1 azalır.\nBaşlangıçta (0. adım) ok Yukarı bakıyor ve 3 yıldız içeriyorsa, 6. adımın sonunda okun yönü ve yıldız sayısı nedir?",
      "options": [
        "Aşağı - 5 yıldız",
        "Sol - 6 yıldız",
        "Sağ - 5 yıldız",
        "Aşağı - 6 yıldız"
      ],
      "correctIndex": 3,
      "explanation": "6 adım × 90° = 540° (180° net dönüş) ⇒ Yukarıdan Aşağıya döner. Yıldızlar: 3 → 5 → 4 → 6 → 5 → 7 → 6 yıldız."
    },
    {
      "id": "s23",
      "category": "Şekil Örüntüsü",
      "difficulty": "Temel",
      "question": "Bir satırda şu şekiller yan yana dizilmiştir:\n□  ▲  ○  ■  △  ●  ?\nBu dizide 14. sıradaki şekil ve rengi nedir?",
      "options": [
        "Üçgen (Beyaz)",
        "Daire (Siyah)",
        "Kare (Siyah)",
        "Üçgen (Siyah)"
      ],
      "correctIndex": 3,
      "explanation": "Dizi 6 şekillik bir periyotla tekrar eder. 14 ÷ 6 işleminden kalan 2 olduğundan 2. sıradaki Siyah Üçgen (▲) gelir."
    },
    {
      "id": "s24",
      "category": "Çizgi Ekleme",
      "difficulty": "Temel",
      "question": "Bir örüntüde her adımda bir önceki şekle 2 yeni çizgi ekleniyor.\n1. adımda 4 çizgi varsa, 10. adımdaki toplam çizgi sayısı kaçtır?",
      "options": [
        "20",
        "22",
        "24",
        "26"
      ],
      "correctIndex": 1,
      "explanation": "1. adımdan 10. adıma 9 kez 2 çizgi eklenir: 4 + (9 × 2) = 22 çizgi."
    },
    {
      "id": "s25",
      "category": "Sayı Piramidi",
      "difficulty": "Temel",
      "question": "Bir sayı piramidinde her sayının altındaki iki sayı, o sayının değerini şu kurala göre belirler:\n(Sol alt × 2) + Sağ alt = Üstteki sayı.\nEn üstte 31 sayısı vardır. Sol altındaki sayı 11 ise, sağ altındaki sayı kaçtır?",
      "options": [
        "7",
        "9",
        "11",
        "13"
      ],
      "correctIndex": 1,
      "explanation": "(11 × 2) + Sağ alt = 31 ⇒ 22 + Sağ alt = 31 ⇒ Sağ alt = 9."
    },
    {
      "id": "s26",
      "category": "Sayı Tablosu",
      "difficulty": "Orta",
      "question": "Aşağıdaki 3×3 tabloda her sütunda yukarıdan aşağıya doğru bir kural işlemektedir:\nSütun A: 3 → 10 → 31\nSütun B: 4 → 17 → 52\nSütun C: 5 → 26 → ?\n? yerine hangi sayı gelmelidir?",
      "options": [
        "77",
        "79",
        "80",
        "81"
      ],
      "correctIndex": 1,
      "explanation": "Her sütunda 2. sayı = (1. sayı)² + 1, 3. sayı ise (2. sayı × 3) + 1 kuralıyla bulunur: 26 × 3 + 1 = 79."
    },
    {
      "id": "s27",
      "category": "Yarış Sıralaması",
      "difficulty": "Zor",
      "question": "6 arkadaş (K, L, M, N, P, R) yarışı şu koşullara göre bitirmiştir:\n1. M, K'den hemen önce bitirmiştir.\n2. P, sonuncu değildir ve L'den sonra bitirmiştir.\n3. R, 3. sırada bitirmiştir.\n4. N, K'den sonra ama P'den önce bir sırada bitirmiştir.\n5. L, 1. sırada bitirmemiştir.\n1. sırada kim bitirmiştir?",
      "options": [
        "K",
        "M",
        "N",
        "R"
      ],
      "correctIndex": 1,
      "explanation": "K (M'den sonra), N (K'den sonra), P (L ve N'den sonra), R (3. sırada) ve L (1. değil) ilk sırada olamayacağından 1. sırada bitiren kişi M'dir."
    },
    {
      "id": "s28",
      "category": "Mantıksal Yerleşim",
      "difficulty": "Orta",
      "question": "Beş rafa dizilen Mavi, Sarı, Yeşil, Kırmızı ve Mor kutular için:\n1. Mavi kutu, Sarı kutunun solundadır ama bitişik değildir.\n2. Yeşil kutu, 4. raftadır.\n3. Kırmızı kutu, Mor kutunun sağındadır.\n4. Sarı kutu, 3. rafta değildir.\nSarı kutu hangi raftadır?",
      "options": [
        "1. raf",
        "2. raf",
        "4. raf",
        "5. raf"
      ],
      "correctIndex": 3,
      "explanation": "Mavi kutu Sarı'nın solunda ve bitişik olmadığı için Sarı 1. veya 2. rafta olamaz. 3. rafta olmadığı ve 4. rafta Yeşil bulunduğu için Sarı kutu 5. raftadır."
    },
    {
      "id": "s29",
      "category": "Konuşma Sırası",
      "difficulty": "Orta",
      "question": "Dört kişi (Ali, Berk, Can, Deniz) sırayla konuşmaktadır:\n1. Ali, Can'dan önce konuşmuştur.\n2. Deniz, son konuşan kişi değildir.\n3. Berk, Ali ile Deniz arasında bir zamanda konuşmuştur.\n4. Can, 2. sırada konuşmamıştır.\n1. sırada kim konuşmuştur?",
      "options": [
        "Ali",
        "Berk",
        "Can",
        "Deniz"
      ],
      "correctIndex": 0,
      "explanation": "Can Ali'den sonra olduğu için 1. olamaz; Berk Ali ile Deniz arasında olduğundan 1. olamaz. Ali – Berk – Deniz – Can sıralamasıyla 1. sırada Ali konuşur."
    },
    {
      "id": "s30",
      "category": "Sıra Mantığı",
      "difficulty": "Zor",
      "question": "Yedi kişi (A, B, C, D, E, F, G) bir sırada beklemektedir:\n1. A, tam olarak 3 kişinin önündedir.\n2. B, G'nin hemen arkasındadır.\n3. C, en öndeki kişi değildir ve D'nin önündedir.\n4. E, en arkadadır.\n5. F, C'nin hemen önündedir.\n2. sırada kim beklemektedir?",
      "options": [
        "B",
        "C",
        "F",
        "G"
      ],
      "correctIndex": 1,
      "explanation": "E = 7 ve A = 4 sabitlenir. F–C bitişik olup C, D'nin önünde olacağından tek geçerli dizilim F – C – D – A – G – B – E şeklindedir. Dolayısıyla 2. sırada C beklemektedir."
    },
    {
      "id": "s31",
      "category": "Puan Sıralaması",
      "difficulty": "Temel",
      "question": "X, Y, Z ve T kişilerinin puan sıralaması için:\n1. X, Z'den daha yüksek puan almıştır.\n2. Y, en yüksek puanı almamıştır.\n3. T, X'ten düşük ama Z'den yüksek puan almıştır.\nPuan sırasına göre (en yüksekten en düşüğe) ikinci kimdir?",
      "options": [
        "X",
        "Y",
        "Z",
        "T"
      ],
      "correctIndex": 3,
      "explanation": "X > T > Z sıralaması kesindir ve Y en yüksek puanı almadığı için 1. X'tir. T, X'ten hemen sonraki ikinci sırada yer alır."
    },
    {
      "id": "s32",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "El-Cezeri'nin Fil Saati başta olmak üzere 50'den fazla mekanik düzeneği çizimleriyle anlattığı 1206 tarihli ünlü eseri hangisidir?",
      "options": [
        "Kitâb-ül Hiyel",
        "El-Kanun fi't-Tıb",
        "Kitâb-ül Menâzır",
        "Mukaddime"
      ],
      "correctIndex": 0,
      "explanation": "El-Cezeri, mekanik biliminin başyapıtı sayılan ve kısaca Kitâb-ül Hiyel olarak bilinen eserini 1206 yılında Diyarbakır'da tamamlamıştır."
    },
    {
      "id": "s33",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Cezeri'nin Fil Saati'nde zamanı ölçen temel su mekanizması filin karnındaki haznede bulunan hangi parçadır?",
      "options": [
        "Sarkaçlı ağırlık çubuğu",
        "Altı delikli bakır kâse (tarcehar)",
        "Yaylı zemberek dişlisi",
        "Kum dolu cam huni"
      ],
      "correctIndex": 1,
      "explanation": "Filin içindeki su haznesinde yüzen delikli bakır kâse (tarcehar), altındaki küçük delikten su dolup batarak zamanı ölçer."
    },
    {
      "id": "s34",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Fil Saati'nde delikli kâsenin suyla dolup batması ve tüm düzeneği tetiklemesi kaç dakikada bir gerçekleşir?",
      "options": [
        "10 dakika",
        "15 dakika",
        "30 dakika",
        "60 dakika"
      ],
      "correctIndex": 2,
      "explanation": "Tarcehar kâsesi her 30 dakikada (yarım saatte) bir tamamen suyla dolup dibe batar ve mekanik zinciri tetikler."
    },
    {
      "id": "s35",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Fil Saati'nde yarım saat dolduğunda tokmağıyla gong'a vurarak sesli uyarı veren figür hangisidir?",
      "options": [
        "Fil bakıcısı (Mahout)",
        "Tepedeki Anka kuşu",
        "Orta kattaki kâtip",
        "İki başlı ejderha"
      ],
      "correctIndex": 0,
      "explanation": "Ejderhadan düşen bilyenin harekete geçirdiği mekanizma, filin boynundaki bakıcının (mahout) kolunu oynatarak gong'a vurmasını sağlar."
    },
    {
      "id": "s36",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Fil Saati kulesinin en tepesinde yer alıp yarım saat dolduğunda kendi ekseninde dönerek görsel işaret veren figür hangisidir?",
      "options": [
        "Aslan figürü",
        "Anka kuşu figürü",
        "Güneş saati ibresi",
        "Yel değirmeni kanadı"
      ],
      "correctIndex": 1,
      "explanation": "Kubbenin tepesindeki pirinç kuş (Anka kuşu), kâse battığında ip gerilimiyle dönerek yarım saatin dolduğunu ilan eder."
    },
    {
      "id": "s37",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Büyük mucit ve mühendis El-Cezeri, başmühendis olarak hangi devlet döneminde Diyarbakır ve Cizre çevresinde çalışmıştır?",
      "options": [
        "Artuklular",
        "Karahanlılar",
        "Gazneliler",
        "Endülüs Emevileri"
      ],
      "correctIndex": 0,
      "explanation": "El-Cezeri, yaklaşık 25 yıl boyunca Diyarbakır'daki Artuklu Sarayı'nda başmühendis olarak görev yapmıştır."
    },
    {
      "id": "s38",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Fil Saati'nde üst hazneden serbest kalıp ejderhanın ağzından aşağı yuvarlanan pirinç bilye hangi enerji dönüşümüne doğrudan örnektir?",
      "options": [
        "Kimyasal enerjinin ısıya dönüşümü",
        "Elektrik enerjisinin ışığa dönüşümü",
        "Potansiyel enerjinin kinetik enerjiye dönüşümü",
        "Ses enerjisinin manyetik enerjiye dönüşümü"
      ],
      "correctIndex": 2,
      "explanation": "Yüksekte duran pirinç bilye çekim potansiyel enerjisine sahiptir; aşağı düştükçe bu enerji hareket (kinetik) enerjisine dönüşür."
    },
    {
      "id": "s39",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "Fil Saati çok kültürlü bir bilim sembolüdür: Hint fili, Çin ejderhası ve Mısır anka kuşunun yanında su mekaniği hangi antik bilginin prensibine dayanır?",
      "options": [
        "Arşimet'in hidrostatik ve su kaldırma prensibi",
        "Pisagor'un üçgen teoremi",
        "Öklid'in paralel doğrular aksiyomu",
        "Kepler'in gezegen yasaları"
      ],
      "correctIndex": 0,
      "explanation": "El-Cezeri, delikli kâsenin yüzme-batma dengesinde Arşimet'in hidrostatik ilkelerini farklı medeniyetlerin simgeleriyle birleştirmiştir."
    },
    {
      "id": "s40",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "Delikli bakır kâse (tarcehar) suyun içinde ağırlaşıp dibe battığında üst kuledeki mekanizmayı nasıl harekete geçirir?",
      "options": [
        "Su buharı basıncı üreterek",
        "Kâseye bağlı ip ve makara sistemiyle üst çarkı çekerek",
        "Mıknatıs itme kuvvetiyle kapağı açarak",
        "Rüzgâr pervanesini döndürerek"
      ],
      "correctIndex": 1,
      "explanation": "Batan kâseye bağlı zincir/ip gerilir ve makaralar üzerinden üstteki çark ile bilye bırakma mekanizmasını çeker."
    },
    {
      "id": "s41",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "Fil Saati'nin orta bölümündeki platformda oturan kâtip figürünün elindeki kalem ne işe yarar?",
      "options": [
        "Saat başı kâğıda yazı yazar",
        "Bilyeyi ejderhanın ağzına iter",
        "Dairesel kadranda geçen dakikaları işaret eder",
        "Su haznesindeki sıcaklığı ölçer"
      ],
      "correctIndex": 2,
      "explanation": "Kâtip figürü, tarcehar kâsesi battıkça dönen eksene bağlıdır ve kalemiyle 30 dakikalık ölçekte geçen dakikaları gösterir."
    },
    {
      "id": "s42",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "Yarım saat sonunda batan kâsenin bilye mekanizması yardımıyla yeniden yüzeye çıkıp boşalması ve yeni döngüyü başlatması hangi mühendislik kavramına örnektir?",
      "options": [
        "Tek kullanımlık mekanizma",
        "Kendi kendini yenileyen geri beslemeli otomasyon",
        "Açık uçlu manuel kumanda",
        "Termal genleşme kontrolü"
      ],
      "correctIndex": 1,
      "explanation": "Kâsenin batarak tetiklediği bilye, kâseyi tekrar eğip boşaltarak döngüyü kesintisiz sürdürür; bu durum sibernetik geri beslemenin erken örneğidir."
    },
    {
      "id": "s43",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "El-Cezeri'nin su kaldırma makinelerinde kullandığı ve günümüzde otomobil motorlarında hâlâ temel görev üstlenen mekanizma hangisidir?",
      "options": [
        "Krank-biyel (dönme hareketini doğrusal harekete çeviren) mekanizma",
        "Lazer optik okuyucu",
        "Elektromanyetik röle",
        "Hidrolik disk fren"
      ],
      "correctIndex": 0,
      "explanation": "El-Cezeri'nin tanımladığı krank-biyel düzeni, dönel hareketi doğrusal piston hareketine dönüştüren modern makinelerin temel taşlarından biridir."
    },
    {
      "id": "s44",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "Fil Saati'ndeki delikli kâsenin dibindeki küçük deliğin çapı tasarım ölçüsünden iki kat büyük yapılsaydı saatin çalışması nasıl etkilenirdi?",
      "options": [
        "Kâse hiç batmazdı",
        "Kâse daha hızlı dolup batar, saat ileri giderdi",
        "Kâse daha yavaş dolup batar, saat geri kalırdı",
        "Delik çapı süreyi değiştirmezdi"
      ],
      "correctIndex": 1,
      "explanation": "Delik kesit alanı büyüdükçe birim zamanda kâseye giren su debisi artar; kâse 30 dakikadan çok önce batarak saatin ileri gitmesine yol açar."
    },
    {
      "id": "s45",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "Otomatik kontrollü su saatleri, abdest robotları ve denge sistemleri tasarladığı için El-Cezeri modern bilimde hangi alanın öncüsü kabul edilir?",
      "options": [
        "Sibernetik ve robotik",
        "Genetik mühendisliği",
        "Nükleer fizik",
        "Kuantum optiği"
      ],
      "correctIndex": 0,
      "explanation": "Kendiliğinden denge kuran ve geri besleme mantığıyla çalışan düzenekleri nedeniyle El-Cezeri sibernetik ve robotiğin öncüsü sayılır."
    },
    {
      "id": "s46",
      "category": "Cezeri & Mekanik",
      "difficulty": "Zor",
      "question": "Tarcehar kâsesinin dibindeki delikten suyun içeri dolma hızı (debisi) fiziksel olarak hangi iki büyüklüğe doğrudan bağlıdır?",
      "options": [
        "Kâsenin rengi ve filin yüksekliği",
        "Hidrostatik basınç (su derinliği farkı) ve delik kesit alanı",
        "Gong'un çapı ve kuşun kanat uzunluğu",
        "Ortamın ses düzeyi ve ışığı"
      ],
      "correctIndex": 1,
      "explanation": "Torricelli ve hidrostatik akış ilkelerine göre delikten giren su hızı, su seviyesi farkının oluşturduğu hidrostatik basınç ve delik alanıyla belirlenir."
    },
    {
      "id": "s47",
      "category": "Cezeri & Mekanik",
      "difficulty": "Zor",
      "question": "İki başlı ejderha figürünün, ağzına düşen pirinç bilyenin ağırlığıyla aşağı eğilip bilyeyi alttaki kanala aktarması hangi mekanik ilkeyi kullanır?",
      "options": [
        "Kaldıraç ve dönme momenti (tork) dengesi",
        "Bernoulli hava kaldırma kuvveti",
        "Elektrostatik çekim",
        "Sürtünmesiz manyetik askı"
      ],
      "correctIndex": 0,
      "explanation": "Ejderha kolları orta eksen etrafında dengeli bir kaldıraç gibi çalışır; bilyenin ağırlığı tork oluşturarak ejderhayı aşağı döndürür."
    },
    {
      "id": "s48",
      "category": "Cezeri & Mekanik",
      "difficulty": "Zor",
      "question": "Fil Saati'nin tarcehar kâsesi kesintisiz çalıştırıldığında bir tam günde (24 saatte) fil bakıcısı gong'a toplam kaç kez vurur?",
      "options": [
        "12 kez",
        "24 kez",
        "36 kez",
        "48 kez"
      ],
      "correctIndex": 3,
      "explanation": "Mekanizma her 30 dakikada (saatte 2 kez) gong darbesi ürettiği için 24 saatte 24 × 2 = 48 kez akustik ikaz verir."
    },
    {
      "id": "s49",
      "category": "Cezeri & Mekanik",
      "difficulty": "Zor",
      "question": "Fil Saati'nde kâtip kaleminin 30 dakikalık yayı kesintisiz taraması ile yarım saatte bir gong çalınması hangi iki zaman gösterim biçimini birleştirir?",
      "options": [
        "Sürekli (analog) dakika ölçümü ile ayrık (periyodik) yarım saat ikazı",
        "Yalnızca dijital sayısal gösterim",
        "Güneş gölgesi ile yıldız haritası",
        "Sıcaklık ölçümü ile nem ölçümü"
      ],
      "correctIndex": 0,
      "explanation": "Kâtip kadranı kesintisiz (analog) dakika akışını gösterirken, bilye ve gong mekanizması 30 dakikalık ayrık (periyodik) sesli/görsel uyarı üretir."
    },
    {
      "id": "s50",
      "category": "Cezeri & Mekanik",
      "difficulty": "Zor",
      "question": "El-Cezeri'nin 1206'da yazdığı Kitâb-ül Hiyel'deki Fil Saati'nin günümüzde müzelerde birebir çalışır biçimde yeniden üretilebilmesinin en önemli bilimsel nedeni nedir?",
      "options": [
        "Orijinal saatin Diyarbakır'da hiç bozulmadan saklanmış olması",
        "Parça oranları, malzeme bilgileri ve renkli teknik çizimlerle ayrıntılı belgelenmiş olması",
        "Modern elektrik motorlarının çizimlerde yer alması",
        "Sadece sözlü anlatımlarla nesilden nesile aktarılması"
      ],
      "correctIndex": 1,
      "explanation": "El-Cezeri, kitabında yalnızca fikirleri değil, her dişli, kâse ve bağlantı parçasının yapım aşamalarını renkli teknik çizimlerle sistematik olarak belgelemiştir."
    },
    {
      "id": "s51",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Fil Saati'nin gövdesini oluşturan Hint fili figürü, tarihsel ve sembolik olarak hangi kültürel mirası temsil eder?",
      "options": [
        "Hint uygarlığını",
        "İskandinav denizciliğini",
        "Antik Roma mimarisini",
        "Maya takvim sistemini"
      ],
      "correctIndex": 0,
      "explanation": "El-Cezeri'nin Fil Saati'nde Hint fili Hint kültürünü, ejderha Çin'i, Anka kuşu Mısır'ı, su mekaniği Yunan/Arşimet bilimini, kâtip ise İslam dünyasını simgeler."
    },
    {
      "id": "s52",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "El-Cezeri'nin tasarladığı makinelerin en belirgin ortak çalışma kaynağı aşağıdakilerden hangisidir?",
      "options": [
        "Elektrik bataryaları ve kablolar",
        "Su akışı, ağırlık, şamandıra ve dişli mekanizmaları",
        "Petrol yakıtlı içten yanmalı motorlar",
        "Güneş panelleri ve mikroçipler"
      ],
      "correctIndex": 1,
      "explanation": "13. yüzyılda elektrik veya yakıtlı motorlar yoktu; El-Cezeri suyun kaldırma kuvveti, yerçekimi ağırlıkları, şamandıralar ve pirinç dişlilerle hassas otomasyon kurmuştur."
    },
    {
      "id": "s53",
      "category": "Cezeri & Mekanik",
      "difficulty": "Temel",
      "question": "Fil Saati'nde üst kubbenin altındaki yarım daire pencerelerde renk değiştiren diskler ziyaretçilere neyi gösterir?",
      "options": [
        "Hava sıcaklığını",
        "Geçen tam ve yarım saat sayısını",
        "Rüzgârın yönünü",
        "Haznedeki suyun ağırlığını"
      ],
      "correctIndex": 1,
      "explanation": "Üst kuledeki yarım daire açıklıklardaki dönen diskler, her yarım saatte bir renk/konum değiştirerek gün içinde kaç yarım saatin geçtiğini görsel olarak izletir."
    },
    {
      "id": "s54",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "El-Cezeri'nin Fil Saati'nde bilye mekanizmasının üst haznesine günde kaç adet pirinç bilye yerleştirilerek saat kurulur?",
      "options": [
        "6 bilye",
        "12 bilye",
        "24 veya 30 bilye (gündüz/gece kurulumuna göre yarım saatlik seri)",
        "100 bilye"
      ],
      "correctIndex": 2,
      "explanation": "Her 30 dakikada bir bilye düştüğünden, 12 saatlik gündüz periyodu için 24 (mevsimsel saat ayarlarıyla 30'a kadar) bilyelik seri üst hazneye dizilerek saat kurulur."
    },
    {
      "id": "s55",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "El-Cezeri, mekanik sistemlerde sürtünmeyi azaltmak ve parçaların uzun ömürlü olmasını sağlamak için hangi malzemeyi özellikle tercih etmiştir?",
      "options": [
        "Pişmemiş kil",
        "Dövme pirinç ve bakır alaşımları",
        "Yumuşak balmumu",
        "Sadece ince kâğıt"
      ],
      "correctIndex": 1,
      "explanation": "Suyla sürekli temas eden kâse, dişli, makara ve bilyelerde paslanmaya dayanıklı ve pürüzsüz işlenebilen pirinç ile bakır alaşımları kullanılmıştır."
    },
    {
      "id": "s56",
      "category": "Cezeri & Mekanik",
      "difficulty": "Orta",
      "question": "Fil Saati'ndeki tarcehar kâsesinin tamamen battıktan sonra suyun dibinde kalmayıp tekrar boşalabilmesi için kâse nasıl hareket eder?",
      "options": [
        "Altındaki delik kendiliğinden 10 kat büyür",
        "Üstten düşen bilyenin ağırlığı kâseyi yana eğip suyunu boşaltır ve tekrar yüzmesini sağlar",
        "Su haznesi tamamen buharlaşır",
        "Filin hortumu suyu dışarı pompalar"
      ],
      "correctIndex": 1,
      "explanation": "Düşen bilye mekanik kaldıraçla batan kâseyi eğerek içindeki suyun hazneye boşalmasını sağlar; hafifleyen kâse tekrar yüzeye çıkarak yeni 30 dakikalık ölçümü başlatır."
    },
    {
      "id": "s57",
      "category": "Cezeri & Mekanik",
      "difficulty": "Zor",
      "question": "El-Cezeri'nin Kitâb-ül Hiyel'de tanımladığı kam mili (eksantrik mil) ve su çarkı birleşimi mekanikte hangi temel dönüşümü sağlar?",
      "options": [
        "Sürekli dönme hareketini zamanlı ve periyodik vurma/kaldırma hareketine dönüştürür",
        "Ses dalgalarını ışığa dönüştürür",
        "Isı enerjisini doğrudan elektriğe çevirir",
        "Sabit bir bloğu mıknatıslar"
      ],
      "correctIndex": 0,
      "explanation": "Kam mili üzerindeki çıkıntılar eksen döndükçe belirli aralıklarla kolları itip bırakır; bu sayede düzenli dönme hareketi otomatik tokmak ve pompa vuruşlarına dönüşür."
    },
    {
      "id": "s58",
      "category": "Şekil Örüntüsü",
      "difficulty": "Zor",
      "question": "Bir dişli çark düzeneğinde 12 dişli A çarkı saat yönünde 3 tam tur dönerse, ona doğrudan bağlı 18 dişli B çarkı hangi yönde kaç tam tur döner?",
      "options": [
        "Saat yönünde 2 tur",
        "Saat yönünün tersinde 2 tur",
        "Saat yönünün tersinde 4,5 tur",
        "Saat yönünde 3 tur"
      ],
      "correctIndex": 1,
      "explanation": "Birbirine temas eden iki dişli zıt yönde döner. Toplam geçen diş sayısı 12 × 3 = 36 olduğundan, 18 dişli B çarkı saat yönünün tersinde 36 ÷ 18 = 2 tam tur döner."
    },
    {
      "id": "s59",
      "category": "Saat Yönü",
      "difficulty": "Zor",
      "question": "Bir saat kadranında kâtip kalemi 0. dakikada Kuzey'i (12'yi) gösteriyor ve her 5 dakikada saat yönünde 60° dönüyorsa, 25. dakikanın sonunda hangi yönü gösterir?",
      "options": [
        "Kuzey (0°)",
        "Doğu (90°)",
        "Güney (180°)",
        "Kuzeybatı (300°)"
      ],
      "correctIndex": 3,
      "explanation": "25 dakika içinde 25 ÷ 5 = 5 adım gerçekleşir. Toplam dönüş 5 × 60° = 300° (saat yönünde) olur; bu da Kuzey'den 60° gerideki 300° (Kuzeybatı / saat 10 yönü) demektir."
    },
    {
      "id": "s60",
      "category": "Şekil ve Örüntü Dizileri",
      "difficulty": "Zor",
      "question": "Bir çark üzerindeki 4 işaret sırayla K → L → M → N yönünde yerleşmiştir. Her hamlede çark saat yönünde 90° dönüyor ve her 3. hamlede fazladan 180° ters çevriliyor. 6. hamle sonunda başlangıçta üstte olan K işareti nereye gelir?",
      "options": [
        "Üstte (0°)",
        "Sağda (90°)",
        "Altta (180°)",
        "Solda (270°)"
      ],
      "correctIndex": 2,
      "explanation": "6 hamlede normal dönüş 6 × 90° = 540° ≡ 180°. Ayrıca 3. ve 6. hamlelerde iki kez 180° eklenir: 2 × 180° = 360° ≡ 0°. Toplam net dönüş 180° olduğundan K işareti altta yer alır."
    }
  ];

  /* ==========================================================================
     ÇEKİRDEK DURUM VE CevapIsle(durum, oyuncu, secenekId)
     ========================================================================== */
  function createInitialDurum() {
    return {
      status: STATUS_PLAYING,
      pos: 0,
      activePlayer: 'A',
      blocked: { A: false, B: false },
      questionIndex: 0,
      winner: null
    };
  }

  function Rakip(oyuncu) {
    return oyuncu === 'A' ? 'B' : 'A';
  }

  function AktifSoru(durum, soruListesi) {
    if (!soruListesi.length) return null;
    return soruListesi[durum.questionIndex % soruListesi.length];
  }

  function CevapIsle(durum, oyuncu, secenekId, soruListesi = uiState.questions) {
    if (durum.status !== STATUS_PLAYING) return durum;

    if (durum.blocked[oyuncu] === true) {
      durum.blocked[oyuncu] = false;
      durum.activePlayer = Rakip(oyuncu);
      return durum;
    }

    const soru = AktifSoru(durum, soruListesi);
    if (!soru) return durum;

    const dogruId = soru.dogruId !== undefined ? soru.dogruId : soru.correctIndex;
    if (secenekId === dogruId) {
      if (oyuncu === 'A') durum.pos = Math.min(N, durum.pos + 1);
      else durum.pos = Math.max(-N, durum.pos - 1);
      durum.blocked[oyuncu] = false;
    } else {
      durum.blocked[oyuncu] = true;
    }

    if (durum.pos >= N) {
      durum.status = STATUS_FINISHED;
      durum.winner = 'A';
    } else if (durum.pos <= -N) {
      durum.status = STATUS_FINISHED;
      durum.winner = 'B';
    } else {
      durum.questionIndex = (durum.questionIndex + 1) % soruListesi.length;
      durum.activePlayer = Rakip(oyuncu);
    }

    return durum;
  }

  /* ==========================================================================
     UYGULAMA DURUMU
     ========================================================================== */
  const uiState = {
    durum: createInitialDurum(),
    mode: 'duel',
    winTarget: 5,
    awaitingContinue: false,
    prevPos: 0,
    buildLevel: 0,
    turnNumber: 1,
    allQuestions: [],
    questions: [],
    soundEnabled: true,
    settings: {
      theme: 'parchment',
      font: 'manuscript',
      soundEnabled: true,
      volume: 0.8,
      eduHints: true,
      kioskMode: false,
      winTarget: 5,
      soloDurationSec: 90,
      botLevel: 'kalfa'
    },
    filters: {
      diff: 'all',
      cat: 'all'
    },
    bot: {
      level: 'kalfa',
      timerId: null,
      thinking: false,
      pausedBySettings: false
    },
    jokers: {
      A: { shield: true, hint: true, sabotage: true },
      B: { shield: true, hint: true, sabotage: true },
      armedShield: false,
      eliminatedIndices: []
    },
    streaks: { A: 0, B: 0 },
    forcingLock: false,
    sabotageTarget: null,
    sabotageActiveFor: null,
    missedQuestions: [],
    usedQuestionIds: new Set(),
    mechSim: {
      active: false,
      step: 0,
      timerId: null
    },
    scienceTab: 'mech',
    hydroLab: {
      diameterMm: HYDRO_LAB_DEFAULTS.diameterMm,
      massG: HYDRO_LAB_DEFAULTS.massG,
      progress: 0,
      userPaused: false,
      rafId: null,
      lastFrameTs: 0,
      lastClockText: ''
    },
    speechActive: false,
    speechSource: null, // 'mech' | 'question' | 'split' | null
    speechToken: 0,
    speechQuestionKey: '',
    speechStartedAt: 0,
    speechWatchdogId: null,
    activeUtterance: null,
    speakUnsupportedTimer: null,
    speakUnsupportedSavedNote: null,
    displayedQuestion: null,
    preferredTrVoice: null,
    achievements: {
      unlocked: [],
      cezeriCorrectIds: []
    },
    fairStats: {
      totalGames: 0,
      totalAnswered: 0,
      totalCorrect: 0
    },
    achievementToastTimer: null,
    kiosk: {
      idleSec: 0,
      timerId: null,
      toastVisible: false
    },
    lastSoloElapsedMs: 0,
    soloScoreSaved: false,
    certificate: {
      snapshot: null,
      customName: '',
      nameTouchedByUser: false,
      style: 'parchment',
      userPickedStyle: false,
      exporting: false,
      fontsHooked: false
    },
    autoSimTimer: null,
    victoryTimerId: null,
    gearRotation: 0,
    inlineStatus: '',
    currentRoute: '#/ana-menu',
    splitFeedback: null, // { player: 'A'|'B', text: string, good: boolean }
    stats: {
      A: { correct: 0, wrong: 0, locks: 0 },
      B: { correct: 0, wrong: 0, locks: 0 }
    },
    solo: {
      durationSec: 90,
      remainingMs: 90000,
      variant: 'classic',
      faultRemainingMs: 15000,
      faultCount: 0,
      running: false,
      paused: false,
      lastTick: 0,
      finished: false,
      won: false,
      wrongCount: 0,
      correctCount: 0,
      timerId: null,
      rafId: null,
      bestCacheKey: '',
      bestCacheText: '—',
      lastTimerText: '',
      lastUrgent: null,
      lastWrongCount: -1,
      lastFaultSec: -1,
      lastFaultVisible: null,
      lastFaultUrgent: null
    },
    online: {
      peer: null,
      conn: null,
      role: null,
      roomCode: '',
      status: 'idle',
      epoch: 0,
      pendingAction: false,
      connectTimer: null,
      heartbeatTimer: null,
      lastPongAt: 0,
      icePc: null,
      iceHandler: null
    }
  };

  window.CevapIsle = CevapIsle;
  window.Rakip = Rakip;
  window.AktifSoru = (d) => AktifSoru(d || uiState.durum, uiState.questions);
  window.getFilSaatiDurum = () => ({
    ...uiState.durum,
    blocked: { ...uiState.durum.blocked },
    buildLevel: uiState.buildLevel
  });

  // DOM Referansları
  const dom = {
    appShell: document.getElementById('appShell'),
    standardLayout: document.getElementById('standardLayout'),
    mobileSplitArena: document.getElementById('mobileSplitArena'),

    // Giriş Ekranı
    startScreen: document.getElementById('startScreen'),
    startHomeView: document.getElementById('startHomeView'),
    startModeView: document.getElementById('startModeView'),
    startSoloTimeView: document.getElementById('startSoloTimeView'),
    startPlayBtn: document.getElementById('startPlayBtn'),
    startInspectBtn: document.getElementById('startInspectBtn'),
    startHowToBtn: document.getElementById('startHowToBtn'),
    startSettingsBtn: document.getElementById('startSettingsBtn'),
    startPhoneQrBtn: document.getElementById('startPhoneQrBtn'),
    startBadgesBtn: document.getElementById('startBadgesBtn'),
    homeBadgesCount: document.getElementById('homeBadgesCount'),
    achievementsModal: document.getElementById('achievementsModal'),
    achievementsProgressTag: document.getElementById('achievementsProgressTag'),
    achievementsGrid: document.getElementById('achievementsGrid'),
    closeAchievementsBtn: document.getElementById('closeAchievementsBtn'),
    closeAchievementsXBtn: document.getElementById('closeAchievementsXBtn'),
    achievementToast: document.getElementById('achievementToast'),
    howToModal: document.getElementById('howToModal'),
    howToWinRuleTitle: document.getElementById('howToWinRuleTitle'),
    closeHowToBtn: document.getElementById('closeHowToBtn'),
    closeHowToXBtn: document.getElementById('closeHowToXBtn'),
    phoneQrModal: document.getElementById('phoneQrModal'),
    phoneQrSvg: document.getElementById('phoneQrSvg'),
    phoneQrUrlText: document.getElementById('phoneQrUrlText'),
    phoneQrCopyBtn: document.getElementById('phoneQrCopyBtn'),
    closePhoneQrBtn: document.getElementById('closePhoneQrBtn'),
    closePhoneQrXBtn: document.getElementById('closePhoneQrXBtn'),
    modeViewSettingsBtn: document.getElementById('modeViewSettingsBtn'),
    backToHomeBtn: document.getElementById('backToHomeBtn'),
    backToModesBtn: document.getElementById('backToModesBtn'),
    startSoloPreviewTime: document.getElementById('startSoloPreviewTime'),
    startSoloSecReadout: document.getElementById('startSoloSecReadout'),
    startSoloRange: document.getElementById('startSoloRange'),
    startSoloVariantDesc: document.getElementById('startSoloVariantDesc'),
    startSoloLaunchBtn: document.getElementById('startSoloLaunchBtn'),

    // Sade Üst Çubuk
    homeMenuBtn: document.getElementById('homeMenuBtn'),
    activeModePill: document.getElementById('activeModePill'),
    headerSettingsBtn: document.getElementById('headerSettingsBtn'),
    resetBtn: document.getElementById('resetBtn'),

    // Ayarlar
    settingsModal: document.getElementById('settingsModal'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    closeSettingsXBtn: document.getElementById('closeSettingsXBtn'),
    settingsSoundToggle: document.getElementById('settingsSoundToggle'),
    settingsVolumeSlider: document.getElementById('settingsVolumeSlider'),
    settingsVolumeValue: document.getElementById('settingsVolumeValue'),
    settingsTestSoundBtn: document.getElementById('settingsTestSoundBtn'),
    settingsEduHintsToggle: document.getElementById('settingsEduHintsToggle'),
    settingsKioskToggle: document.getElementById('settingsKioskToggle'),
    clearLeaderboardBtn: document.getElementById('clearLeaderboardBtn'),
    clearLbConfirmBox: document.getElementById('clearLbConfirmBox'),
    clearLbConfirmText: document.getElementById('clearLbConfirmText'),
    clearLbPinInput: document.getElementById('clearLbPinInput'),
    clearLbConfirmBtn: document.getElementById('clearLbConfirmBtn'),
    clearLbCancelBtn: document.getElementById('clearLbCancelBtn'),
    clearLbErrorText: document.getElementById('clearLbErrorText'),
    fairStatsLine: document.getElementById('fairStatsLine'),
    kioskToast: document.getElementById('kioskToast'),

    // Ana Menü Liderlik & Filtreler
    homeLeaderboardBox: document.getElementById('homeLeaderboardBox'),
    homeLeaderboardList: document.getElementById('homeLeaderboardList'),
    filterAccordion: document.getElementById('filterAccordion'),
    filterSummaryTag: document.getElementById('filterSummaryTag'),
    filterPoolCount: document.getElementById('filterPoolCount'),

    // SVG & İnşa
    clockColumn: document.querySelector('.clock-column'),
    clockStage: document.querySelector('.clock-stage'),
    elephantClockSvg: document.getElementById('elephantClockSvg'),
    buildStageLabel: document.getElementById('buildStageLabel'),
    axisReadoutBadge: document.getElementById('axisReadoutBadge'),
    buildPipsRow: document.getElementById('buildPipsRow'),
    zoneHeaderTopText: document.getElementById('zoneHeaderTopText'),
    zoneHeaderBottomText: document.getElementById('zoneHeaderBottomText'),
    scaleTicksGroup: document.getElementById('scaleTicksGroup'),
    axisFillBar: document.getElementById('axisFillBar'),
    positionPointer: document.getElementById('positionPointer'),
    pointerCore: document.getElementById('pointerCore'),
    movementTrailGroup: document.getElementById('movementTrailGroup'),
    movementTrailLine: document.getElementById('movementTrailLine'),
    prevPositionGhost: document.getElementById('prevPositionGhost'),
    clockGear: document.getElementById('clockGear'),
    dragonArms: document.getElementById('dragonArms'),
    scribeStylus: document.getElementById('scribeStylus'),
    birdFigure: document.getElementById('birdFigure'),
    birdHalo: document.getElementById('birdHalo'),
    tarceharBowl: document.getElementById('tarceharBowl'),
    mahoutFigure: document.getElementById('mahoutFigure'),
    simFloatRope: document.getElementById('simFloatRope'),
    simMarble: document.getElementById('simMarble'),
    simGongWave: document.getElementById('simGongWave'),

    // Solo Şeridi
    soloPanel: document.getElementById('soloPanel'),
    soloTimerBox: document.getElementById('soloTimerBox'),
    soloTimerDisplay: document.getElementById('soloTimerDisplay'),
    soloTimerFill: document.getElementById('soloTimerFill'),
    soloPartsCount: document.getElementById('soloPartsCount'),
    soloFaultBadge: document.getElementById('soloFaultBadge'),
    soloWrongCount: document.getElementById('soloWrongCount'),
    soloBestRecord: document.getElementById('soloBestRecord'),

    // Online Paneli
    onlinePanel: document.getElementById('onlinePanel'),
    onlineStatusBadge: document.getElementById('onlineStatusBadge'),
    onlineLobbyControls: document.getElementById('onlineLobbyControls'),
    onlineCreateBtn: document.getElementById('onlineCreateBtn'),
    onlineRoomInput: document.getElementById('onlineRoomInput'),
    onlineJoinBtn: document.getElementById('onlineJoinBtn'),
    onlineActiveBar: document.getElementById('onlineActiveBar'),
    onlineRoomCodeText: document.getElementById('onlineRoomCodeText'),
    onlineRoleText: document.getElementById('onlineRoleText'),
    onlineCopyCodeBtn: document.getElementById('onlineCopyCodeBtn'),
    onlineCopyLinkBtn: document.getElementById('onlineCopyLinkBtn'),
    onlineDisconnectBtn: document.getElementById('onlineDisconnectBtn'),
    onlineQrWrap: document.getElementById('onlineQrWrap'),
    onlineQrSvg: document.getElementById('onlineQrSvg'),
    onlineHintText: document.getElementById('onlineHintText'),
    botPanel: document.getElementById('botPanel'),
    botStatusLabel: document.getElementById('botStatusLabel'),
    onlineWaitGate: document.getElementById('onlineWaitGate'),
    onlineWaitTitle: document.getElementById('onlineWaitTitle'),
    onlineWaitDesc: document.getElementById('onlineWaitDesc'),

    // Oyuncu Kartları
    playersStrip: document.getElementById('playersStrip'),
    playerNameA: document.getElementById('playerNameA'),
    playerNameB: document.getElementById('playerNameB'),
    cardA: document.getElementById('cardPlayerA'),
    cardB: document.getElementById('cardPlayerB'),
    turnTagA: document.getElementById('turnTagA'),
    turnTagB: document.getElementById('turnTagB'),
    streakBadgeA: document.getElementById('streakBadgeA'),
    streakBadgeB: document.getElementById('streakBadgeB'),
    lockBadgeA: document.getElementById('lockBadgeA'),
    lockBadgeB: document.getElementById('lockBadgeB'),
    distLabelA: document.getElementById('distLabelA'),
    distLabelB: document.getElementById('distLabelB'),
    deltaFlashA: document.getElementById('deltaFlashA'),
    deltaFlashB: document.getElementById('deltaFlashB'),
    meterFillA: document.getElementById('meterFillA'),
    meterFillB: document.getElementById('meterFillB'),

    // Simülasyon
    simPanel: document.getElementById('simPanel'),
    simStateLabel: document.getElementById('simStateLabel'),
    simACorrectBtn: document.getElementById('simACorrectBtn'),
    simAWrongBtn: document.getElementById('simAWrongBtn'),
    simBCorrectBtn: document.getElementById('simBCorrectBtn'),
    simBWrongBtn: document.getElementById('simBWrongBtn'),
    simResolveBlockBtn: document.getElementById('simResolveBlockBtn'),
    simAutoPlayBtn: document.getElementById('simAutoPlayBtn'),

    // Soru & Kilit
    blockedTurnBox: document.getElementById('blockedTurnBox'),
    blockedTurnTitle: document.getElementById('blockedTurnTitle'),
    blockedTurnDesc: document.getElementById('blockedTurnDesc'),
    resolveBlockBtn: document.getElementById('resolveBlockBtn'),
    forceLockBtn: document.getElementById('forceLockBtn'),
    questionContentWrap: document.getElementById('questionContentWrap'),
    questionNumberTag: document.getElementById('questionNumberTag'),
    questionCategoryTag: document.getElementById('questionCategoryTag'),
    inlineStatusNote: document.getElementById('inlineStatusNote'),
    jokerBar: document.getElementById('jokerBar'),
    jokerShieldBtn: document.getElementById('jokerShieldBtn'),
    jokerHintBtn: document.getElementById('jokerHintBtn'),
    jokerSabotageBtn: document.getElementById('jokerSabotageBtn'),
    soloNoteBanner: document.getElementById('soloNoteBanner'),
    questionText: document.getElementById('questionText'),
    questionSpeakBtn: document.getElementById('questionSpeakBtn'),
    optionsList: document.getElementById('optionsList'),
    feedbackBox: document.getElementById('feedbackBox'),
    feedbackTitle: document.getElementById('feedbackTitle'),
    feedbackImpact: document.getElementById('feedbackImpact'),
    feedbackExplanation: document.getElementById('feedbackExplanation'),
    nextTurnBtn: document.getElementById('nextTurnBtn'),
    postGameCard: document.getElementById('postGameCard'),
    postGameTitle: document.getElementById('postGameTitle'),
    postGameDesc: document.getElementById('postGameDesc'),
    scienceTabsBar: document.getElementById('scienceTabsBar'),
    scienceTabMech: document.getElementById('scienceTabMech'),
    scienceTabSymbols: document.getElementById('scienceTabSymbols'),
    scienceTabMath: document.getElementById('scienceTabMath'),
    hydroLab: document.getElementById('hydroLab'),
    hydroStatusBadge: document.getElementById('hydroStatusBadge'),
    hydroResetBtn: document.getElementById('hydroResetBtn'),
    hydroTankSvg: document.getElementById('hydroTankSvg'),
    hydroSvgRope: document.getElementById('hydroSvgRope'),
    hydroSvgSinkPulse: document.getElementById('hydroSvgSinkPulse'),
    hydroSvgBowl: document.getElementById('hydroSvgBowl'),
    hydroSvgInnerWater: document.getElementById('hydroSvgInnerWater'),
    hydroSvgJet: document.getElementById('hydroSvgJet'),
    hydroSvgHole: document.getElementById('hydroSvgHole'),
    hydroSimClock: document.getElementById('hydroSimClock'),
    hydroPlayBtn: document.getElementById('hydroPlayBtn'),
    hydroPeriodValue: document.getElementById('hydroPeriodValue'),
    hydroDeltaPill: document.getElementById('hydroDeltaPill'),
    hydroRulerNeedle: document.getElementById('hydroRulerNeedle'),
    hydroDailyCycles: document.getElementById('hydroDailyCycles'),
    hydroDriftValue: document.getElementById('hydroDriftValue'),
    hydroVerdictText: document.getElementById('hydroVerdictText'),
    hydroDiameterRange: document.getElementById('hydroDiameterRange'),
    hydroDiameterOut: document.getElementById('hydroDiameterOut'),
    hydroMassRange: document.getElementById('hydroMassRange'),
    hydroMassOut: document.getElementById('hydroMassOut'),
    hydroVarIndepVal: document.getElementById('hydroVarIndepVal'),
    hydroVarDepVal: document.getElementById('hydroVarDepVal'),
    mechSimPanel: document.getElementById('mechSimPanel'),
    mechSimStepBadge: document.getElementById('mechSimStepBadge'),
    mechSimPhysicsBadge: document.getElementById('mechSimPhysicsBadge'),
    mechSimStepTitle: document.getElementById('mechSimStepTitle'),
    mechSimStepDesc: document.getElementById('mechSimStepDesc'),
    mechSimPrevBtn: document.getElementById('mechSimPrevBtn'),
    mechSimAutoBtn: document.getElementById('mechSimAutoBtn'),
    mechSimNextBtn: document.getElementById('mechSimNextBtn'),
    mechSimSpeakBtn: document.getElementById('mechSimSpeakBtn'),
    mechSimStartBtn: document.getElementById('mechSimStartBtn'),
    partInspectorCard: document.getElementById('partInspectorCard'),
    partInspectorPhysics: document.getElementById('partInspectorPhysics'),
    partInspectorName: document.getElementById('partInspectorName'),
    partInspectorDesc: document.getElementById('partInspectorDesc'),
    postGameCertBtn: document.getElementById('postGameCertBtn'),
    postGameReplayBtn: document.getElementById('postGameReplayBtn'),
    postGameHomeBtn: document.getElementById('postGameHomeBtn'),

    // Mobil 2 Bölmeli
    splitClockPane: document.getElementById('splitClockPane'),
    splitClockMount: document.getElementById('splitClockMount'),
    splitAxisReadout: document.getElementById('splitAxisReadout'),
    splitClockEndA: document.getElementById('splitClockEndA'),
    splitClockEndB: document.getElementById('splitClockEndB'),
    splitPipsRow: document.getElementById('splitPipsRow'),
    splitHalfA: document.getElementById('splitHalfA'),
    splitHalfB: document.getElementById('splitHalfB'),
    splitPlayerTitleA: document.getElementById('splitPlayerTitleA'),
    splitPlayerTitleB: document.getElementById('splitPlayerTitleB'),
    splitStatusA: document.getElementById('splitStatusA'),
    splitStatusB: document.getElementById('splitStatusB'),
    splitJokerBarA: document.getElementById('splitJokerBarA'),
    splitJokerBarB: document.getElementById('splitJokerBarB'),
    splitJokerShieldA: document.getElementById('splitJokerShieldA'),
    splitJokerHintA: document.getElementById('splitJokerHintA'),
    splitJokerShieldB: document.getElementById('splitJokerShieldB'),
    splitJokerHintB: document.getElementById('splitJokerHintB'),
    splitBodyA: document.getElementById('splitBodyA'),
    splitBodyB: document.getElementById('splitBodyB'),
    splitBuildText: document.getElementById('splitBuildText'),
    splitResetBtn: document.getElementById('splitResetBtn'),
    exitSplitBtn: document.getElementById('exitSplitBtn'),

    // Bitiş Modalı
    victoryModal: document.getElementById('victoryModal'),
    victoryEyebrow: document.getElementById('victoryEyebrow'),
    victoryCrest: document.getElementById('victoryCrest'),
    victoryTitle: document.getElementById('victoryTitle'),
    victorySubtitle: document.getElementById('victorySubtitle'),
    finalAxisBar: document.getElementById('finalAxisBar'),
    finalAxisEndA: document.getElementById('finalAxisEndA'),
    finalAxisEndB: document.getElementById('finalAxisEndB'),
    finalAxisMarker: document.getElementById('finalAxisMarker'),
    finalComparisonGrid: document.getElementById('finalComparisonGrid'),
    finalCardA: document.getElementById('finalCardA'),
    finalCardB: document.getElementById('finalCardB'),
    finalCardTitleA: document.getElementById('finalCardTitleA'),
    finalCardTitleB: document.getElementById('finalCardTitleB'),
    finalOutcomeA: document.getElementById('finalOutcomeA'),
    finalOutcomeB: document.getElementById('finalOutcomeB'),
    finalStatusTextA: document.getElementById('finalStatusTextA'),
    finalStatusTextB: document.getElementById('finalStatusTextB'),
    finalRecordA: document.getElementById('finalRecordA'),
    finalRecordB: document.getElementById('finalRecordB'),
    finalAccuracyA: document.getElementById('finalAccuracyA'),
    finalAccuracyB: document.getElementById('finalAccuracyB'),
    finalLocksA: document.getElementById('finalLocksA'),
    finalLocksB: document.getElementById('finalLocksB'),
    soloFinalCard: document.getElementById('soloFinalCard'),
    soloFinalParts: document.getElementById('soloFinalParts'),
    soloFinalElapsed: document.getElementById('soloFinalElapsed'),
    soloFinalRemaining: document.getElementById('soloFinalRemaining'),
    soloFinalRecord: document.getElementById('soloFinalRecord'),
    soloFinalBest: document.getElementById('soloFinalBest'),
    soloLeaderboardForm: document.getElementById('soloLeaderboardForm'),
    soloPlayerNameInput: document.getElementById('soloPlayerNameInput'),
    soloSaveScoreBtn: document.getElementById('soloSaveScoreBtn'),
    soloSaveStatus: document.getElementById('soloSaveStatus'),
    missedSummaryDetails: document.getElementById('missedSummaryDetails'),
    missedSummaryTitle: document.getElementById('missedSummaryTitle'),
    missedSummaryList: document.getElementById('missedSummaryList'),
    victoryCertBanner: document.getElementById('victoryCertBanner'),
    victoryCertSub: document.getElementById('victoryCertSub'),
    victoryCertBtn: document.getElementById('victoryCertBtn'),
    certificateModal: document.getElementById('certificateModal'),
    closeCertXBtn: document.getElementById('closeCertXBtn'),
    closeCertBtn: document.getElementById('closeCertBtn'),
    certNameForm: document.getElementById('certNameForm'),
    certRecipientInput: document.getElementById('certRecipientInput'),
    certClearNameBtn: document.getElementById('certClearNameBtn'),
    certificateCanvas: document.getElementById('certificateCanvas'),
    certDownloadBtn: document.getElementById('certDownloadBtn'),
    certDownloadStatus: document.getElementById('certDownloadStatus'),
    playAgainBtn: document.getElementById('playAgainBtn'),
    victoryHomeBtn: document.getElementById('victoryHomeBtn'),
    inspectBoardBtn: document.getElementById('inspectBoardBtn')
  };

  /* ==========================================================================
     SES MOTORU (Web Audio API)
     ========================================================================== */
  let audioCtx = null;

  function playMechanicalSound(type) {
    if (!uiState.soundEnabled || uiState.settings.volume <= 0) return;
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') {
        const resumed = audioCtx.resume();
        if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
      }

      const vol = Math.max(0.01, uiState.settings.volume);
      const now = audioCtx.currentTime;

      const playBronzeGong = (startOffset = 0, level = 1) => {
        const t0 = now + startOffset;
        [
          { freq: 196, amp: 0.14, dur: 1.15, wave: 'sine' },
          { freq: 293.66, amp: 0.08, dur: 0.85, wave: 'triangle' },
          { freq: 466.16, amp: 0.05, dur: 0.62, wave: 'sine' },
          { freq: 618, amp: 0.03, dur: 0.4, wave: 'sine' }
        ].forEach((p) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = p.wave;
          o.frequency.setValueAtTime(p.freq, t0);
          o.frequency.exponentialRampToValueAtTime(p.freq * 0.985, t0 + p.dur);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(p.amp * vol * level, t0 + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + p.dur);
          o.connect(g);
          g.connect(audioCtx.destination);
          o.start(t0);
          o.stop(t0 + p.dur + 0.02);
        });
      };

      if (type === 'gong') {
        playBronzeGong(0, 1);
        return;
      }

      if (type === 'water') {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(520, now);
        o.frequency.exponentialRampToValueAtTime(1040, now + 0.085);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11 * vol, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(now);
        o.stop(now + 0.17);
        return;
      }

      if (type === 'gear') {
        [0, 0.055].forEach((offset, idx) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(idx === 0 ? 860 : 620, now + offset);
          o.frequency.exponentialRampToValueAtTime(240, now + offset + 0.04);
          g.gain.setValueAtTime(0.075 * vol, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
          o.connect(g);
          g.connect(audioCtx.destination);
          o.start(now + offset);
          o.stop(now + offset + 0.05);
        });
        return;
      }

      if (type === 'streak') {
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, now + idx * 0.065);
          g.gain.setValueAtTime(0.095 * vol, now + idx * 0.065);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.34);
          o.connect(g);
          g.connect(audioCtx.destination);
          o.start(now + idx * 0.065);
          o.stop(now + idx * 0.065 + 0.36);
        });
        return;
      }

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'correct') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(528, now);
        osc.frequency.exponentialRampToValueAtTime(792, now + 0.14);
        gain.gain.setValueAtTime(0.1 * vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.29);
      } else if (type === 'wrong') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(195, now);
        osc.frequency.exponentialRampToValueAtTime(118, now + 0.18);
        gain.gain.setValueAtTime(0.075 * vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (type === 'unlock') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.12);
        gain.gain.setValueAtTime(0.07 * vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (type === 'win') {
        playBronzeGong(0, 0.72);
        [440, 554.37, 659.25].forEach((f, idx) => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, now + idx * 0.09);
          g.gain.setValueAtTime(0.085 * vol, now + idx * 0.09);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.65);
          o.connect(g);
          g.connect(audioCtx.destination);
          o.start(now + idx * 0.09);
          o.stop(now + idx * 0.09 + 0.66);
        });
      }
    } catch (_) {}
  }

  /* ==========================================================================
     YARDIMCILAR
     ========================================================================== */
  function formatSigned(val) {
    if (val > 0) return `+${val}`;
    if (val < 0) return `−${Math.abs(val)}`;
    return '0';
  }

  function formatTimeMs(ms) {
    const safeMs = Number.isFinite(Number(ms)) ? Number(ms) : 0;
    const clamped = Math.max(0, Math.ceil(safeMs / 1000));
    const min = Math.floor(clamped / 60);
    const sec = clamped % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function posToY(pos) {
    return AXIS_CENTER_Y - pos * (AXIS_HALF_SPAN_PX / N);
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Zorunlu senkron reflow (offsetWidth) olmadan, zamanlayıcı çakışmasız geçici sınıf tetikleyici
  const tempClassMap = new WeakMap();

  function triggerTempClass(el, className, durationMs = 600) {
    if (!el) return;
    let entryMap = tempClassMap.get(el);
    if (!entryMap) {
      entryMap = new Map();
      tempClassMap.set(el, entryMap);
    }
    const prev = entryMap.get(className);
    if (prev) {
      if (prev.raf1) window.cancelAnimationFrame(prev.raf1);
      if (prev.raf2) window.cancelAnimationFrame(prev.raf2);
      if (prev.timer) window.clearTimeout(prev.timer);
    }
    el.classList.remove(className);
    const state = { raf1: 0, raf2: 0, timer: 0 };
    entryMap.set(className, state);
    state.raf1 = window.requestAnimationFrame(() => {
      state.raf1 = 0;
      state.raf2 = window.requestAnimationFrame(() => {
        state.raf2 = 0;
        el.classList.add(className);
        state.timer = window.setTimeout(() => {
          el.classList.remove(className);
          if (entryMap.get(className) === state) entryMap.delete(className);
        }, durationMs);
      });
    });
  }

  function showDeltaChip(el, text, variant) {
    el.textContent = text;
    el.className = `delta-chip is-visible ${variant}`;
  }

  function clearDeltaChips() {
    dom.deltaFlashA.className = 'delta-chip';
    dom.deltaFlashA.textContent = '';
    dom.deltaFlashB.className = 'delta-chip';
    dom.deltaFlashB.textContent = '';
  }

  function isMobileViewport() {
    return window.innerWidth <= 900;
  }

  function oyuncuLocative(p) {
    return p === 'A' ? "Oyuncu A'da" : "Oyuncu B'de";
  }

  function oyuncuDative(p) {
    return p === 'A' ? "Oyuncu A'ya" : "Oyuncu B'ye";
  }

  // Soru/seçenek metinleri innerHTML ile basılırken `<`, `>` ve `&` karakterleri düzeni bozmasın
  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function copyTextSafely(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
      }
    } catch (_) {}
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  /* ==========================================================================
     FİL SAATİ 0..6 İNŞA VE -5..+5 EKSENİ
     ========================================================================== */
  function buildScaleTicks() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const frag = document.createDocumentFragment();

    for (let val = N; val >= -N; val -= 1) {
      const y = posToY(val);
      const g = document.createElementNS(svgNS, 'g');
      const line = document.createElementNS(svgNS, 'line');
      const isZero = val === 0;
      const isEnd = Math.abs(val) === N;
      line.setAttribute('x1', isZero ? '269' : '274');
      line.setAttribute('x2', isZero ? '304' : '299');
      line.setAttribute('y1', String(y));
      line.setAttribute('y2', String(y));
      line.setAttribute('stroke', val > 0 ? '#1A365D' : val < 0 ? '#8B2E24' : '#7D5B1F');
      line.setAttribute('stroke-width', isZero || isEnd ? '1.8' : '1.1');
      g.appendChild(line);

      const text = document.createElementNS(svgNS, 'text');
      text.setAttribute('x', '318');
      text.setAttribute('y', String(y + 4));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('fill', val > 0 ? '#1A365D' : val < 0 ? '#8B2E24' : '#5E441A');
      text.textContent = formatSigned(val);
      g.appendChild(text);

      frag.appendChild(g);
    }
    dom.scaleTicksGroup.replaceChildren(frag);
  }

  function renderBuildProgress(newlyBuiltStage = 0) {
    const level = Math.max(0, Math.min(BUILD_MAX, uiState.buildLevel));
    if (uiState.mode === 'solo' || uiState.mode === 'inspect') {
      dom.buildStageLabel.textContent = level === BUILD_MAX
        ? 'Fil Saati · Tamamlandı (6/6)'
        : `Fil Saati · ${level}/${BUILD_MAX} Parça`;
    } else {
      dom.buildStageLabel.textContent = level === BUILD_MAX
        ? `İnşa: 6/6 · Kazanma: ±${N}`
        : `Fil Saati · ${level}/${BUILD_MAX} Parça`;
    }

    for (let s = 1; s <= BUILD_MAX; s += 1) {
      const group = document.getElementById(`stage${s}`);
      if (!group) continue;
      const built = s <= level;
      group.classList.toggle('is-built', built);
      group.classList.toggle('is-unbuilt', !built);
      if (s === newlyBuiltStage) triggerTempClass(group, 'just-built', 750);
    }

    [dom.buildPipsRow, dom.splitPipsRow].forEach((row) => {
      if (!row) return;
      row.querySelectorAll('.build-pip').forEach((pip) => {
        const idx = Number(pip.dataset.pip);
        pip.classList.toggle('is-filled', idx <= level);
        if (idx === newlyBuiltStage) triggerTempClass(pip, 'is-just-filled', 600);
      });
    });

    dom.soloPartsCount.textContent = `${level} / ${BUILD_MAX}`;
    dom.splitBuildText.textContent = `${level}/${BUILD_MAX} Parça`;
  }

  function renderClockAxis() {
    const pos = uiState.durum.pos;
    const prev = uiState.prevPos;
    const targetY = posToY(pos);
    const prevY = posToY(prev);

    dom.positionPointer.setAttribute('transform', `translate(0, ${targetY})`);
    dom.pointerCore.setAttribute('fill', pos > 0 ? '#1A365D' : pos < 0 ? '#8B2E24' : '#FBF7EE');

    if (pos > 0) {
      dom.axisFillBar.setAttribute('y', String(targetY));
      dom.axisFillBar.setAttribute('height', String(AXIS_CENTER_Y - targetY));
      dom.axisFillBar.setAttribute('fill', '#1A365D');
    } else if (pos < 0) {
      dom.axisFillBar.setAttribute('y', String(AXIS_CENTER_Y));
      dom.axisFillBar.setAttribute('height', String(targetY - AXIS_CENTER_Y));
      dom.axisFillBar.setAttribute('fill', '#8B2E24');
    } else {
      dom.axisFillBar.setAttribute('y', String(AXIS_CENTER_Y));
      dom.axisFillBar.setAttribute('height', '0');
    }

    if (prev !== pos && uiState.mode !== 'solo') {
      const trailColor = pos > prev ? '#1A365D' : '#8B2E24';
      dom.movementTrailGroup.setAttribute('opacity', '1');
      dom.prevPositionGhost.setAttribute('cy', String(prevY));
      dom.prevPositionGhost.setAttribute('stroke', trailColor);
      dom.movementTrailLine.setAttribute('y1', String(prevY));
      dom.movementTrailLine.setAttribute('y2', String(targetY));
      dom.movementTrailLine.setAttribute('stroke', trailColor);
    } else {
      dom.movementTrailGroup.setAttribute('opacity', '0');
    }

    dom.clockGear.setAttribute('transform', `translate(150, 222) rotate(${uiState.gearRotation})`);
    dom.dragonArms.setAttribute('transform', `translate(150, 222) rotate(${pos * -2.6})`);
    dom.scribeStylus.setAttribute('transform', `translate(8, 12) rotate(${-pos * 7.5})`);

    const birdLift = pos > 0 ? -pos * 1.4 : 0;
    const birdScale = pos > 0 ? 1 + pos * 0.035 : 1;
    dom.birdFigure.setAttribute('transform', `translate(150, ${86 + birdLift}) scale(${birdScale.toFixed(3)})`);
    dom.birdHalo.setAttribute('opacity', pos > 0 ? String(0.35 + pos * 0.13) : '0.25');

    const bowlSink = pos < 0 ? Math.abs(pos) * 2.1 : -pos * 0.8;
    dom.tarceharBowl.setAttribute('transform', `translate(152, ${476 + bowlSink})`);
    dom.mahoutFigure.setAttribute('transform', `translate(84, 446) rotate(${pos < 0 ? Math.abs(pos) * -2.2 : 0})`);

    if (uiState.mode === 'inspect') {
      dom.axisReadoutBadge.textContent = `Adım ${uiState.mechSim.step + 1}/${MECH_SIM_STEPS.length}`;
      dom.axisReadoutBadge.className = 'axis-readout tone-a';
    } else if (uiState.mode === 'solo') {
      dom.axisReadoutBadge.textContent = `%${Math.round((uiState.buildLevel / BUILD_MAX) * 100)}`;
      dom.axisReadoutBadge.className = 'axis-readout tone-a';
    } else {
      dom.axisReadoutBadge.textContent = `Konum: ${formatSigned(pos)}`;
      dom.axisReadoutBadge.className = `axis-readout ${pos > 0 ? 'tone-a' : pos < 0 ? 'tone-b' : ''}`;
    }
    if (dom.splitAxisReadout) {
      dom.splitAxisReadout.textContent = `Konum: ${formatSigned(pos)}`;
      dom.splitAxisReadout.className = `split-axis-pill ${pos > 0 ? 'tone-a' : pos < 0 ? 'tone-b' : ''}`;
    }
  }

  /* ==========================================================================
     OYUNCU ŞERİDİ & SİMÜLE KONTROLLERİ
     ========================================================================== */
  function renderPlayerCards() {
    const { pos, status, activePlayer, blocked } = uiState.durum;
    const distA = N - pos;
    const distB = pos + N;

    dom.distLabelA.textContent = distA === 0 ? `Kazandı (+${N})` : `Hedefe ${distA} adım (+${N})`;
    dom.distLabelB.textContent = distB === 0 ? `Kazandı (−${N})` : `Hedefe ${distB} adım (−${N})`;
    const ratioA = Math.max(0, Math.min(1, (2 * N - distA) / (2 * N)));
    const ratioB = Math.max(0, Math.min(1, (2 * N - distB) / (2 * N)));
    dom.meterFillA.style.transform = `scaleX(${ratioA.toFixed(4)})`;
    dom.meterFillB.style.transform = `scaleX(${ratioB.toFixed(4)})`;

    if (uiState.mode === 'online' && uiState.online.role) {
      dom.playerNameA.textContent = uiState.online.role === 'A' ? 'Oyuncu A (Sen)' : 'Oyuncu A';
      dom.playerNameB.textContent = uiState.online.role === 'B' ? 'Oyuncu B (Sen)' : 'Oyuncu B';
    } else if (uiState.mode === 'bot') {
      dom.playerNameA.textContent = 'Oyuncu A (Sen)';
      dom.playerNameB.textContent = `Cezeri'nin Çırağı (${BOT_CONFIG[uiState.bot.level]?.label || 'Bot'})`;
    } else {
      dom.playerNameA.textContent = 'Oyuncu A';
      dom.playerNameB.textContent = 'Oyuncu B';
    }

    const isFinished = status === STATUS_FINISHED;
    const displayActive = uiState.awaitingContinue ? Rakip(activePlayer) : activePlayer;
    const isATurn = !isFinished && displayActive === 'A';
    const isBTurn = !isFinished && displayActive === 'B';

    dom.cardA.classList.toggle('is-active-turn', isATurn);
    dom.cardB.classList.toggle('is-active-turn', isBTurn);
    dom.turnTagA.classList.toggle('is-hidden', !isATurn);
    dom.turnTagB.classList.toggle('is-hidden', !isBTurn);
    dom.cardA.classList.toggle('is-locked', blocked.A);
    dom.cardB.classList.toggle('is-locked', blocked.B);
    dom.lockBadgeA.classList.toggle('is-hidden', !blocked.A);
    dom.lockBadgeB.classList.toggle('is-hidden', !blocked.B);
    dom.streakBadgeA?.classList.toggle('is-hidden', isFinished || uiState.streaks.A < 2);
    dom.streakBadgeB?.classList.toggle('is-hidden', isFinished || uiState.streaks.B < 2);
    if (dom.streakBadgeA && uiState.streaks.A >= 2) dom.streakBadgeA.textContent = `⚙ ${uiState.streaks.A}/3 Seri`;
    if (dom.streakBadgeB && uiState.streaks.B >= 2) dom.streakBadgeB.textContent = `⚙ ${uiState.streaks.B}/3 Seri`;

    updateSimControls();
  }

  function updateSimControls() {
    const { status, activePlayer, blocked, winner } = uiState.durum;
    const finished = status === STATUS_FINISHED;
    const activeIsBlocked = !finished && blocked[activePlayer] === true;
    const canA = !finished && !activeIsBlocked && activePlayer === 'A';
    const canB = !finished && !activeIsBlocked && activePlayer === 'B';

    dom.simACorrectBtn.disabled = !canA;
    dom.simAWrongBtn.disabled = !canA;
    dom.simBCorrectBtn.disabled = !canB;
    dom.simBWrongBtn.disabled = !canB;
    dom.simResolveBlockBtn.classList.toggle('is-hidden', !activeIsBlocked);

    dom.simStateLabel.textContent = finished
      ? `Kazanan: Oyuncu ${winner}`
      : activeIsBlocked
        ? `Oyuncu ${activePlayer} Kilitli`
        : `Sıra: Oyuncu ${activePlayer}`;
  }

  /* ==========================================================================
     AKTİF SORU / KİLİT EKRANI
     ========================================================================== */
  function renderActiveStage() {
    dom.blockedTurnBox.classList.add('is-hidden');
    dom.onlineWaitGate.classList.add('is-hidden');
    dom.postGameCard?.classList.add('is-hidden');
    dom.feedbackBox.classList.add('is-hidden');
    dom.feedbackBox.classList.remove('feedback-correct', 'feedback-wrong');
    dom.questionContentWrap.classList.remove('is-hidden');

    // Oyun bittiyse veya doğrudan "Fil Saatini İncele" modundaysa inceleme + simülatör kartını göster
    const isInspectMode = uiState.mode === 'inspect';
    const isSoloOver = uiState.mode === 'solo' && uiState.solo.finished;
    const isDuelOver = uiState.mode !== 'solo' && uiState.mode !== 'inspect' && uiState.durum.status === STATUS_FINISHED;
    const canInspectParts = isInspectMode || ((isSoloOver || isDuelOver) && uiState.buildLevel >= BUILD_MAX);
    dom.clockStage?.classList.toggle('is-inspectable', canInspectParts);

    if (isInspectMode || isSoloOver || isDuelOver) {
      uiState.displayedQuestion = null;
      if (uiState.speechActive && (uiState.speechSource === 'question' || uiState.speechSource === 'split')) {
        stopSpeechNarration();
      }
      dom.questionContentWrap.classList.add('is-hidden');
      if (dom.postGameCard) {
        dom.postGameCard.classList.remove('is-hidden');
        dom.postGameTitle.textContent = isInspectMode
          ? 'Fil Saati İnceleme'
          : isSoloOver
            ? (uiState.solo.won ? 'Fil Saati Tamamlandı!' : 'Süre Doldu')
            : (uiState.mode === 'bot' && uiState.durum.winner === 'B'
              ? "Cezeri'nin Çırağı Kazandı!"
              : (uiState.mode === 'online' && uiState.online.role
                ? (uiState.online.role === uiState.durum.winner
                  ? `Tebrikler, Kazandın! (Oyuncu ${uiState.durum.winner})`
                  : `Rakip Kazandı! (Oyuncu ${uiState.durum.winner})`)
                : `Oyuncu ${uiState.durum.winner} Kazandı!`));
        dom.postGameDesc.textContent = isInspectMode
          ? 'Yarım saatlik mekanizmayı adım adım çalıştırın veya soldaki saat çizimindeki parçalara dokunarak görevlerini inceleyin.'
          : isSoloOver
            ? `İnşa edilen parça: ${uiState.buildLevel} / ${BUILD_MAX}.`
            : `Final konum: ${formatSigned(uiState.durum.pos)} · Fil Saati: ${uiState.buildLevel}/${BUILD_MAX} parça.`;
        dom.mechSimStartBtn?.classList.toggle('is-hidden', uiState.buildLevel < BUILD_MAX || isInspectMode || uiState.mechSim.active);
        dom.scienceTabsBar?.classList.toggle('is-hidden', !canInspectParts);
        if (!canInspectParts) setScienceTab('mech');
        dom.partInspectorCard?.classList.toggle('is-hidden', !canInspectParts);
        if (dom.postGameReplayBtn) {
          dom.postGameReplayBtn.textContent = isInspectMode ? 'Oyuna Başla' : 'Tekrar Oyna';
        }
        syncCertificateEntryPoints();
      }
      return;
    }

    if (uiState.mode === 'online' && uiState.online.status !== 'connected') {
      uiState.displayedQuestion = null;
      if (uiState.speechActive && (uiState.speechSource === 'question' || uiState.speechSource === 'split')) {
        stopSpeechNarration();
      }
      dom.onlineWaitGate.classList.remove('is-hidden');
      dom.questionContentWrap.classList.add('is-hidden');
      if (uiState.online.status === 'waiting') {
        const isGuest = uiState.online.role === 'B';
        dom.onlineWaitTitle.textContent = isGuest
          ? `Bağlanılıyor: ${uiState.online.roomCode}`
          : `Oda Kodu: ${uiState.online.roomCode}`;
        dom.onlineWaitDesc.textContent = isGuest
          ? 'Oda kurucusuna bağlanılıyor, lütfen bekleyin...'
          : 'Arkadaşınız bu kodla veya QR kodu okutarak bağlandığında oyun başlayacak.';
      } else if (uiState.online.status === 'error') {
        dom.onlineWaitTitle.textContent = 'Bağlantı Kurulamadı';
        dom.onlineWaitDesc.textContent = dom.onlineHintText?.textContent || 'Oda kodunu kontrol edip tekrar deneyin.';
      } else {
        dom.onlineWaitTitle.textContent = 'Rakip Bekleniyor';
        dom.onlineWaitDesc.textContent = 'Yukarıdan oda kurun veya oda koduyla katılın.';
      }
      return;
    }

    const { status, activePlayer, blocked, questionIndex } = uiState.durum;
    if (uiState.mode !== 'solo' && status === STATUS_PLAYING && blocked[activePlayer] && !uiState.forcingLock) {
      uiState.displayedQuestion = null;
      if (uiState.speechActive && (uiState.speechSource === 'question' || uiState.speechSource === 'split')) {
        stopSpeechNarration();
      }
      const nextPlayer = Rakip(activePlayer);
      const isBotTurn = uiState.mode === 'bot' && activePlayer === 'B';
      const isMyTurn = !isBotTurn && (uiState.mode !== 'online' || uiState.online.role === activePlayer);
      dom.blockedTurnBox.classList.remove('is-hidden');
      dom.questionContentWrap.classList.add('is-hidden');
      dom.blockedTurnTitle.textContent = isBotTurn
        ? "Cezeri'nin Çırağı bu turda kilitli"
        : `Oyuncu ${activePlayer} bu turda kilitli`;
      dom.blockedTurnDesc.textContent = isMyTurn
        ? `Yanlış cevap nedeniyle bu tur pas geçiliyor. Devam etmek için tıkla (${oyuncuDative(nextPlayer)} geçer) ya da zor soruyla kilidi zorla (bilirsen +1, bilemezsen −1 gerileme)!`
        : isBotTurn
          ? 'Yanlış cevap nedeniyle bot bu tur pas geçiyor...'
          : `Yanlış cevap nedeniyle rakip bu tur pas geçiyor; devam etmesi bekleniyor...`;
      dom.resolveBlockBtn.disabled = !isMyTurn;
      dom.resolveBlockBtn.textContent = isMyTurn ? `Devam Et → Oyuncu ${nextPlayer}` : 'Bekleniyor...';
      if (dom.forceLockBtn) {
        dom.forceLockBtn.classList.toggle('is-hidden', !isMyTurn);
        dom.forceLockBtn.disabled = !isMyTurn;
      }
      if (isBotTurn) scheduleBotTurn();
      return;
    }

    const q = AktifSoru(uiState.durum, uiState.questions);
    if (!q) {
      uiState.displayedQuestion = null;
      if (uiState.speechActive && uiState.speechSource === 'question') {
        stopSpeechNarration();
      }
      return;
    }
    uiState.displayedQuestion = q;
    const activeSpeechKey = getCurrentQuestionSpeechKey(q);
    if (uiState.speechActive && uiState.speechSource === 'question' && uiState.speechQuestionKey !== activeSpeechKey) {
      stopSpeechNarration();
    }

    dom.questionNumberTag.textContent = `Soru #${questionIndex + 1}`;
    const diffName = q.difficulty === 'Zor' ? 'Üstat' : q.difficulty === 'Orta' ? 'Kalfa' : 'Çırak';
    dom.questionCategoryTag.textContent = uiState.forcingLock
      ? `${q.category} · ${diffName} · ⚡ Kilit Zorlama`
      : uiState.sabotageActiveFor === activePlayer
        ? `${q.category} · ${diffName} · ⛨ Sabotaj`
        : `${q.category} · ${diffName}`;

    if (uiState.forcingLock) {
      dom.inlineStatusNote.textContent = (uiState.mode === 'online' && uiState.online.role !== activePlayer)
        ? `⚡ Rakip (Oyuncu ${activePlayer}) kilidi zorluyor...`
        : '⚡ KİLİDİ ZORLA — Bil: +1 · Yanlış: −1 Gerile!';
    } else if (uiState.sabotageActiveFor === activePlayer) {
      dom.inlineStatusNote.textContent = (uiState.mode === 'online' && uiState.online.role !== activePlayer)
        ? `⛨ Rakip (Oyuncu ${activePlayer}) sabotaj sorusunu yanıtlıyor...`
        : '⛨ Kum Tıkacı: Rakip sana Üstat (Zor) sorusu gönderdi!';
    } else if (uiState.mode === 'online' && uiState.online.role) {
      dom.inlineStatusNote.textContent = activePlayer === uiState.online.role
        ? 'Sıra Sende'
        : `Rakip (Oyuncu ${activePlayer}) yanıtlıyor...`;
    } else if (uiState.mode === 'bot') {
      dom.inlineStatusNote.textContent = activePlayer === 'B'
        ? "Cezeri'nin Çırağı düşünüyor..."
        : (uiState.inlineStatus || 'Sıra Sende (Oyuncu A)');
    } else if (uiState.mode === 'solo') {
      dom.inlineStatusNote.textContent = uiState.buildLevel < BUILD_MAX
        ? `Sıradaki: ${BUILD_STAGE_NAMES[uiState.buildLevel]}`
        : 'Tamamlandı!';
    } else {
      dom.inlineStatusNote.textContent = uiState.inlineStatus || `Sıra: Oyuncu ${activePlayer}`;
    }

    dom.questionText.textContent = q.question;

    const disableInput = (uiState.mode === 'solo' && (!uiState.solo.running || uiState.solo.finished))
      || (uiState.mode !== 'solo' && status === STATUS_FINISHED)
      || (uiState.mode === 'online' && uiState.online.role !== activePlayer)
      || (uiState.mode === 'bot' && activePlayer === 'B');

    const optFrag = document.createDocumentFragment();
    q.options.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isEliminated = uiState.jokers.eliminatedIndices.includes(idx);
      btn.className = `option-btn${isEliminated ? ' is-eliminated' : ''}`;
      btn.disabled = disableInput || isEliminated;
      btn.setAttribute('aria-keyshortcuts', String(idx + 1));
      btn.innerHTML = `<span class="option-letter">${LETTERS[idx]}</span><span>${escapeHtml(optText)}</span>`;
      btn.addEventListener('click', () => handleUserOptionClick(idx));
      optFrag.appendChild(btn);
    });
    dom.optionsList.replaceChildren(optFrag);

    renderJokerBar();
    updateSpeakButtonUI();

    if (uiState.mode === 'bot' && status === STATUS_PLAYING && activePlayer === 'B') {
      scheduleBotTurn();
    }
  }

  function syncClockSvgMount(isSplit) {
    if (!dom.clockStage || !dom.clockColumn || !dom.splitClockMount) return;
    if (isSplit) {
      if (dom.clockStage.parentElement !== dom.splitClockMount) {
        dom.splitClockMount.appendChild(dom.clockStage);
      }
    } else if (dom.clockStage.parentElement !== dom.clockColumn) {
      dom.clockColumn.appendChild(dom.clockStage);
    }
  }

  /* ==========================================================================
     MOBİL 2 BÖLMELİ ARENA
     ========================================================================== */
  function renderSplitArena() {
    if (uiState.mode !== 'split') return;

    const { pos, status, activePlayer, blocked, questionIndex } = uiState.durum;
    if (dom.splitPlayerTitleA) dom.splitPlayerTitleA.textContent = `✦ Oyuncu A (+${N})`;
    if (dom.splitPlayerTitleB) dom.splitPlayerTitleB.textContent = `❖ Oyuncu B (−${N})`;
    if (dom.splitClockEndA) dom.splitClockEndA.textContent = `✦ +${N} Kuş`;
    if (dom.splitClockEndB) dom.splitClockEndB.textContent = `❖ −${N} Fil`;
    dom.splitBuildText.textContent = `${uiState.buildLevel}/${BUILD_MAX} Parça`;

    const q = AktifSoru(uiState.durum, uiState.questions);
    const activeSplitSpeechKey = q ? getCurrentQuestionSpeechKey(q) : '';
    const splitQuestionVisible = status === STATUS_PLAYING && (!blocked[activePlayer] || uiState.forcingLock) && Boolean(q);
    if (uiState.speechActive && uiState.speechSource === 'split'
      && (!splitQuestionVisible || uiState.speechQuestionKey !== activeSplitSpeechKey)) {
      stopSpeechNarration();
    }

    ['A', 'B'].forEach((player) => {
      const halfEl = player === 'A' ? dom.splitHalfA : dom.splitHalfB;
      const statusEl = player === 'A' ? dom.splitStatusA : dom.splitStatusB;
      const bodyEl = player === 'A' ? dom.splitBodyA : dom.splitBodyB;
      const isTurn = status === STATUS_PLAYING && activePlayer === player;
      const isLocked = blocked[player] === true;

      halfEl.classList.toggle('is-active', isTurn);
      halfEl.classList.toggle('is-locked', isLocked);
      bodyEl.scrollTop = 0;

      if (status === STATUS_FINISHED) {
        const isWinner = uiState.durum.winner === player;
        statusEl.textContent = isWinner ? 'KAZANDI ✦' : 'BİTTİ';
        const certBtnHtml = isWinner && canIssueCertificate()
          ? `<button class="cert-gold-btn" type="button" data-split-cert="${player}">📜 Ustalık Beratı</button>`
          : '';
        bodyEl.innerHTML = `
          <div class="split-wait-msg"><strong>${isWinner ? 'Tebrikler!' : 'Düello Bitti'}</strong>Konum: ${formatSigned(pos)}</div>
          <div class="split-finish-actions">
            ${certBtnHtml}
            <button class="primary-brass-btn" type="button" data-split-replay="${player}">Tekrar Oyna</button>
            <button class="secondary-ink-btn" type="button" data-split-inspect="${player}">⚙ Saati İncele</button>
          </div>
        `;
        bodyEl.querySelector('[data-split-cert]')?.addEventListener('click', (e) => openCertificateModal(e.currentTarget));
        bodyEl.querySelector('[data-split-replay]')?.addEventListener('click', resetGame);
        bodyEl.querySelector('[data-split-inspect]')?.addEventListener('click', () => openInspectMode());
        return;
      }

      if (isTurn && isLocked && !uiState.forcingLock) {
        statusEl.textContent = '🔒 Kilitli';
        bodyEl.innerHTML = `
          <div class="split-wait-msg"><strong>🔒 Bu Turda Kilitlisin</strong>Yanlış cevap nedeniyle bu tur pas geçiliyor. Devam etmek için tıkla veya kilidi zorla!</div>
          <div class="split-lock-actions">
            <button class="primary-brass-btn" type="button" data-split-unlock="${player}">Devam Et →</button>
            <button class="risk-cinnabar-btn" type="button" data-split-force="${player}">⚡ Kilidi Zorla</button>
          </div>
        `;
        bodyEl.querySelector('[data-split-unlock]')?.addEventListener('click', () => processPlayerAction(null, true));
        bodyEl.querySelector('[data-split-force]')?.addEventListener('click', handleForceLockClick);
        return;
      }

      if (!isTurn) {
        const streakTag = uiState.streaks[player] >= 2 ? ' · ⚙ 2/3' : '';
        statusEl.textContent = isLocked ? '🔒 Kilitli' : `Bekliyor${streakTag}`;
        const fbHtml = (uiState.splitFeedback && uiState.splitFeedback.player === player)
          ? `<div class="split-feedback-pill ${uiState.splitFeedback.good ? 'is-good' : 'is-bad'}">${escapeHtml(uiState.splitFeedback.text)}</div>`
          : '';
        bodyEl.innerHTML = `${fbHtml}<div class="split-wait-msg"><strong>Sıra ${oyuncuLocative(activePlayer)}</strong>Hedefe ${player === 'A' ? N - pos : pos + N} adım</div>`;
        return;
      }

      statusEl.textContent = getSplitActiveStatusText(player);
      if (!q) return;

      bodyEl.innerHTML = `
        <div class="split-question-row">
          <p class="split-question">#${questionIndex + 1} · ${escapeHtml(q.question)}</p>
          <button class="split-speak-btn" type="button" title="Soruyu sesli oku" aria-label="Soruyu sesli oku" aria-pressed="false">
            <span aria-hidden="true">🔊</span>
          </button>
        </div>
        <div class="split-options"></div>
      `;
      const speakBtn = bodyEl.querySelector('.split-speak-btn');
      speakBtn?.addEventListener('click', () => toggleQuestionSpeech('split', speakBtn));
      const optWrap = bodyEl.querySelector('.split-options');
      const splitFrag = document.createDocumentFragment();
      q.options.forEach((optText, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        const isEliminated = uiState.jokers.eliminatedIndices.includes(idx);
        b.className = `split-opt-btn${isEliminated ? ' is-eliminated' : ''}`;
        b.disabled = isEliminated;
        if (isEliminated) b.setAttribute('aria-disabled', 'true');
        b.innerHTML = `<span class="option-letter">${LETTERS[idx]}</span><span>${escapeHtml(optText)}</span>`;
        b.addEventListener('click', () => {
          if (uiState.jokers.eliminatedIndices.includes(idx)) return;
          processPlayerAction(idx, true);
        });
        splitFrag.appendChild(b);
      });
      optWrap.appendChild(splitFrag);
    });
    renderSplitJokerBars();
    updateSpeakButtonUI();
  }

  /* ==========================================================================
     EYLEM YÖNLENDİRME
     ========================================================================== */
  function handleUserOptionClick(idx) {
    if (uiState.mode === 'solo') {
      handleSoloAnswer(idx);
      return;
    }
    if (uiState.mode === 'bot' && uiState.durum.activePlayer === 'B') return;
    if (uiState.mode === 'online') {
      if (uiState.online.status !== 'connected' || uiState.durum.activePlayer !== uiState.online.role) return;
      if (uiState.online.role === 'B') {
        if (uiState.online.pendingAction) return;
        stopSpeechNarration();
        uiState.online.pendingAction = true;
        // Çift tıklama ve klavye yarışını engellemek için misafir butonlarını ve jokerleri yanıt dönene dek kilitle
        const useShield = uiState.jokers.armedShield === true;
        const useSabotage = uiState.sabotageTarget === 'A';
        uiState.jokers.armedShield = false;
        uiState.jokers.eliminatedIndices = [];
        if (useSabotage) uiState.sabotageTarget = null;
        dom.optionsList.querySelectorAll('.option-btn').forEach((b) => { b.disabled = true; });
        if (dom.jokerShieldBtn) dom.jokerShieldBtn.disabled = true;
        if (dom.jokerHintBtn) dom.jokerHintBtn.disabled = true;
        if (dom.jokerSabotageBtn) dom.jokerSabotageBtn.disabled = true;
        dom.inlineStatusNote.textContent = 'Hamle gönderiliyor...';
        sendOnlineMessage({ type: 'PLAYER_ACTION', secenekId: idx, useShield, useSabotage });
        return;
      }
      processPlayerAction(idx, true);
      broadcastOnlineSync();
      return;
    }
    processPlayerAction(idx, !uiState.settings.eduHints);
  }

  function handleResolveBlockClick() {
    if (uiState.mode === 'bot' && uiState.durum.activePlayer === 'B') return;
    if (uiState.mode === 'online') {
      if (uiState.online.status !== 'connected' || uiState.durum.activePlayer !== uiState.online.role) return;
      if (uiState.online.role === 'B') {
        if (uiState.online.pendingAction) return;
        stopSpeechNarration();
        uiState.online.pendingAction = true;
        dom.resolveBlockBtn.disabled = true;
        dom.resolveBlockBtn.textContent = 'Gönderiliyor...';
        if (dom.forceLockBtn) dom.forceLockBtn.disabled = true;
        sendOnlineMessage({ type: 'PLAYER_ACTION', secenekId: null });
        return;
      }
      processPlayerAction(null, true);
      broadcastOnlineSync();
      return;
    }
    processPlayerAction(null, false);
  }

  function pickHardQuestionIndex() {
    const unusedHards = [];
    const fallbackHards = [];
    uiState.questions.forEach((q, idx) => {
      if (q && q.difficulty === 'Zor' && idx !== uiState.durum.questionIndex) {
        if (!uiState.usedQuestionIds.has(q.id)) unusedHards.push(idx);
        else fallbackHards.push(idx);
      }
    });
    if (unusedHards.length > 0) return unusedHards[Math.floor(Math.random() * unusedHards.length)];
    if (fallbackHards.length > 0) return fallbackHards[Math.floor(Math.random() * fallbackHards.length)];

    const base = uiState.allQuestions.length ? uiState.allQuestions : FALLBACK_QUESTIONS;
    const catFilter = uiState.filters.cat;
    const sameCatHards = base.filter((q) => q && q.difficulty === 'Zor'
      && (catFilter === 'all' || getCategoryGroup(q) === catFilter)
      && !uiState.usedQuestionIds.has(q.id));
    const externalHards = sameCatHards.length > 0
      ? sameCatHards
      : base.filter((q) => q && q.difficulty === 'Zor' && !uiState.usedQuestionIds.has(q.id));
    if (externalHards.length > 0) {
      const picked = externalHards[Math.floor(Math.random() * externalHards.length)];
      const existingIdx = uiState.questions.findIndex((q) => q.id === picked.id);
      if (existingIdx >= 0) return existingIdx;
      uiState.questions.push(picked);
      return uiState.questions.length - 1;
    }
    return (uiState.durum.questionIndex + 1) % Math.max(1, uiState.questions.length);
  }

  function advanceToUnusedQuestionIfNeeded(lastAnsweredId = null) {
    const list = uiState.questions;
    if (!list.length) return;
    if (list.every((q) => q && uiState.usedQuestionIds.has(q.id))) {
      uiState.usedQuestionIds.clear();
      if (lastAnsweredId && list.length > 1) uiState.usedQuestionIds.add(lastAnsweredId);
    }
    let guard = 0;
    while (guard < list.length && list[uiState.durum.questionIndex] && uiState.usedQuestionIds.has(list[uiState.durum.questionIndex].id)) {
      uiState.durum.questionIndex = (uiState.durum.questionIndex + 1) % list.length;
      guard += 1;
    }
  }

  function applyPendingSabotageForActivePlayer() {
    const durum = uiState.durum;
    if (durum.status !== STATUS_PLAYING) return;
    if (uiState.sabotageTarget && durum.activePlayer === uiState.sabotageTarget && !durum.blocked[durum.activePlayer]) {
      durum.questionIndex = pickHardQuestionIndex();
      uiState.sabotageActiveFor = uiState.sabotageTarget;
      uiState.sabotageTarget = null;
    } else {
      uiState.sabotageActiveFor = null;
    }
  }

  function activateForceLockLocally() {
    const durum = uiState.durum;
    if (durum.status !== STATUS_PLAYING || !durum.blocked[durum.activePlayer] || uiState.forcingLock) return;
    stopSpeechNarration();
    uiState.forcingLock = true;
    uiState.jokers.armedShield = false;
    uiState.jokers.eliminatedIndices = [];
    durum.questionIndex = pickHardQuestionIndex();
    playMechanicalSound('unlock');
    renderActiveStage();
    renderSplitArena();
  }

  function handleForceLockClick() {
    const durum = uiState.durum;
    if (durum.status !== STATUS_PLAYING || !durum.blocked[durum.activePlayer]) return;
    if (uiState.mode === 'bot' && durum.activePlayer === 'B') return;
    if (uiState.mode === 'online') {
      if (uiState.online.status !== 'connected' || durum.activePlayer !== uiState.online.role) return;
      if (uiState.online.role === 'B') {
        if (uiState.online.pendingAction) return;
        stopSpeechNarration();
        uiState.online.pendingAction = true;
        dom.resolveBlockBtn.disabled = true;
        if (dom.forceLockBtn) {
          dom.forceLockBtn.disabled = true;
          dom.forceLockBtn.textContent = 'Gönderiliyor...';
        }
        sendOnlineMessage({ type: 'FORCE_LOCK' });
        return;
      }
      activateForceLockLocally();
      broadcastOnlineSync();
      return;
    }
    activateForceLockLocally();
  }

  /* ==========================================================================
     SOLO MOD (SÜRELİ İNŞA — 60fps rAF + GPU scaleX + Bellekte Rekor Önbelleği)
     ========================================================================== */
  function getSoloBestKey(sec) {
    return `cezeri_filsaati_solo_best_${sec}`;
  }

  function invalidateSoloBestCache() {
    uiState.solo.bestCacheKey = '';
  }

  function loadSoloBestText() {
    const key = getSoloBestKey(uiState.solo.durationSec);
    if (uiState.solo.bestCacheKey === key) return uiState.solo.bestCacheText;
    let text = '—';
    try {
      const num = Number(window.localStorage.getItem(key));
      if (Number.isFinite(num) && num > 0) text = formatTimeMs(num);
    } catch (_) {}
    uiState.solo.bestCacheKey = key;
    uiState.solo.bestCacheText = text;
    return text;
  }

  function saveSoloBestIfBetter(elapsedMs) {
    try {
      if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return;
      const key = getSoloBestKey(uiState.solo.durationSec);
      const prev = Number(window.localStorage.getItem(key));
      if (!Number.isFinite(prev) || prev <= 0 || elapsedMs < prev) {
        window.localStorage.setItem(key, String(Math.round(elapsedMs)));
        invalidateSoloBestCache();
      }
    } catch (_) {}
  }

  function updateSoloTimerUI(force = false) {
    const solo = uiState.solo;
    const totalMs = solo.durationSec * 1000;
    const rem = Math.max(0, solo.remainingMs);
    const ratio = totalMs > 0 ? Math.max(0, Math.min(1, rem / totalMs)) : 0;
    const urgent = solo.running && rem <= 15000;
    const timerText = formatTimeMs(rem);

    dom.soloTimerFill.style.transform = `scaleX(${ratio.toFixed(4)})`;

    if (force || solo.lastTimerText !== timerText) {
      dom.soloTimerDisplay.textContent = timerText;
      solo.lastTimerText = timerText;
    }
    if (force || solo.lastUrgent !== urgent) {
      dom.soloTimerBox.classList.toggle('is-urgent', urgent);
      dom.soloTimerFill.classList.toggle('is-urgent', urgent);
      solo.lastUrgent = urgent;
    }
    if (force || solo.lastWrongCount !== solo.wrongCount) {
      dom.soloWrongCount.textContent = String(solo.wrongCount);
      solo.lastWrongCount = solo.wrongCount;
    }
    const bestText = loadSoloBestText();
    if (force || dom.soloBestRecord.textContent !== bestText) {
      dom.soloBestRecord.textContent = bestText;
    }
    if (dom.soloFaultBadge) {
      const showFault = uiState.mode === 'solo' && solo.variant === 'fault' && solo.running;
      if (force || solo.lastFaultVisible !== showFault) {
        dom.soloFaultBadge.classList.toggle('is-hidden', !showFault);
        solo.lastFaultVisible = showFault;
      }
      if (showFault) {
        const faultActive = uiState.buildLevel > 0;
        const secLeft = faultActive ? Math.max(1, Math.ceil(solo.faultRemainingMs / 1000)) : 0;
        if (force || solo.lastFaultSec !== secLeft) {
          dom.soloFaultBadge.textContent = faultActive ? `⚠ Arıza: ${secLeft} sn` : '⚠ Arıza: 1. parçada aktif';
          solo.lastFaultSec = secLeft;
        }
        const faultUrgent = faultActive && secLeft <= 5;
        if (force || solo.lastFaultUrgent !== faultUrgent) {
          dom.soloFaultBadge.classList.toggle('is-urgent', faultUrgent);
          solo.lastFaultUrgent = faultUrgent;
        }
      }
    }
  }

  function stopSoloTimer() {
    uiState.solo.paused = false;
    dom.soloTimerBox?.classList.remove('is-paused');
    if (uiState.solo.rafId) {
      window.cancelAnimationFrame(uiState.solo.rafId);
      uiState.solo.rafId = null;
    }
    if (uiState.solo.timerId) {
      window.clearInterval(uiState.solo.timerId);
      uiState.solo.timerId = null;
    }
  }

  function stepSoloFrame() {
    if (!uiState.solo.running || uiState.solo.paused) {
      uiState.solo.rafId = null;
      return;
    }
    const now = Date.now();
    const deltaMs = Math.max(0, now - uiState.solo.lastTick);
    uiState.solo.lastTick = now;
    uiState.solo.remainingMs -= deltaMs;

    if (uiState.solo.variant === 'fault' && uiState.solo.remainingMs > 0) {
      if (uiState.buildLevel > 0) {
        uiState.solo.faultRemainingMs -= deltaMs;
        if (uiState.solo.faultRemainingMs <= 0) {
          uiState.solo.faultRemainingMs = 15000;
          uiState.solo.faultCount += 1;
          uiState.buildLevel = Math.max(0, uiState.buildLevel - 1);
          renderBuildProgress(0);
          renderClockAxis();
          playMechanicalSound('wrong');
          if (dom.soloNoteBanner) {
            dom.soloNoteBanner.className = 'solo-note-banner is-bad';
            dom.soloNoteBanner.textContent = `⚠ Mekanik Arıza (#${uiState.solo.faultCount})! 1 parça gevşedi (${uiState.buildLevel}/${BUILD_MAX}) — hızlıca onar!`;
          }
        }
      } else {
        uiState.solo.faultRemainingMs = 15000;
      }
    }

    if (uiState.solo.remainingMs <= 0) {
      uiState.solo.remainingMs = 0;
      updateSoloTimerUI(true);
      finishSoloRun(false);
      return;
    }
    updateSoloTimerUI(false);
    uiState.solo.rafId = window.requestAnimationFrame(stepSoloFrame);
  }

  function pauseSoloTimer() {
    if (uiState.mode !== 'solo' || !uiState.solo.running || uiState.solo.paused) return;
    uiState.solo.paused = true;
    if (uiState.solo.rafId) {
      window.cancelAnimationFrame(uiState.solo.rafId);
      uiState.solo.rafId = null;
    }
    dom.soloTimerBox?.classList.add('is-paused');
  }

  function resumeSoloTimer() {
    if (uiState.mode !== 'solo' || !uiState.solo.running || !uiState.solo.paused) return;
    uiState.solo.paused = false;
    uiState.solo.lastTick = Date.now();
    dom.soloTimerBox?.classList.remove('is-paused');
    if (!uiState.solo.rafId) {
      uiState.solo.rafId = window.requestAnimationFrame(stepSoloFrame);
    }
  }

  function startSoloRun() {
    stopSoloTimer();
    stopMechSim();
    closeVictoryModal();
    clearCertificateState();
    setScienceTab('mech');
    resetHydroLab({ silent: true });

    uiState.buildLevel = 0;
    uiState.turnNumber = 1;
    uiState.durum = createInitialDurum();
    uiState.missedQuestions = [];
    uiState.usedQuestionIds = new Set();
    uiState.soloScoreSaved = false;
    resetJokers();
    if (dom.soloNoteBanner) {
      dom.soloNoteBanner.classList.add('is-hidden');
      dom.soloNoteBanner.textContent = '';
    }
    const pool = getFilteredQuestionPool();
    uiState.questions = shuffleArray(pool);

    uiState.solo.remainingMs = uiState.solo.durationSec * 1000;
    uiState.solo.faultRemainingMs = 15000;
    uiState.solo.faultCount = 0;
    uiState.solo.running = true;
    uiState.solo.paused = false;
    uiState.solo.lastTick = Date.now();
    uiState.solo.finished = false;
    uiState.solo.won = false;
    uiState.solo.wrongCount = 0;
    uiState.solo.correctCount = 0;

    renderBuildProgress(0);
    renderClockAxis();
    updateSoloTimerUI(true);
    renderActiveStage();
    uiState.solo.rafId = window.requestAnimationFrame(stepSoloFrame);
  }

  function handleSoloAnswer(secenekId) {
    if (!uiState.solo.running || uiState.solo.finished || uiState.solo.paused) return;
    const q = AktifSoru(uiState.durum, uiState.questions);
    if (!q) return;
    stopSpeechNarration();

    const dogruId = q.dogruId !== undefined ? q.dogruId : q.correctIndex;
    const shieldUsed = uiState.jokers.armedShield === true;
    uiState.jokers.armedShield = false;
    uiState.jokers.eliminatedIndices = [];
    if (dom.soloNoteBanner) {
      dom.soloNoteBanner.className = 'solo-note-banner is-hidden';
      dom.soloNoteBanner.textContent = '';
    }

    if (secenekId === dogruId) {
      playMechanicalSound('water');
      uiState.solo.correctCount += 1;
      recordFairAnswer(true);
      recordCorrectForAchievements(q);
      uiState.solo.faultRemainingMs = 15000;
      uiState.buildLevel = Math.min(BUILD_MAX, uiState.buildLevel + 1);
      uiState.gearRotation += 45;
      triggerTempClass(dom.clockStage, 'is-pulsing-up', 420);
      renderBuildProgress(uiState.buildLevel);

      if (uiState.settings.eduHints && dom.soloNoteBanner) {
        dom.soloNoteBanner.className = 'solo-note-banner is-good';
        dom.soloNoteBanner.textContent = `Cezeri'nin Notu: ${q.explanation}`;
      }

      if (uiState.buildLevel >= BUILD_MAX) {
        finishSoloRun(true);
        return;
      }
    } else {
      uiState.solo.wrongCount += 1;
      recordFairAnswer(false);
      recordMissedQuestion(q, 'Solo', secenekId);
      if (shieldUsed) {
        playMechanicalSound('unlock');
        if (dom.soloNoteBanner) {
          dom.soloNoteBanner.className = 'solo-note-banner is-good';
          dom.soloNoteBanner.textContent = `⚙ Denge Çarkı korudu! −5 sn cezası iptal edildi. Doğru: "${q.options[dogruId]}".`;
        }
      } else {
        playMechanicalSound('wrong');
        uiState.solo.remainingMs = Math.max(0, uiState.solo.remainingMs - 5000);
        triggerTempClass(dom.soloTimerBox, 'is-penalty-flash', 500);
        if (uiState.settings.eduHints && dom.soloNoteBanner) {
          dom.soloNoteBanner.className = 'solo-note-banner is-bad';
          dom.soloNoteBanner.textContent = `Cezeri'nin Notu (Doğru: ${q.options[dogruId]}): ${q.explanation}`;
        }
        if (uiState.solo.remainingMs <= 0) {
          finishSoloRun(false);
          return;
        }
      }
    }

    uiState.turnNumber += 1;
    if (q.id) uiState.usedQuestionIds.add(q.id);
    uiState.durum.questionIndex = (uiState.durum.questionIndex + 1) % uiState.questions.length;
    advanceToUnusedQuestionIfNeeded(q.id);
    renderClockAxis();
    updateSoloTimerUI();
    renderActiveStage();
  }

  function finishSoloRun(won) {
    stopSoloTimer();
    stopSpeechNarration();
    uiState.solo.running = false;
    uiState.solo.finished = true;
    uiState.solo.won = won;

    const elapsedMs = Math.max(0, uiState.solo.durationSec * 1000 - uiState.solo.remainingMs);
    uiState.lastSoloElapsedMs = elapsedMs;
    recordFairGameComplete();
    if (won) {
      playMechanicalSound('win');
      saveSoloBestIfBetter(elapsedMs);
      unlockAchievement('solo_architect');
      if (uiState.solo.variant === 'fault') unlockAchievement('fault_fixer');
      captureCertificateSnapshot();
    } else {
      clearCertificateState();
      playMechanicalSound('wrong');
    }

    updateSoloTimerUI();
    renderClockAxis();
    renderActiveStage();
    clearVictoryTimer();
    uiState.victoryTimerId = window.setTimeout(() => openSoloResultModal(won, elapsedMs), 300);
  }

  function openSoloResultModal(won, elapsedMs) {
    stopSpeechNarration();
    closeSettingsModal();
    dom.finalAxisBar.classList.add('is-hidden');
    dom.finalComparisonGrid.classList.add('is-hidden');
    dom.soloFinalCard.classList.remove('is-hidden');
    dom.inspectBoardBtn.classList.remove('is-hidden');

    const isFaultMode = uiState.solo.variant === 'fault';
    dom.victoryEyebrow.textContent = won
      ? (isFaultMode ? 'ARIZA MODU TAMAMLANDI' : 'SOLO TAMAMLANDI')
      : (isFaultMode ? 'SÜRE DOLDU · ARIZA MODU' : 'SÜRE DOLDU');
    dom.victoryCrest.textContent = won ? '✦' : '⏱';
    dom.victoryCrest.className = `victory-crest ${won ? '' : 'winner-b'}`;
    dom.victoryTitle.textContent = won ? 'Fil Saati Kuruldu!' : 'Süre Doldu';
    dom.victoryTitle.className = `victory-title ${won ? '' : 'winner-b'}`;
    const faultSuffix = isFaultMode ? ` · Arıza: ${uiState.solo.faultCount}` : '';
    dom.victorySubtitle.textContent = won
      ? `${formatTimeMs(elapsedMs)} sürede 6/6 parça tamamlandı${faultSuffix}.`
      : `${uiState.buildLevel} / ${BUILD_MAX} parça inşa edildi${faultSuffix}.`;

    dom.soloFinalParts.textContent = `${uiState.buildLevel} / ${BUILD_MAX}`;
    dom.soloFinalElapsed.textContent = formatTimeMs(elapsedMs);
    dom.soloFinalRemaining.textContent = formatTimeMs(uiState.solo.remainingMs);
    dom.soloFinalRecord.textContent = `${uiState.solo.correctCount} / ${uiState.solo.wrongCount}`;
    dom.soloFinalBest.textContent = loadSoloBestText();
    const lbNow = won ? loadLeaderboard() : [];
    const safeElapsedMs = Math.max(1000, Number(elapsedMs) || 1000);
    const qualifiesTop5 = won && (lbNow.length < 5 || safeElapsedMs < lbNow[4].elapsedMs);
    if (dom.soloLeaderboardForm) {
      dom.soloLeaderboardForm.classList.toggle('is-hidden', !qualifiesTop5 || uiState.soloScoreSaved);
      if (dom.soloPlayerNameInput) dom.soloPlayerNameInput.value = '';
    }
    if (dom.soloSaveStatus) {
      if (won && !qualifiesTop5 && !uiState.soloScoreSaved && lbNow[4]) {
        dom.soloSaveStatus.textContent = `İlk 5 için #5 süresi (${formatTimeMs(lbNow[4].elapsedMs)}) geçilmeli — tekrar dene!`;
        dom.soloSaveStatus.classList.remove('is-hidden', 'is-error');
      } else {
        dom.soloSaveStatus.classList.add('is-hidden');
        dom.soloSaveStatus.classList.remove('is-error');
        dom.soloSaveStatus.textContent = '';
      }
    }
    syncCertificateEntryPoints();
    renderMissedSummary();
    dom.victoryModal.classList.remove('is-hidden');
    dom.victoryModal.setAttribute('aria-hidden', 'false');
    const plate = dom.victoryModal.querySelector('.victory-plate');
    if (plate) plate.scrollTop = 0;
    window.setTimeout(() => {
      if (dom.victoryModal.classList.contains('is-hidden')) return;
      if (qualifiesTop5 && !uiState.soloScoreSaved && dom.soloPlayerNameInput) dom.soloPlayerNameInput.focus();
      else dom.playAgainBtn?.focus();
    }, 30);
  }

  /* ==========================================================================
     CevapIsle İŞLEYİCİSİ (Düello / Online / 2 Bölmeli / Simüle)
     ========================================================================== */
  function processPlayerAction(secenekId, instantAdvance = false) {
    const durum = uiState.durum;
    if (durum.status !== STATUS_PLAYING) return;
    if (uiState.awaitingContinue) {
      if (instantAdvance) continueToNextTurn();
      else return;
    }
    stopSpeechNarration();

    const oyuncu = durum.activePlayer;
    const rakip = Rakip(oyuncu);
    const wasBlocked = durum.blocked[oyuncu] === true;
    const wasForcingLock = uiState.forcingLock === true && wasBlocked;
    const answeredQuestion = AktifSoru(durum, uiState.questions);
    const oldPos = durum.pos;

    uiState.prevPos = oldPos;
    uiState.inlineStatus = '';
    uiState.forcingLock = false;
    uiState.sabotageActiveFor = null;

    if (wasForcingLock) {
      // ⚡ Kilidi Zorla Riski: Doğru → kilidi kır +1 ilerle; Yanlış → kilidi aç ama rakip yönüne −1 gerile!
      if (!answeredQuestion) {
        durum.blocked[oyuncu] = false;
        durum.activePlayer = rakip;
        renderPlayerCards();
        renderActiveStage();
        renderSplitArena();
        return;
      }
      if (answeredQuestion.id) uiState.usedQuestionIds.add(answeredQuestion.id);
      const dogruId = answeredQuestion.dogruId !== undefined ? answeredQuestion.dogruId : answeredQuestion.correctIndex;
      const forceRight = secenekId === dogruId;
      durum.blocked[oyuncu] = false;
      uiState.jokers.armedShield = false;
      uiState.jokers.eliminatedIndices = [];

      dom.optionsList.querySelectorAll('.option-btn').forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === dogruId) btn.classList.add('is-correct');
        else if (idx === secenekId && !forceRight) btn.classList.add('is-wrong');
        else btn.classList.add('is-muted');
      });

      clearDeltaChips();
      let newlyBuilt = 0;
      const actorLabel = (uiState.mode === 'bot' && oyuncu === 'B') ? "Cezeri'nin Çırağı" : `Oyuncu ${oyuncu}`;

      if (forceRight) {
        playMechanicalSound('correct');
        uiState.stats[oyuncu].correct += 1;
        uiState.streaks[oyuncu] = 1;
        if (isHumanActor(oyuncu)) {
          recordFairAnswer(true);
          recordCorrectForAchievements(answeredQuestion);
          unlockAchievement('lock_breaker');
        }
        if (oyuncu === 'A') durum.pos = Math.min(N, durum.pos + 1);
        else durum.pos = Math.max(-N, durum.pos - 1);
        if (uiState.buildLevel < BUILD_MAX) {
          uiState.buildLevel += 1;
          newlyBuilt = uiState.buildLevel;
        }
        uiState.gearRotation += (oyuncu === 'A' ? 60 : -60);
        triggerTempClass(dom.clockStage, oyuncu === 'A' ? 'is-pulsing-up' : 'is-pulsing-down', 460);
        triggerTempClass(oyuncu === 'A' ? dom.cardB : dom.cardA, 'is-regressed', 620);
        showDeltaChip(oyuncu === 'A' ? dom.deltaFlashA : dom.deltaFlashB, '⚡ +1', 'is-advance');
        showDeltaChip(oyuncu === 'A' ? dom.deltaFlashB : dom.deltaFlashA, '−1', 'is-regress');
        uiState.inlineStatus = `⚡ ${actorLabel} kilidi kırdı (+1)!`;
        uiState.splitFeedback = { player: oyuncu, text: `⚡ Kilit Kırıldı! (${formatSigned(oldPos)} → ${formatSigned(durum.pos)})`, good: true };
        dom.feedbackBox.classList.remove('is-hidden', 'feedback-wrong');
        dom.feedbackBox.classList.add('feedback-correct');
        dom.feedbackTitle.textContent = `⚡ Kilit Kırıldı — ${actorLabel}`;
        dom.feedbackImpact.textContent = `Konum: ${formatSigned(durum.pos)} · Parça ${uiState.buildLevel}/${BUILD_MAX}`;
        dom.feedbackExplanation.textContent = answeredQuestion.explanation;
      } else {
        playMechanicalSound('wrong');
        uiState.stats[oyuncu].wrong += 1;
        uiState.streaks[oyuncu] = 0;
        if (isHumanActor(oyuncu)) recordFairAnswer(false);
        recordMissedQuestion(answeredQuestion, actorLabel, secenekId);
        // Rakip yönüne −1 gerileme cezası
        if (oyuncu === 'A') durum.pos = Math.max(-N, durum.pos - 1);
        else durum.pos = Math.min(N, durum.pos + 1);
        uiState.gearRotation += (oyuncu === 'A' ? -45 : 45);
        triggerTempClass(dom.clockStage, oyuncu === 'A' ? 'is-pulsing-down' : 'is-pulsing-up', 460);
        triggerTempClass(oyuncu === 'A' ? dom.cardA : dom.cardB, 'is-regressed', 620);
        showDeltaChip(oyuncu === 'A' ? dom.deltaFlashA : dom.deltaFlashB, '⚡ −1 Gerileme', 'is-regress');
        showDeltaChip(oyuncu === 'A' ? dom.deltaFlashB : dom.deltaFlashA, '+1', 'is-advance');
        uiState.inlineStatus = `⚡ ${actorLabel} kilidi kıramadı (−1 geriledi)!`;
        uiState.splitFeedback = { player: oyuncu, text: `⚡ Risk Kaybedildi (${formatSigned(oldPos)} → ${formatSigned(durum.pos)})`, good: false };
        dom.feedbackBox.classList.remove('is-hidden', 'feedback-correct');
        dom.feedbackBox.classList.add('feedback-wrong');
        dom.feedbackTitle.textContent = `⚡ Kilit Zorlaması Başarısız — ${actorLabel} (−1)`;
        dom.feedbackImpact.textContent = `Konum geriledi (${formatSigned(durum.pos)})`;
        dom.feedbackExplanation.textContent = `Doğru: "${answeredQuestion.options[dogruId]}". ${answeredQuestion.explanation}`;
      }

      if (durum.pos >= N) {
        durum.status = STATUS_FINISHED;
        durum.winner = 'A';
      } else if (durum.pos <= -N) {
        durum.status = STATUS_FINISHED;
        durum.winner = 'B';
      } else {
        durum.questionIndex = (durum.questionIndex + 1) % uiState.questions.length;
        advanceToUnusedQuestionIfNeeded(answeredQuestion?.id);
        durum.activePlayer = rakip;
      }

      renderBuildProgress(newlyBuilt);
      renderClockAxis();
      if (durum.status === STATUS_FINISHED) {
        uiState.awaitingContinue = false;
        stopAutoSim();
        playMechanicalSound('win');
        if (uiState.mode !== 'sim') recordFairGameComplete();
        const finalStage = uiState.buildLevel < BUILD_MAX ? BUILD_MAX : 0;
        uiState.buildLevel = BUILD_MAX;
        captureCertificateSnapshot();
        renderBuildProgress(finalStage);
        renderClockAxis();
        renderPlayerCards();
        renderActiveStage();
        renderSplitArena();
        dom.feedbackBox.classList.add('is-hidden');
        clearVictoryTimer();
        uiState.victoryTimerId = window.setTimeout(openDuelVictoryModal, instantAdvance ? 280 : 480);
        return;
      }
      if (instantAdvance) {
        uiState.turnNumber += 1;
        uiState.awaitingContinue = false;
        applyPendingSabotageForActivePlayer();
        renderPlayerCards();
        renderActiveStage();
        renderSplitArena();
      } else {
        uiState.awaitingContinue = true;
        const isBotNext = uiState.mode === 'bot' && rakip === 'B';
        dom.nextTurnBtn.textContent = durum.blocked[rakip]
          ? (isBotNext ? 'Devam (Bot Kilitli) →' : `Devam (Oyuncu ${rakip} Kilitli) →`)
          : (isBotNext ? "Sıra Cezeri'nin Çırağı'nda →" : `Sıra ${oyuncuLocative(rakip)} →`);
        renderPlayerCards();
        dom.nextTurnBtn.focus();
      }
      return;
    }

    CevapIsle(durum, oyuncu, secenekId, uiState.questions);

    if (wasBlocked) {
      playMechanicalSound('unlock');
      uiState.streaks[oyuncu] = 0;
      clearDeltaChips();
      triggerTempClass(oyuncu === 'A' ? dom.cardA : dom.cardB, 'is-block-triggered', 560);
      const unlockActor = (uiState.mode === 'bot' && oyuncu === 'B') ? "Cezeri'nin Çırağı" : `Oyuncu ${oyuncu}`;
      const nextActor = (uiState.mode === 'bot' && durum.activePlayer === 'B') ? "Cezeri'nin Çırağı" : `Oyuncu ${durum.activePlayer}`;
      uiState.inlineStatus = `${unlockActor} kilidi açıldı → Sıra ${nextActor}`;
      uiState.splitFeedback = { player: oyuncu, text: '🔓 Kilit Açıldı · Sıra Devredildi', good: true };
      uiState.turnNumber += 1;
      applyPendingSabotageForActivePlayer();

      renderClockAxis();
      renderPlayerCards();
      renderActiveStage();
      renderSplitArena();
      return;
    }

    const dogruId = answeredQuestion.dogruId !== undefined ? answeredQuestion.dogruId : answeredQuestion.correctIndex;
    if (answeredQuestion && answeredQuestion.id) uiState.usedQuestionIds.add(answeredQuestion.id);
    if (durum.status === STATUS_PLAYING) advanceToUnusedQuestionIfNeeded(answeredQuestion?.id);
    const isCorrect = secenekId === dogruId;
    const shieldUsed = uiState.jokers.armedShield === true;
    uiState.jokers.armedShield = false;
    uiState.jokers.eliminatedIndices = [];

    dom.optionsList.querySelectorAll('.option-btn').forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === dogruId) btn.classList.add('is-correct');
      else if (idx === secenekId && !isCorrect) btn.classList.add('is-wrong');
      else btn.classList.add('is-muted');
    });

    clearDeltaChips();
    let newlyBuilt = 0;

    if (isCorrect) {
      playMechanicalSound('correct');
      uiState.stats[oyuncu].correct += 1;
      uiState.streaks[oyuncu] += 1;
      if (isHumanActor(oyuncu)) {
        recordFairAnswer(true);
        recordCorrectForAchievements(answeredQuestion);
      }
      let streakBoosted = false;

      if (uiState.streaks[oyuncu] >= 3) {
        // ⚙ 3'lü Seri: Çarklar Hızlandı (+2 toplam adım; ±3 süpürmede de rozet açılır)
        uiState.streaks[oyuncu] = 0;
        if (durum.status === STATUS_PLAYING) {
          streakBoosted = true;
          if (oyuncu === 'A') durum.pos = Math.min(N, durum.pos + 1);
          else durum.pos = Math.max(-N, durum.pos - 1);
          if (durum.pos >= N) {
            durum.status = STATUS_FINISHED;
            durum.winner = 'A';
          } else if (durum.pos <= -N) {
            durum.status = STATUS_FINISHED;
            durum.winner = 'B';
          }
        }
        playMechanicalSound('streak');
        if (isHumanActor(oyuncu)) unlockAchievement('fast_gears');
      }

      if (uiState.buildLevel < BUILD_MAX) {
        uiState.buildLevel += 1;
        newlyBuilt = uiState.buildLevel;
      }

      const stepTag = streakBoosted ? '+2 ⚡' : '+1';
      const oppTag = streakBoosted ? '−2' : '−1';
      if (oyuncu === 'A') {
        uiState.gearRotation += streakBoosted ? 90 : 45;
        triggerTempClass(dom.clockStage, 'is-pulsing-up', 460);
        showDeltaChip(dom.deltaFlashA, stepTag, 'is-advance');
        showDeltaChip(dom.deltaFlashB, oppTag, 'is-regress');
        triggerTempClass(dom.cardB, 'is-regressed', 620);
      } else {
        uiState.gearRotation -= streakBoosted ? 90 : 45;
        triggerTempClass(dom.clockStage, 'is-pulsing-down', 460);
        showDeltaChip(dom.deltaFlashB, stepTag, 'is-advance');
        showDeltaChip(dom.deltaFlashA, oppTag, 'is-regress');
        triggerTempClass(dom.cardA, 'is-regressed', 620);
      }

      uiState.splitFeedback = {
        player: oyuncu,
        text: streakBoosted
          ? `⚙ 3'lü Seri! Çarklar Hızlandı (${formatSigned(oldPos)} → ${formatSigned(durum.pos)})`
          : `✓ Doğru! (${formatSigned(oldPos)} → ${formatSigned(durum.pos)})`,
        good: true
      };

      const actorLabel = (uiState.mode === 'bot' && oyuncu === 'B') ? "Cezeri'nin Çırağı" : `Oyuncu ${oyuncu}`;
      uiState.inlineStatus = streakBoosted
        ? `⚙ 3'lü Seri! ${actorLabel} çarkları hızlandırdı (+2 → ${formatSigned(durum.pos)})`
        : `✓ ${actorLabel} bildi (${formatSigned(durum.pos)})`;
      dom.feedbackBox.classList.remove('is-hidden', 'feedback-wrong');
      dom.feedbackBox.classList.add('feedback-correct');
      dom.feedbackTitle.textContent = streakBoosted
        ? `⚙ 3'lü Seri! Çarklar Hızlandı (+2) — ${actorLabel}`
        : `Doğru — ${actorLabel}`;
      dom.feedbackImpact.textContent = `Konum: ${formatSigned(durum.pos)} · Parça ${uiState.buildLevel}/${BUILD_MAX}`;
      dom.feedbackExplanation.textContent = answeredQuestion.explanation;
    } else {
      uiState.stats[oyuncu].wrong += 1;
      uiState.streaks[oyuncu] = 0;
      if (isHumanActor(oyuncu)) recordFairAnswer(false);
      const actorLabel = (uiState.mode === 'bot' && oyuncu === 'B') ? "Cezeri'nin Çırağı" : `Oyuncu ${oyuncu}`;
      recordMissedQuestion(answeredQuestion, actorLabel, secenekId);

      if (shieldUsed) {
        // Denge Çarkı jokeri: yanlış cevapta kilitlenmeyi iptal eder
        durum.blocked[oyuncu] = false;
        playMechanicalSound('unlock');
        showDeltaChip(oyuncu === 'A' ? dom.deltaFlashA : dom.deltaFlashB, '⚙ Korumalı', 'is-hold');
        uiState.inlineStatus = `⚙ Denge Çarkı ${actorLabel} kilitlenmesini önledi`;
        uiState.splitFeedback = { player: oyuncu, text: '⚙ Denge Çarkı · Kilit İptal', good: true };
        dom.feedbackBox.classList.remove('is-hidden', 'feedback-correct');
        dom.feedbackBox.classList.add('feedback-wrong');
        dom.feedbackTitle.textContent = `Yanlış — Denge Çarkı Kilidi Önledi`;
        dom.feedbackImpact.textContent = `Konum sabit (${formatSigned(durum.pos)})`;
        dom.feedbackExplanation.textContent = `Doğru: "${answeredQuestion.options[dogruId]}". ${answeredQuestion.explanation}`;
      } else {
        playMechanicalSound('wrong');
        uiState.stats[oyuncu].locks += 1;

        showDeltaChip(oyuncu === 'A' ? dom.deltaFlashA : dom.deltaFlashB, 'Sabit (0)', 'is-hold');
        triggerTempClass(oyuncu === 'A' ? dom.cardA : dom.cardB, 'is-block-triggered', 560);
        uiState.inlineStatus = `✕ ${actorLabel} kilitlendi (${formatSigned(durum.pos)})`;
        uiState.splitFeedback = {
          player: oyuncu,
          text: '✕ Yanlış · Sonraki Tur Kilitli',
          good: false
        };

        dom.feedbackBox.classList.remove('is-hidden', 'feedback-correct');
        dom.feedbackBox.classList.add('feedback-wrong');
        dom.feedbackTitle.textContent = `Yanlış — ${actorLabel} Kilitlendi`;
        dom.feedbackImpact.textContent = `Konum sabit (${formatSigned(durum.pos)})`;
        dom.feedbackExplanation.textContent = `Doğru: "${answeredQuestion.options[dogruId]}". ${answeredQuestion.explanation}`;
      }
    }

    renderBuildProgress(newlyBuilt);
    renderClockAxis();

    if (durum.status === STATUS_FINISHED) {
      uiState.awaitingContinue = false;
      stopAutoSim();
      playMechanicalSound('win');
      if (uiState.mode !== 'sim') recordFairGameComplete();
      // Kazanan +5 veya -5 hedefine ulaştığında Fil Saati inşası da 6/6 tamamlanır
      const finalStage = uiState.buildLevel < BUILD_MAX ? BUILD_MAX : 0;
      uiState.buildLevel = BUILD_MAX;
      captureCertificateSnapshot();
      renderBuildProgress(finalStage);
      renderClockAxis();
      renderPlayerCards();
      renderActiveStage();
      renderSplitArena();
      dom.feedbackBox.classList.add('is-hidden');
      clearVictoryTimer();
      uiState.victoryTimerId = window.setTimeout(openDuelVictoryModal, instantAdvance ? 280 : 480);
      return;
    }

    if (instantAdvance) {
      uiState.turnNumber += 1;
      uiState.awaitingContinue = false;
      applyPendingSabotageForActivePlayer();
      renderPlayerCards();
      renderActiveStage();
      renderSplitArena();
    } else {
      uiState.awaitingContinue = true;
      const isBotNext = uiState.mode === 'bot' && rakip === 'B';
      dom.nextTurnBtn.textContent = durum.blocked[rakip]
        ? (isBotNext ? 'Devam (Bot Kilitli) →' : `Devam (Oyuncu ${rakip} Kilitli) →`)
        : (isBotNext ? "Sıra Cezeri'nin Çırağı'nda →" : `Sıra ${oyuncuLocative(rakip)} →`);
      renderPlayerCards();
      dom.nextTurnBtn.focus();
    }
  }

  function continueToNextTurn() {
    if (!uiState.awaitingContinue || uiState.durum.status !== STATUS_PLAYING) return;
    stopSpeechNarration();
    uiState.awaitingContinue = false;
    uiState.turnNumber += 1;
    applyPendingSabotageForActivePlayer();
    renderClockAxis();
    renderPlayerCards();
    renderActiveStage();
  }

  /* ==========================================================================
     BİTİŞ EKRANI
     ========================================================================== */
  function calcAccuracy(stats) {
    const total = stats.correct + stats.wrong;
    return total === 0 ? '%0' : `%${Math.round((stats.correct / total) * 100)}`;
  }

  function clearVictoryTimer() {
    if (uiState.victoryTimerId) {
      window.clearTimeout(uiState.victoryTimerId);
      uiState.victoryTimerId = null;
    }
  }

  function openDuelVictoryModal() {
    stopSpeechNarration();
    closeSettingsModal();
    dom.finalAxisBar.classList.remove('is-hidden');
    dom.finalComparisonGrid.classList.remove('is-hidden');
    dom.soloFinalCard.classList.add('is-hidden');
    dom.inspectBoardBtn.classList.remove('is-hidden');

    const { winner, pos } = uiState.durum;
    const isA = winner === 'A';
    const isOnline = uiState.mode === 'online' && Boolean(uiState.online.role);
    const isBot = uiState.mode === 'bot';

    dom.victoryEyebrow.textContent = isBot
      ? 'BOT DÜELLOSU TAMAMLANDI'
      : isOnline
        ? 'ÇEVRİMİÇİ DÜELLO TAMAMLANDI'
        : 'DÜELLO TAMAMLANDI';
    dom.victoryCrest.textContent = isA ? '✦' : '❖';
    dom.victoryCrest.className = `victory-crest ${isA ? '' : 'winner-b'}`;
    dom.victoryTitle.textContent = (isBot && !isA)
      ? "Cezeri'nin Çırağı Kazandı!"
      : isOnline
        ? (uiState.online.role === winner ? `Tebrikler, Kazandın! (Oyuncu ${winner})` : `Rakip Kazandı! (Oyuncu ${winner})`)
        : `Oyuncu ${winner} Kazandı!`;
    dom.victoryTitle.className = `victory-title ${isA ? '' : 'winner-b'}`;
    dom.victorySubtitle.textContent = `Son konum: ${formatSigned(pos)} · Fil Saati: ${uiState.buildLevel}/${BUILD_MAX} parça`;

    if (dom.finalAxisEndB) dom.finalAxisEndB.textContent = `−${N} Fil (B)`;
    if (dom.finalAxisEndA) dom.finalAxisEndA.textContent = `+${N} Kuş (A)`;
    if (dom.finalCardTitleA) {
      dom.finalCardTitleA.textContent = (isBot || (isOnline && uiState.online.role === 'A'))
        ? `Oyuncu A — Sen (+${N})`
        : `Oyuncu A (+${N})`;
    }
    if (dom.finalCardTitleB) {
      dom.finalCardTitleB.textContent = isBot
        ? `Cezeri'nin Çırağı (−${N})`
        : (isOnline && uiState.online.role === 'B')
          ? `Oyuncu B — Sen (−${N})`
          : `Oyuncu B (−${N})`;
    }

    dom.finalAxisMarker.style.left = `${((pos + N) / (2 * N)) * 100}%`;
    dom.finalAxisMarker.textContent = formatSigned(pos);
    dom.finalAxisMarker.className = `final-axis-marker ${isA ? '' : 'winner-b'}`;

    dom.finalCardA.classList.toggle('is-winner', isA);
    dom.finalOutcomeA.textContent = isA ? 'Kazanan' : 'Mağlup';
    dom.finalOutcomeA.className = `final-badge ${isA ? 'badge-win-a' : ''}`;
    dom.finalStatusTextA.textContent = isA ? `Hedefe ulaştı (+${N})` : `Hedefe ${N - pos} adım geride`;
    dom.finalRecordA.textContent = `${uiState.stats.A.correct} / ${uiState.stats.A.wrong}`;
    dom.finalAccuracyA.textContent = calcAccuracy(uiState.stats.A);
    dom.finalLocksA.textContent = `${uiState.stats.A.locks} kez`;

    dom.finalCardB.classList.toggle('is-winner', !isA);
    dom.finalOutcomeB.textContent = !isA ? 'Kazanan' : 'Mağlup';
    dom.finalOutcomeB.className = `final-badge ${!isA ? 'badge-win-b' : ''}`;
    dom.finalStatusTextB.textContent = !isA ? `Hedefe ulaştı (−${N})` : `Hedefe ${pos + N} adım geride`;
    dom.finalRecordB.textContent = `${uiState.stats.B.correct} / ${uiState.stats.B.wrong}`;
    dom.finalAccuracyB.textContent = calcAccuracy(uiState.stats.B);
    dom.finalLocksB.textContent = `${uiState.stats.B.locks} kez`;

    if (canIssueCertificate()) {
      if (!uiState.certificate.snapshot) captureCertificateSnapshot();
    } else {
      clearCertificateState();
    }
    syncCertificateEntryPoints();

    renderMissedSummary();
    dom.victoryModal.classList.remove('is-hidden');
    dom.victoryModal.setAttribute('aria-hidden', 'false');
    const plate = dom.victoryModal.querySelector('.victory-plate');
    if (plate) plate.scrollTop = 0;
    window.setTimeout(() => {
      if (!dom.victoryModal.classList.contains('is-hidden')) dom.playAgainBtn?.focus();
    }, 30);
  }

  function closeVictoryModal(opts = {}) {
    const wasVisible = !dom.victoryModal.classList.contains('is-hidden');
    clearVictoryTimer();
    dom.victoryModal.classList.add('is-hidden');
    dom.victoryModal.setAttribute('aria-hidden', 'true');
    syncHydroAnimLifecycle();
    if (wasVisible && opts.focusPostGame && dom.postGameCard && !dom.postGameCard.classList.contains('is-hidden')) {
      const targetBtn = (dom.mechSimStartBtn && !dom.mechSimStartBtn.classList.contains('is-hidden'))
        ? dom.mechSimStartBtn
        : dom.postGameReplayBtn;
      window.setTimeout(() => {
        if (dom.victoryModal.classList.contains('is-hidden') && !dom.postGameCard.classList.contains('is-hidden')) {
          targetBtn?.focus();
        }
      }, 20);
    }
  }

  /* ==========================================================================
     CEZERİ USTALIK BERATI (HTML5 Canvas El Yazması & Pirinç Mühürlü PNG)
     ========================================================================== */
  function canIssueCertificate() {
    if (uiState.mode === 'inspect') return false;
    if (uiState.mode === 'solo') {
      return uiState.solo.finished === true && uiState.solo.won === true && uiState.buildLevel >= BUILD_MAX;
    }
    if (uiState.durum.status !== STATUS_FINISHED || !uiState.durum.winner) return false;
    if (uiState.mode === 'bot' && uiState.durum.winner !== 'A') return false;
    if (uiState.mode === 'online' && uiState.online.role !== uiState.durum.winner) return false;
    return true;
  }

  function sanitizeCertName(raw) {
    return String(raw || '')
      .replace(/[\r\n\t\u0000-\u001F\u007F]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 36);
  }

  function slugifyForFilename(raw) {
    const trMap = {
      ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', İ: 'i', I: 'i',
      ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u'
    };
    const ascii = sanitizeCertName(raw)
      .replace(/[çÇğĞıİIöÖşŞüÜ]/g, (ch) => trMap[ch] || ch)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return ascii;
  }

  function formatTurkishDate(dateObj) {
    const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
    try {
      return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (_) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      return `${dd}.${mm}.${d.getFullYear()}`;
    }
  }

  function generateCertificateSerial(dateObj) {
    const year = (dateObj instanceof Date && !Number.isNaN(dateObj.getTime())) ? dateObj.getFullYear() : 2027;
    const num = Math.floor(1000 + Math.random() * 9000);
    return `HYL-${year}-${num}`;
  }

  function clearCertificateState() {
    uiState.certificate.snapshot = null;
    uiState.certificate.customName = '';
    uiState.certificate.nameTouchedByUser = false;
    uiState.certificate.userPickedStyle = false;
    uiState.certificate.exporting = false;
    uiState.certificate.style = CERT_PALETTES[uiState.settings.theme] ? uiState.settings.theme : 'parchment';
    if (dom.certRecipientInput) dom.certRecipientInput.value = '';
    if (dom.certClearNameBtn) dom.certClearNameBtn.classList.add('is-hidden');
    if (dom.certDownloadStatus) {
      dom.certDownloadStatus.textContent = '';
      dom.certDownloadStatus.classList.add('is-hidden');
      dom.certDownloadStatus.classList.remove('is-error');
    }
    if (dom.certificateCanvas) {
      dom.certificateCanvas.setAttribute('aria-label', 'Cezeri Ustalık Beratı önizlemesi');
      const ctx = dom.certificateCanvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, dom.certificateCanvas.width, dom.certificateCanvas.height);
    }
    closeCertificateModal();
    syncCertificateEntryPoints();
  }

  function captureCertificateSnapshot() {
    if (!canIssueCertificate()) {
      uiState.certificate.snapshot = null;
      syncCertificateEntryPoints();
      return null;
    }
    const now = new Date();
    const isSolo = uiState.mode === 'solo';
    const winner = isSolo ? 'SOLO' : uiState.durum.winner;
    const winStats = isSolo
      ? { correct: uiState.solo.correctCount, wrong: uiState.solo.wrongCount, locks: 0 }
      : { ...(uiState.stats[winner] || { correct: 0, wrong: 0, locks: 0 }) };
    const defaultName = isSolo
      ? 'Fil Saati Ustası'
      : (uiState.mode === 'bot' ? 'Oyuncu A' : `Oyuncu ${winner}`);

    uiState.certificate.snapshot = {
      mode: uiState.mode,
      isSolo,
      soloVariant: uiState.solo.variant,
      elapsedMs: uiState.lastSoloElapsedMs,
      remainingMs: uiState.solo.remainingMs,
      durationSec: uiState.solo.durationSec,
      faultCount: uiState.solo.faultCount,
      winner,
      pos: uiState.durum.pos,
      winTarget: N,
      buildLevel: uiState.buildLevel,
      botLevel: uiState.bot.level,
      stats: winStats,
      achievementsCount: uiState.achievements.unlocked.length,
      achievementsTotal: ACHIEVEMENTS_CATALOG.length,
      dateText: formatTurkishDate(now),
      serial: generateCertificateSerial(now),
      defaultName,
      accentTone: winner === 'B' ? 'B' : 'A'
    };
    syncCertificateEntryPoints();
    return uiState.certificate.snapshot;
  }

  function syncCertificateEntryPoints() {
    const eligible = canIssueCertificate() && Boolean(uiState.certificate.snapshot);
    if (dom.victoryCertBanner) {
      dom.victoryCertBanner.classList.toggle('is-hidden', !eligible);
    }
    if (dom.victoryCertSub && eligible && uiState.certificate.snapshot) {
      const snap = uiState.certificate.snapshot;
      dom.victoryCertSub.textContent = snap.isSolo
        ? `6/6 inşayı ${formatTimeMs(snap.elapsedMs)} sürede tamamladın — adını yazıp pirinç mühürlü PNG beratını indir.`
        : `${snap.defaultName} zaferi için pirinç mühürlü el yazması beratını adını ekleyip PNG olarak indir.`;
    }
    if (dom.postGameCertBtn) {
      dom.postGameCertBtn.classList.toggle('is-hidden', !eligible);
    }
  }

  function getCertificateFontSet() {
    const useNormal = uiState.settings.font === 'normal';
    return {
      serif: useNormal
        ? "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        : "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
      sans: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      mono: "'IBM Plex Mono', Consolas, monospace"
    };
  }

  function drawTrackedText(ctx, text, x, y, tracking, align = 'center') {
    const chars = Array.from(String(text || ''));
    if (!chars.length) return;
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalWidth = widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1);
    let cursorX = x;
    if (align === 'center') cursorX = x - totalWidth / 2;
    else if (align === 'right') cursorX = x - totalWidth;
    const prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i += 1) {
      ctx.fillText(chars[i], cursorX, y);
      cursorX += widths[i] + tracking;
    }
    ctx.textAlign = prevAlign;
  }

  function fitCertFontSize(ctx, text, maxWidth, startPx, minPx, fontWeight, fontFamily) {
    let size = startPx;
    while (size > minPx) {
      ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
      if (ctx.measureText(text).width <= maxWidth) return size;
      size -= size > 32 ? 2 : 1;
    }
    return minPx;
  }

  function wrapCertLines(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (let i = 0; i < words.length; i += 1) {
      const candidate = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawBalancedCitation(ctx, text, cx, startY, maxWidth, lineHeight, fontFamily) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    let fontSize = 21.5;
    let lines = [];
    while (fontSize >= 15.5) {
      ctx.font = `500 ${fontSize}px ${fontFamily}`;
      lines = wrapCertLines(ctx, text, maxWidth);
      if (lines.length <= 2) break;
      fontSize -= 1;
    }
    // 2 satırda tek kelimelik yetim satır oluşmasını önlemek için dengeli bölme
    if (lines.length === 2 && words.length >= 6) {
      let bestPair = lines;
      let bestDiff = Infinity;
      for (let split = 1; split < words.length; split += 1) {
        const l1 = words.slice(0, split).join(' ');
        const l2 = words.slice(split).join(' ');
        const w1 = ctx.measureText(l1).width;
        const w2 = ctx.measureText(l2).width;
        if (w1 <= maxWidth && w2 <= maxWidth) {
          const diff = Math.abs(w1 - w2);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestPair = [l1, l2];
          }
        }
      }
      lines = bestPair;
    }
    const yOffset = lines.length === 1 ? lineHeight * 0.45 : 0;
    lines.forEach((line, idx) => {
      ctx.fillText(line, cx, startY + yOffset + idx * lineHeight);
    });
    return lines;
  }

  function traceRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function traceNotchedRect(ctx, x, y, w, h, notch) {
    ctx.beginPath();
    ctx.moveTo(x + notch, y);
    ctx.lineTo(x + w - notch, y);
    ctx.arc(x + w, y, notch, Math.PI, Math.PI * 0.5, true);
    ctx.lineTo(x + w, y + h - notch);
    ctx.arc(x + w, y + h, notch, -Math.PI * 0.5, Math.PI, true);
    ctx.lineTo(x + notch, y + h);
    ctx.arc(x, y + h, notch, 0, -Math.PI * 0.5, true);
    ctx.lineTo(x, y + notch);
    ctx.arc(x, y, notch, Math.PI * 0.5, 0, true);
    ctx.closePath();
  }

  function drawEightPointStar(ctx, cx, cy, rOuter, rInner) {
    ctx.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const ang = (i * Math.PI) / 8 - Math.PI / 2;
      const rad = i % 2 === 0 ? rOuter : rInner;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawCertBackground(ctx, W, H, pal) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(0.55, pal.bgMid);
    bgGrad.addColorStop(1, pal.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Kenarlara hafif el yazması vinyet gölgesi
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, pal.vignette);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // Deterministik parşömen mikro dokusu (her çizimde aynı, titreşimsiz)
    ctx.save();
    ctx.fillStyle = pal.gridLine;
    let seed = 1206;
    for (let i = 0; i < 520; i += 1) {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      const px = (seed / 4294967296) * W;
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      const py = (seed / 4294967296) * H;
      const sz = (i % 3 === 0) ? 1.8 : 1.1;
      ctx.fillRect(px, py, sz, sz);
    }

    // İnce mühendislik/usturlap kılavuz çizgileri
    ctx.strokeStyle = pal.gridLine;
    ctx.lineWidth = 1;
    for (let gx = 160; gx < W; gx += 160) {
      ctx.beginPath();
      ctx.moveTo(gx, 66);
      ctx.lineTo(gx, H - 66);
      ctx.stroke();
    }
    for (let gy = 160; gy < H; gy += 160) {
      ctx.beginPath();
      ctx.moveTo(66, gy);
      ctx.lineTo(W - 66, gy);
      ctx.stroke();
    }

    // Merkezde çok hafif Artuklu 8 köşeli yıldız & çark filigranı
    const wx = W / 2;
    const wy = 450;
    ctx.strokeStyle = pal.watermark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(wx, wy, 215, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(wx, wy, 186, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawEightPointStar(ctx, wx, wy, 178, 86);
    ctx.stroke();
    drawEightPointStar(ctx, wx, wy, 118, 56);
    ctx.stroke();
    ctx.restore();
  }

  function drawCertFrame(ctx, W, H, pal, accent) {
    ctx.save();
    // Dış ağır pirinç cetvel
    ctx.strokeStyle = pal.borderOuter;
    ctx.lineWidth = 3.6;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    // İkinci ince cetvel
    ctx.strokeStyle = pal.borderInner;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(44, 44, W - 88, H - 88);

    // Cetvel arasına usturlap derece çentikleri
    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 1;
    for (let tx = 104; tx <= W - 104; tx += 24) {
      const major = (tx - 104) % 96 === 0;
      const len = major ? 9 : 5;
      ctx.beginPath();
      ctx.moveTo(tx, 44);
      ctx.lineTo(tx, 44 + len);
      ctx.moveTo(tx, H - 44);
      ctx.lineTo(tx, H - 44 - len);
      ctx.stroke();
    }
    for (let ty = 104; ty <= H - 104; ty += 24) {
      const major = (ty - 104) % 96 === 0;
      const len = major ? 9 : 5;
      ctx.beginPath();
      ctx.moveTo(44, ty);
      ctx.lineTo(44 + len, ty);
      ctx.moveTo(W - 44, ty);
      ctx.lineTo(W - 44 - len, ty);
      ctx.stroke();
    }

    // Köşeleri oyulmuş iç el yazması çerçevesi
    traceNotchedRect(ctx, 64, 64, W - 128, H - 128, 22);
    ctx.strokeStyle = pal.borderOuter;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4 Köşe Madalyonu
    const corners = [
      [64, 64],
      [W - 64, 64],
      [64, H - 64],
      [W - 64, H - 64]
    ];
    corners.forEach(([cx, cy]) => {
      ctx.fillStyle = pal.bgTop;
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.borderOuter;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      drawEightPointStar(ctx, cx, cy, 11, 5.2);
      ctx.strokeStyle = pal.borderInner;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawCertTopEmblem(ctx, cx, cy, pal, accent) {
    ctx.save();
    // Yatay inceltilmiş cetvel kanatları
    ctx.strokeStyle = pal.borderInner;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(220, cy);
    ctx.lineTo(cx - 56, cy);
    ctx.moveTo(cx + 56, cy);
    ctx.lineTo(1380, cy);
    ctx.stroke();

    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(260, cy + 6);
    ctx.lineTo(cx - 64, cy + 6);
    ctx.moveTo(cx + 64, cy + 6);
    ctx.lineTo(1340, cy + 6);
    ctx.stroke();

    // Kanat uçlarında küçük eşkenar dörtgen süsler
    [220, cx - 56, cx + 56, 1380].forEach((dx) => {
      ctx.fillStyle = pal.borderOuter;
      ctx.beginPath();
      ctx.moveTo(dx, cy - 4.5);
      ctx.lineTo(dx + 4.5, cy);
      ctx.lineTo(dx, cy + 4.5);
      ctx.lineTo(dx - 4.5, cy);
      ctx.closePath();
      ctx.fill();
    });

    // Merkez madalyon
    ctx.strokeStyle = pal.borderOuter;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, 29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = pal.bgTop;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.borderOuter;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    drawEightPointStar(ctx, cx, cy, 17, 7.5);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = pal.borderOuter;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCertElephantSchematic(ctx, boxX, boxY, boxW, boxH, pal, accent, fontSet) {
    ctx.save();
    traceRoundedRect(ctx, boxX, boxY, boxW, boxH, 4);
    ctx.fillStyle = pal.cardBg;
    ctx.fill();
    ctx.strokeStyle = pal.cardStroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // İç gravür çerçevesi
    traceRoundedRect(ctx, boxX + 8, boxY + 8, boxW - 16, boxH - 16, 2);
    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    const cx = boxX + boxW / 2;
    ctx.fillStyle = pal.eyebrowColor;
    ctx.font = `600 13px ${fontSet.mono}`;
    drawTrackedText(ctx, 'ŞEKİL I · FİL SAATİ', cx, boxY + 30, 1.8, 'center');

    // Çizim alanı merkezi (sy = boxY + 52)
    const sy = boxY + 52;

    // 1. Anka Kuşu & Hale
    ctx.strokeStyle = pal.borderInner;
    ctx.lineWidth = 1;
    ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath();
    ctx.arc(cx, sy + 18, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = pal.engravingStroke;
    ctx.fillStyle = pal.engravingFill;
    ctx.lineWidth = 1.3;
    // Kanatlar
    ctx.beginPath();
    ctx.moveTo(cx - 4, sy + 20);
    ctx.quadraticCurveTo(cx - 20, sy + 14, cx - 22, sy + 4);
    ctx.quadraticCurveTo(cx - 12, sy + 10, cx - 4, sy + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 4, sy + 20);
    ctx.quadraticCurveTo(cx + 20, sy + 14, cx + 22, sy + 4);
    ctx.quadraticCurveTo(cx + 12, sy + 10, cx + 4, sy + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kuş gövdesi & başı
    ctx.fillStyle = pal.engravingAccent;
    ctx.beginPath();
    ctx.ellipse(cx, sy + 19, 5.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, sy + 10, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. Kubbe & Saat Penceresi
    ctx.beginPath();
    ctx.moveTo(cx - 44, sy + 60);
    ctx.bezierCurveTo(cx - 42, sy + 36, cx - 22, sy + 28, cx, sy + 28);
    ctx.bezierCurveTo(cx + 22, sy + 28, cx + 42, sy + 36, cx + 44, sy + 60);
    ctx.closePath();
    ctx.fillStyle = pal.engravingFill;
    ctx.fill();
    ctx.strokeStyle = pal.engravingStroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Kubbe kaburgaları
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(cx, sy + 28);
    ctx.lineTo(cx, sy + 60);
    ctx.moveTo(cx, sy + 28);
    ctx.quadraticCurveTo(cx - 18, sy + 38, cx - 20, sy + 60);
    ctx.moveTo(cx, sy + 28);
    ctx.quadraticCurveTo(cx + 18, sy + 38, cx + 20, sy + 60);
    ctx.stroke();

    // Kubbe kornişi
    ctx.fillStyle = pal.brassMid;
    ctx.fillRect(cx - 48, sy + 60, 96, 6);
    ctx.strokeRect(cx - 48, sy + 60, 96, 6);

    // Yarım daire saat delikleri
    ctx.beginPath();
    ctx.arc(cx, sy + 78, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = pal.engravingAccent;
    ctx.fill();
    ctx.stroke();

    // 3. Pirinç Kule Sütunları & Gövde
    ctx.fillStyle = pal.engravingFill;
    ctx.fillRect(cx - 32, sy + 78, 64, 96);
    ctx.strokeStyle = pal.borderHairline;
    ctx.strokeRect(cx - 32, sy + 78, 64, 96);

    ctx.fillStyle = pal.brassMid;
    ctx.strokeStyle = pal.engravingStroke;
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - 40, sy + 66, 8, 110);
    ctx.strokeRect(cx - 40, sy + 66, 8, 110);
    ctx.fillRect(cx + 32, sy + 66, 8, 110);
    ctx.strokeRect(cx + 32, sy + 66, 8, 110);

    // Orta kat kirişi & alt platform
    ctx.fillRect(cx - 44, sy + 114, 88, 5);
    ctx.strokeRect(cx - 44, sy + 114, 88, 5);
    ctx.fillRect(cx - 48, sy + 174, 96, 7);
    ctx.strokeRect(cx - 48, sy + 174, 96, 7);

    // 4. Dişli Çark & İki Başlı Ejderha Kolları
    ctx.save();
    ctx.translate(cx, sy + 96);
    ctx.strokeStyle = pal.brassDark;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = pal.brassLight;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ejderha kolları
    ctx.strokeStyle = pal.accentB;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.quadraticCurveTo(-22, 10, -28, -5);
    ctx.moveTo(7, 2);
    ctx.quadraticCurveTo(22, 10, 28, -5);
    ctx.stroke();
    ctx.fillStyle = pal.brassMid;
    ctx.beginPath();
    ctx.arc(-28, -6, 3, 0, Math.PI * 2);
    ctx.arc(28, -6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Kâtip Figürü & Dakika Kadranı
    ctx.strokeStyle = pal.borderOuter;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.arc(cx, sy + 162, 24, Math.PI, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = pal.engravingAccent;
    ctx.strokeStyle = pal.engravingStroke;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - 11, sy + 162);
    ctx.quadraticCurveTo(cx - 10, sy + 138, cx, sy + 138);
    ctx.quadraticCurveTo(cx + 10, sy + 138, cx + 11, sy + 162);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Kâtip başı & sarığı
    ctx.fillStyle = pal.bgTop;
    ctx.beginPath();
    ctx.arc(cx, sy + 132, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Kalem çubuğu
    ctx.strokeStyle = pal.brassDark;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + 6, sy + 148);
    ctx.lineTo(cx + 24, sy + 140);
    ctx.stroke();

    // 6. Hint Fili Gövdesi, Su Haznesi, Tarcehar Kâsesi & Mahout
    ctx.strokeStyle = pal.engravingStroke;
    ctx.lineWidth = 1.4;
    // Bacaklar
    ctx.fillStyle = pal.engravingFill;
    [
      [cx - 42, sy + 216, 14, 30],
      [cx - 22, sy + 220, 12, 26],
      [cx + 14, sy + 220, 12, 26],
      [cx + 30, sy + 216, 14, 30]
    ].forEach(([lx, ly, lw, lh]) => {
      ctx.fillRect(lx, ly, lw, lh);
      ctx.strokeRect(lx, ly, lw, lh);
    });

    // Fil gövdesi
    ctx.beginPath();
    ctx.moveTo(cx - 52, sy + 206);
    ctx.bezierCurveTo(cx - 50, sy + 180, cx - 22, sy + 176, cx + 6, sy + 176);
    ctx.bezierCurveTo(cx + 36, sy + 176, cx + 54, sy + 188, cx + 54, sy + 208);
    ctx.bezierCurveTo(cx + 54, sy + 226, cx + 38, sy + 230, cx + 2, sy + 230);
    ctx.bezierCurveTo(cx - 34, sy + 230, cx - 50, sy + 222, cx - 52, sy + 206);
    ctx.closePath();
    ctx.fillStyle = pal.engravingFill;
    ctx.fill();
    ctx.stroke();

    // Fil hortumu
    ctx.beginPath();
    ctx.moveTo(cx - 46, sy + 194);
    ctx.bezierCurveTo(cx - 64, sy + 192, cx - 72, sy + 206, cx - 74, sy + 222);
    ctx.bezierCurveTo(cx - 75, sy + 232, cx - 84, sy + 234, cx - 82, sy + 226);
    ctx.stroke();

    // Fil kulağı, gözü ve fildişi
    ctx.beginPath();
    ctx.moveTo(cx - 42, sy + 194);
    ctx.quadraticCurveTo(cx - 32, sy + 194, cx - 34, sy + 210);
    ctx.quadraticCurveTo(cx - 44, sy + 214, cx - 44, sy + 202);
    ctx.closePath();
    ctx.fillStyle = pal.cardBg;
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.engravingStroke;
    ctx.beginPath();
    ctx.arc(cx - 52, sy + 198, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx - 55, sy + 210);
    ctx.quadraticCurveTo(cx - 68, sy + 214, cx - 75, sy + 206);
    ctx.quadraticCurveTo(cx - 66, sy + 207, cx - 55, sy + 205);
    ctx.closePath();
    ctx.fillStyle = pal.bgTop;
    ctx.fill();
    ctx.stroke();

    // Kuyruk
    ctx.beginPath();
    ctx.moveTo(cx + 54, sy + 204);
    ctx.quadraticCurveTo(cx + 64, sy + 214, cx + 60, sy + 232);
    ctx.stroke();

    // Su haznesi kesit penceresi & Delikli Tarcehar Kâsesi
    traceRoundedRect(ctx, cx - 26, sy + 186, 52, 34, 2);
    ctx.fillStyle = pal.bgTop;
    ctx.fill();
    ctx.strokeStyle = pal.brassDark;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = pal.engravingWater;
    ctx.fillRect(cx - 24, sy + 200, 48, 18);

    // Tarcehar bakır kâsesi
    ctx.fillStyle = pal.brassMid;
    ctx.strokeStyle = pal.engravingStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, sy + 198);
    ctx.lineTo(cx + 10, sy + 198);
    ctx.quadraticCurveTo(cx + 8, sy + 209, cx, sy + 209);
    ctx.quadraticCurveTo(cx - 8, sy + 209, cx - 10, sy + 198);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mahout (Fil Bakıcısı)
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx - 56, sy + 189);
    ctx.quadraticCurveTo(cx - 50, sy + 175, cx - 44, sy + 189);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.bgTop;
    ctx.beginPath();
    ctx.arc(cx - 50, sy + 173, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.brassDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 54, sy + 180);
    ctx.lineTo(cx - 65, sy + 172);
    ctx.stroke();

    // Pirinç kaide tabanı
    ctx.fillStyle = pal.brassMid;
    ctx.strokeStyle = pal.engravingStroke;
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - 76, sy + 246, 152, 7);
    ctx.strokeRect(cx - 76, sy + 246, 152, 7);

    // Alt gravür etiketi
    ctx.fillStyle = pal.inkMuted;
    ctx.font = `500 12px ${fontSet.mono}`;
    drawTrackedText(ctx, '6 / 6 PARÇA · HİYEL ÇİZİMİ', cx, boxY + boxH - 18, 1.5, 'center');
    ctx.restore();
  }

  function drawCurvedArcText(ctx, text, cx, cy, radius, centerAngle, charStepRad, bottomArc = false) {
    const chars = Array.from(String(text || ''));
    if (!chars.length) return;
    const totalSpan = (chars.length - 1) * charStepRad;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < chars.length; i += 1) {
      const offset = -totalSpan / 2 + i * charStepRad;
      const angle = bottomArc ? centerAngle - offset : centerAngle + offset;
      ctx.save();
      ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.rotate(bottomArc ? angle - Math.PI / 2 : angle + Math.PI / 2);
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCertBrassSeal(ctx, cx, cy, pal, ribbonColor, sealBadgeText, fontSet) {
    ctx.save();

    // Alt kurdele kuyrukları (lapis lacivert veya aşıboyası kırmızı + altın ince şerit)
    [-1, 1].forEach((dir) => {
      ctx.save();
      ctx.translate(cx + dir * 24, cy + 72);
      ctx.rotate(dir * -0.18);
      ctx.beginPath();
      ctx.moveTo(-21, 0);
      ctx.lineTo(21, 0);
      ctx.lineTo(21, 108);
      ctx.lineTo(0, 88);
      ctx.lineTo(-21, 108);
      ctx.closePath();
      ctx.fillStyle = ribbonColor;
      ctx.fill();
      ctx.strokeStyle = pal.brassMid;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Kurdele iç altın cetvel şeridi
      ctx.strokeStyle = pal.brassLight;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.lineTo(-14, 96);
      ctx.moveTo(14, 6);
      ctx.lineTo(14, 96);
      ctx.stroke();
      ctx.restore();
    });

    // Pirinç mühür dış tırtıklı kabartma gövdesi (28 dişli)
    const teeth = 28;
    const rOut = 104;
    const rIn = 96;
    ctx.save();
    ctx.shadowColor = 'rgba(20, 14, 6, 0.28)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;

    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i += 1) {
      const ang = (i * Math.PI) / teeth - Math.PI / 2;
      const rad = i % 2 === 0 ? rOut : rIn;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const metalGrad = ctx.createRadialGradient(cx - 32, cy - 36, 12, cx, cy, rOut + 10);
    metalGrad.addColorStop(0, pal.sealHighlight);
    metalGrad.addColorStop(0.28, pal.brassLight);
    metalGrad.addColorStop(0.68, pal.brassMid);
    metalGrad.addColorStop(1, pal.brassDark);
    ctx.fillStyle = metalGrad;
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = pal.brassRim;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Kabartma halkaları
    ctx.strokeStyle = pal.sealInk;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pal.sealHighlight;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, 85, 0, Math.PI * 2);
    ctx.stroke();

    // İç çember çerçevesi
    ctx.strokeStyle = pal.sealInk;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 57, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pal.sealHighlight;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.stroke();

    // Dairesel mühür yazısı (Üst yay + Alt yay)
    ctx.fillStyle = pal.sealInk;
    ctx.font = `700 12.5px ${fontSet.mono}`;
    drawCurvedArcText(ctx, 'CEZERİ USTALIK MÜHRÜ', cx, cy, 71.5, -Math.PI / 2, 0.138, false);
    drawCurvedArcText(ctx, 'KİTÂB-ÜL HİYEL · 1206', cx, cy, 71.5, Math.PI / 2, 0.132, true);

    // Sol ve sağ ayırıcı yıldızlar
    ctx.font = `700 12px ${fontSet.sans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', cx - 71.5, cy);
    ctx.fillText('✦', cx + 71.5, cy);

    // Merkez çark & başarı damgası
    ctx.strokeStyle = pal.sealInk;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, 45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = pal.sealInk;
    ctx.font = `700 14px ${fontSet.sans}`;
    ctx.fillText('✦', cx, cy - 26);

    ctx.font = `700 31px ${fontSet.mono}`;
    ctx.fillText(sealBadgeText, cx, cy + 3);

    ctx.font = `700 11px ${fontSet.mono}`;
    drawTrackedText(ctx, 'ONAYLI', cx, cy + 29, 2.2, 'center');

    // Mühür altı açıklama
    ctx.fillStyle = pal.eyebrowColor;
    ctx.font = `600 13px ${fontSet.mono}`;
    drawTrackedText(ctx, 'PİRİNÇ USTALIK MÜHRÜ', cx, cy + 202, 1.8, 'center');
    ctx.restore();
  }

  function buildCertificateCitation(snap) {
    if (snap.isSolo) {
      const elapsedStr = formatTimeMs(snap.elapsedMs);
      if (snap.soloVariant === 'fault') {
        return `Solo Arıza Modunda bozulan çarkları onarıp Fil Saatini ${elapsedStr} sürede 6/6 parça ile tamamlayarak "Baş Usta Mekanikçi" unvanına hak kazanmıştır.`;
      }
      return `Solo (Süreli) inşa görevinde Fil Saatini ${elapsedStr} sürede 6/6 parça ile tamamlayarak "Fil Saati Mimarı" unvanına hak kazanmıştır.`;
    }
    const posStr = formatSigned(snap.pos);
    if (snap.mode === 'bot') {
      const botLabel = BOT_CONFIG[snap.botLevel]?.label || "Cezeri'nin Çırağı";
      return `${botLabel} karşısında ±${snap.winTarget} düellosunu ${posStr} konumunda kazanarak Fil Saatini tamamlamış ve "Fil Saati Baş Ustası" unvanına hak kazanmıştır.`;
    }
    if (snap.mode === 'online') {
      return `Çevrimiçi Düello (±${snap.winTarget}) mücadelesinde ${posStr} hedefine ulaşarak Fil Saatini tamamlamış ve "Hiyel Düello Şampiyonu" unvanına hak kazanmıştır.`;
    }
    if (snap.mode === 'split') {
      return `2 Bölmeli Düello (±${snap.winTarget}) mücadelesinde ${posStr} hedefine ulaşarak Fil Saatini tamamlamış ve "Hiyel Düello Şampiyonu" unvanına hak kazanmıştır.`;
    }
    return `2 Kişilik Düello (±${snap.winTarget}) mücadelesinde ${posStr} hedefine ulaşarak Fil Saatini tamamlamış ve "Hiyel Düello Şampiyonu" unvanına hak kazanmıştır.`;
  }

  function buildCertificateLedgerCells(snap) {
    const acc = calcAccuracy(snap.stats);
    const recText = `${snap.stats.correct} / ${snap.stats.wrong} (${acc})`;
    if (snap.isSolo) {
      const modeText = snap.soloVariant === 'fault' ? 'Solo · Arıza Modu' : 'Solo (Süreli)';
      const buildText = snap.soloVariant === 'fault'
        ? `${snap.buildLevel} / ${BUILD_MAX} · Arıza: ${snap.faultCount}`
        : `${snap.buildLevel} / ${BUILD_MAX} Parça`;
      return [
        { label: 'OYUN MODU', value: modeText },
        { label: 'TAMAMLAMA SÜRESİ', value: `${formatTimeMs(snap.elapsedMs)} / ${formatTimeMs(snap.durationSec * 1000)}` },
        { label: 'DOĞRU / YANLIŞ', value: recText },
        { label: 'İNŞA SEVİYESİ', value: buildText }
      ];
    }
    const modeLabel = snap.mode === 'bot'
      ? `Bot (${BOT_CONFIG[snap.botLevel]?.label || 'Kalfa'})`
      : snap.mode === 'online'
        ? `Çevrimiçi (±${snap.winTarget})`
        : snap.mode === 'split'
          ? `2 Bölmeli (±${snap.winTarget})`
          : `2 Kişilik Düello (±${snap.winTarget})`;
    const goalTag = snap.winner === 'A' ? 'Kuş Hedefi' : 'Fil Hedefi';
    return [
      { label: 'OYUN MODU', value: modeLabel },
      { label: 'FİNAL KONUM', value: `${formatSigned(snap.pos)} (${goalTag})` },
      { label: 'DOĞRU / YANLIŞ', value: recText },
      { label: 'İNŞA SEVİYESİ', value: `${snap.buildLevel} / ${BUILD_MAX} Parça` }
    ];
  }

  function drawCertLedger(ctx, x, y, w, h, pal, accent, snap, fontSet) {
    ctx.save();
    // Başlık bandı
    ctx.fillStyle = pal.eyebrowColor;
    ctx.font = `600 13.5px ${fontSet.mono}`;
    drawTrackedText(ctx, 'BAŞARI VE İNŞA KAYIT CETVELİ', x + w / 2, y + 18, 2.2, 'center');

    // 2×2 Çizgili Tablo Kutusu
    const gridY = y + 34;
    const gridH = 212;
    const halfW = w / 2;
    const halfH = gridH / 2;

    traceRoundedRect(ctx, x, gridY, w, gridH, 4);
    ctx.fillStyle = pal.cardBg;
    ctx.fill();
    ctx.strokeStyle = pal.cardStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // İç cetvel ayırıcıları
    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + halfW, gridY + 12);
    ctx.lineTo(x + halfW, gridY + gridH - 12);
    ctx.moveTo(x + 14, gridY + halfH);
    ctx.lineTo(x + w - 14, gridY + halfH);
    ctx.stroke();

    const cells = buildCertificateLedgerCells(snap);
    cells.forEach((cell, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cellCx = x + col * halfW + halfW / 2;
      const cellTop = gridY + row * halfH;

      ctx.fillStyle = pal.inkMuted;
      ctx.font = `600 12.5px ${fontSet.mono}`;
      drawTrackedText(ctx, cell.label, cellCx, cellTop + 36, 1.5, 'center');

      const valSize = fitCertFontSize(ctx, cell.value, halfW - 36, 23, 13, '700', fontSet.sans);
      ctx.font = `700 ${valSize}px ${fontSet.sans}`;
      ctx.fillStyle = idx === 1 ? accent : pal.inkPrimary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(cell.value, cellCx, cellTop + 74, halfW - 28);
    });

    // Alt kültür & rozet şeridi
    const ribbonY = gridY + gridH + 16;
    const ribbonH = 44;
    traceRoundedRect(ctx, x, ribbonY, w, ribbonH, 3);
    ctx.fillStyle = pal.cardBg;
    ctx.fill();
    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    const badgeInfo = `5 Medeniyet · 1 Mekanizma   ✦   Cezeri'nin Mührü: ${snap.achievementsCount}/${snap.achievementsTotal} Rozet`;
    const badgeSize = fitCertFontSize(ctx, badgeInfo, w - 28, 14, 10.5, '600', fontSet.mono);
    ctx.fillStyle = pal.inkSecondary;
    ctx.font = `600 ${badgeSize}px ${fontSet.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeInfo, x + w / 2, ribbonY + ribbonH / 2, w - 24);

    // El-Cezeri vecizesi
    const quoteText = '“Uygulamaya dönüşmeyen her teknik bilim, doğru ile yanlış arasında kalır.” — El-Cezeri';
    const quoteSize = fitCertFontSize(ctx, quoteText, w - 16, 17.5, 12.5, 'italic 500', fontSet.serif);
    ctx.fillStyle = pal.inkMuted;
    ctx.font = `italic 500 ${quoteSize}px ${fontSet.serif}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(quoteText, x + w / 2, y + h - 8, w - 12);
    ctx.restore();
  }

  function drawCertFooter(ctx, W, pal, snap, fontSet) {
    ctx.save();
    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(108, 974);
    ctx.lineTo(W - 108, 974);
    ctx.stroke();

    ctx.textBaseline = 'alphabetic';

    // Sol: Tarih
    ctx.fillStyle = pal.inkMuted;
    ctx.font = `600 12px ${fontSet.mono}`;
    drawTrackedText(ctx, 'TARİH', 112, 1002, 1.8, 'left');
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = `600 16px ${fontSet.sans}`;
    ctx.textAlign = 'left';
    ctx.fillText(snap.dateText, 112, 1026);

    // Merkez: Belge No & Fuar Hatırası
    ctx.fillStyle = pal.eyebrowColor;
    ctx.font = `600 13px ${fontSet.mono}`;
    drawTrackedText(ctx, `BELGE NO: ${snap.serial}`, W / 2, 1002, 1.8, 'center');
    ctx.fillStyle = pal.inkSecondary;
    ctx.font = `500 14.5px ${fontSet.sans}`;
    ctx.textAlign = 'center';
    ctx.fillText('Cezeri Fil Saati Bilgi Düellosu · TÜBİTAK Bilim Fuarı Hatırası', W / 2, 1026, 640);

    // Sağ: Kaynak
    ctx.fillStyle = pal.inkMuted;
    ctx.font = `600 12px ${fontSet.mono}`;
    drawTrackedText(ctx, 'KAYNAK ESER', W - 112, 1002, 1.8, 'right');
    ctx.fillStyle = pal.inkPrimary;
    ctx.font = `600 16px ${fontSet.sans}`;
    ctx.textAlign = 'right';
    ctx.fillText('Kitâb-ül Hiyel · Artuklu (1206)', W - 112, 1026);
    ctx.restore();
  }

  function renderCertificateCanvas() {
    const canvas = dom.certificateCanvas;
    const snap = uiState.certificate.snapshot;
    if (!canvas || !snap) return false;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const W = CERT_CANVAS_WIDTH;
    const H = CERT_CANVAS_HEIGHT;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    const pal = CERT_PALETTES[uiState.certificate.style] || CERT_PALETTES.parchment;
    const accent = snap.accentTone === 'B' ? pal.accentB : pal.accentA;
    const ribbonColor = snap.accentTone === 'B' ? (pal.ribbonB || pal.accentB) : (pal.ribbonA || pal.accentA);
    const fontSet = getCertificateFontSet();
    const displayName = sanitizeCertName(uiState.certificate.customName) || snap.defaultName;

    ctx.clearRect(0, 0, W, H);
    drawCertBackground(ctx, W, H, pal);
    drawCertFrame(ctx, W, H, pal, accent);
    drawCertTopEmblem(ctx, W / 2, 126, pal, accent);

    // Üst Başlık
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = pal.eyebrowColor;
    ctx.font = `600 16.5px ${fontSet.mono}`;
    drawTrackedText(ctx, 'EL-CEZERİ · KİTÂB-ÜL HİYEL · 1206 · DİYARBAKIR', W / 2, 182, 3.2, 'center');

    ctx.fillStyle = pal.titleColor;
    ctx.font = `700 66px ${fontSet.serif}`;
    drawTrackedText(ctx, 'USTALIK BERATI', W / 2, 246, 5.5, 'center');

    ctx.fillStyle = pal.inkSecondary;
    ctx.font = `600 17px ${fontSet.sans}`;
    drawTrackedText(ctx, 'FİL SAATİ BİLGİ DÜELLOSU VE MEKANİK İNŞA BELGESİ', W / 2, 279, 2.8, 'center');

    // Başlık altı ayırıcı ince cetvel
    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(280, 300);
    ctx.lineTo(W - 280, 300);
    ctx.stroke();

    // Alıcı İsim Şeridi
    const subtitleText = "İşbu berat, El-Cezeri'nin Fil Saati mekanizmasını üstün başarıyla tamamlayan";
    const subSize = fitCertFontSize(ctx, subtitleText, 1180, 22, 15, 'italic 500', fontSet.serif);
    ctx.fillStyle = pal.inkSecondary;
    ctx.font = `italic 500 ${subSize}px ${fontSet.serif}`;
    ctx.textAlign = 'center';
    ctx.fillText(subtitleText, W / 2, 344, 1180);

    const nameSize = fitCertFontSize(ctx, displayName, 1140, 68, 20, '700', fontSet.serif);
    ctx.font = `700 ${nameSize}px ${fontSet.serif}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.fillText(displayName, W / 2, 422, 1140);

    // İsim altı süslü pirinç alt çizgi
    ctx.strokeStyle = pal.borderInner;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(370, 448);
    ctx.lineTo(W / 2 - 22, 448);
    ctx.moveTo(W / 2 + 22, 448);
    ctx.lineTo(W - 370, 448);
    ctx.stroke();

    ctx.fillStyle = pal.borderOuter;
    ctx.beginPath();
    ctx.moveTo(W / 2, 441);
    ctx.lineTo(W / 2 + 7, 448);
    ctx.lineTo(W / 2, 455);
    ctx.lineTo(W / 2 - 7, 448);
    ctx.closePath();
    ctx.fill();

    // Başarı Açıklaması (dengeli 2 satır, sıfır kelime kesintisi)
    ctx.fillStyle = pal.inkPrimary;
    ctx.textAlign = 'center';
    drawBalancedCitation(ctx, buildCertificateCitation(snap), W / 2, 492, 1180, 32, fontSet.sans);

    // Alt 3 sütun bölümü üst ayırıcı
    ctx.strokeStyle = pal.borderHairline;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(108, 560);
    ctx.lineTo(W - 108, 560);
    ctx.stroke();
    ctx.restore();

    // Sol: Fil Saati Gravürü | Orta: Başarı Kayıt Cetveli | Sağ: Pirinç Mühür
    const sealText = snap.isSolo ? `${snap.buildLevel}/${BUILD_MAX}` : formatSigned(snap.pos);
    drawCertElephantSchematic(ctx, 108, 588, 304, 360, pal, accent, fontSet);
    drawCertLedger(ctx, 446, 588, 688, 360, pal, accent, snap, fontSet);
    drawCertBrassSeal(ctx, 1329, 738, pal, ribbonColor, sealText, fontSet);
    drawCertFooter(ctx, W, pal, snap, fontSet);

    // Erişilebilirlik açıklaması
    canvas.setAttribute(
      'aria-label',
      `${displayName} için Cezeri Ustalık Beratı: ${buildCertificateCitation(snap)}`
    );
    return true;
  }

  function setCertificateStyle(styleKey, opts = {}) {
    const valid = CERT_PALETTES[styleKey] ? styleKey : 'parchment';
    uiState.certificate.style = valid;
    if (opts.fromUser) uiState.certificate.userPickedStyle = true;
    document.querySelectorAll('[data-cert-style]').forEach((btn) => {
      const selected = btn.dataset.certStyle === valid;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
    });
    if (opts.render !== false && uiState.certificate.snapshot) renderCertificateCanvas();
  }

  function updateCertClearBtnVisibility() {
    if (!dom.certClearNameBtn || !dom.certRecipientInput) return;
    dom.certClearNameBtn.classList.toggle('is-hidden', dom.certRecipientInput.value.length === 0);
  }

  function ensureCertFontsLoaded() {
    if (uiState.certificate.fontsHooked || !document.fonts) return;
    uiState.certificate.fontsHooked = true;
    const loaders = [];
    if (typeof document.fonts.load === 'function') {
      [
        '700 48px "Cormorant Garamond"',
        'italic 500 22px "Cormorant Garamond"',
        '600 16px "IBM Plex Sans"',
        '600 14px "IBM Plex Mono"'
      ].forEach((spec) => {
        try { loaders.push(document.fonts.load(spec).catch(() => {})); } catch (_) {}
      });
    }
    const pending = loaders.length ? Promise.all(loaders) : (document.fonts.ready || Promise.resolve());
    pending.then(() => {
      if (dom.certificateModal?.classList.contains('is-open') && uiState.certificate.snapshot) {
        renderCertificateCanvas();
      }
    }).catch(() => {});
  }

  function openCertificateModal(triggerEl = null) {
    if (!dom.certificateModal || !canIssueCertificate()) return;
    if (!uiState.certificate.snapshot) captureCertificateSnapshot();
    if (!uiState.certificate.snapshot) return;

    const explicitTrigger = (triggerEl && typeof triggerEl.focus === 'function') ? triggerEl : null;
    if (!dom.certificateModal.classList.contains('is-open')) captureModalTrigger(explicitTrigger);
    stopHydroAnim();
    stopSpeechNarration();

    // Kullanıcı henüz berat stilini elle seçmediyse aktif uygulama temasıyla eşitle
    if (!uiState.certificate.userPickedStyle) {
      uiState.certificate.style = CERT_PALETTES[uiState.settings.theme] ? uiState.settings.theme : 'parchment';
    }

    // Solo modda oyuncu henüz berat adını elle düzenlemediyse/temizlemediyse liderlik alanından aktar
    if (!uiState.certificate.nameTouchedByUser && !uiState.certificate.customName && uiState.mode === 'solo' && dom.soloPlayerNameInput?.value) {
      uiState.certificate.customName = sanitizeCertName(dom.soloPlayerNameInput.value);
    }

    if (dom.certRecipientInput) {
      dom.certRecipientInput.value = uiState.certificate.customName;
      dom.certRecipientInput.placeholder = 'Örn: Zeynep Kaya veya 8/A Ekibi';
    }
    updateCertClearBtnVisibility();

    if (dom.certDownloadStatus) {
      dom.certDownloadStatus.textContent = '';
      dom.certDownloadStatus.classList.add('is-hidden');
      dom.certDownloadStatus.classList.remove('is-error');
    }

    setCertificateStyle(uiState.certificate.style, { render: false });
    renderCertificateCanvas();
    ensureCertFontsLoaded();

    const panel = dom.certificateModal.querySelector('.settings-panel');
    if (panel) panel.scrollTop = 0;
    dom.certificateModal.classList.add('is-open');
    dom.certificateModal.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => {
      if (dom.certificateModal.classList.contains('is-open')) {
        const focusTarget = dom.closeCertXBtn || dom.certDownloadBtn;
        if (focusTarget) {
          try { focusTarget.focus({ preventScroll: true }); } catch (_) { focusTarget.focus(); }
        }
        if (panel) panel.scrollTop = 0;
      }
    }, 30);
  }

  function closeCertificateModal() {
    if (!dom.certificateModal) return;
    const wasOpen = dom.certificateModal.classList.contains('is-open');
    dom.certificateModal.classList.remove('is-open');
    dom.certificateModal.setAttribute('aria-hidden', 'true');
    syncHydroAnimLifecycle();
    if (wasOpen) {
      restoreModalFocus();
      if (dom.certificateModal.contains(document.activeElement)) {
        const fallback = (!dom.victoryModal.classList.contains('is-hidden') && !dom.victoryCertBanner?.classList.contains('is-hidden') && dom.victoryCertBtn)
          || (!dom.victoryModal.classList.contains('is-hidden') && dom.playAgainBtn)
          || (!dom.postGameCard?.classList.contains('is-hidden') && !dom.postGameCertBtn?.classList.contains('is-hidden') && dom.postGameCertBtn)
          || null;
        if (fallback && typeof fallback.focus === 'function') {
          try { fallback.focus({ preventScroll: true }); } catch (_) { fallback.focus(); }
        } else if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
      }
    }
  }

  function downloadCertificatePng() {
    const canvas = dom.certificateCanvas;
    if (!canvas || !uiState.certificate.snapshot || uiState.certificate.exporting) return;
    uiState.certificate.exporting = true;
    const ok = renderCertificateCanvas();
    if (!ok) {
      uiState.certificate.exporting = false;
      if (dom.certDownloadStatus) {
        dom.certDownloadStatus.textContent = '✕ Berat oluşturulamadı, tarayıcınız Canvas çizimini desteklemiyor.';
        dom.certDownloadStatus.classList.remove('is-hidden');
        dom.certDownloadStatus.classList.add('is-error');
      }
      return;
    }

    const slug = slugifyForFilename(uiState.certificate.customName);
    const filename = slug ? `cezeri-ustalik-berati-${slug}.png` : 'cezeri-ustalik-berati.png';

    const finishExport = () => {
      uiState.certificate.exporting = false;
    };

    const triggerLinkDownload = (href, revokeAfter = false) => {
      try {
        const link = document.createElement('a');
        link.href = href;
        link.download = filename;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (revokeAfter) {
          window.setTimeout(() => {
            try { URL.revokeObjectURL(href); } catch (_) {}
          }, 60000);
        }
        playMechanicalSound('correct');
        flashButtonLabel(dom.certDownloadBtn, 'İndirildi ✓', '⬇ PNG Olarak İndir', 1600);
        if (dom.certDownloadStatus) {
          dom.certDownloadStatus.textContent = `✓ "${filename}" PNG olarak indirildi!`;
          dom.certDownloadStatus.classList.remove('is-hidden', 'is-error');
        }
      } finally {
        finishExport();
      }
    };

    try {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => {
          try {
            if (blob) {
              const url = URL.createObjectURL(blob);
              triggerLinkDownload(url, true);
            } else {
              triggerLinkDownload(canvas.toDataURL('image/png'), false);
            }
          } catch (_) {
            finishExport();
            if (dom.certDownloadStatus) {
              dom.certDownloadStatus.textContent = '✕ PNG dosyası indirilemedi. Lütfen tekrar deneyin.';
              dom.certDownloadStatus.classList.remove('is-hidden');
              dom.certDownloadStatus.classList.add('is-error');
            }
            playMechanicalSound('wrong');
          }
        }, 'image/png');
      } else {
        triggerLinkDownload(canvas.toDataURL('image/png'), false);
      }
    } catch (_) {
      finishExport();
      if (dom.certDownloadStatus) {
        dom.certDownloadStatus.textContent = '✕ PNG dosyası indirilemedi. Lütfen tekrar deneyin.';
        dom.certDownloadStatus.classList.remove('is-hidden');
        dom.certDownloadStatus.classList.add('is-error');
      }
      playMechanicalSound('wrong');
    }
  }

  /* ==========================================================================
     ÇEVRİMİÇİ MULTIPLAYER (PeerJS WebRTC — Yalnızca Gerektiğinde Tembel Yükleme)
     ========================================================================== */
  let peerJsLoadPromise = null;

  function ensurePeerJsLoaded() {
    if (typeof window.Peer !== 'undefined') return Promise.resolve(true);
    if (peerJsLoadPromise) return peerJsLoadPromise;
    peerJsLoadPromise = new Promise((resolve) => {
      let settled = false;
      const script = document.createElement('script');
      script.src = PEERJS_CDN_URL;
      script.async = true;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (!ok) {
          peerJsLoadPromise = null;
          script.remove();
        }
        resolve(ok);
      };
      const timer = window.setTimeout(() => done(false), 9000);
      script.onload = () => done(typeof window.Peer !== 'undefined');
      script.onerror = () => done(false);
      document.head.appendChild(script);
    });
    return peerJsLoadPromise;
  }

  function generateRoomCode() {
    return `CEZ-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  function normalizeRoomCode(raw) {
    const str = String(raw || '').trim();
    const directMatch = str.match(/CEZ-?(\d{4})/i);
    if (directMatch) return `CEZ-${directMatch[1]}`;
    const paramMatch = str.match(/[?&]oda=([^&#]+)/i);
    if (paramMatch) {
      let decoded = paramMatch[1];
      try { decoded = decodeURIComponent(decoded); } catch (_) {}
      const nested = decoded.match(/CEZ-?(\d{4})/i) || decoded.match(/(\d{4})/);
      if (nested) return `CEZ-${nested[1]}`;
    }
    const clean = str.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (/^\d{4}$/.test(clean)) return `CEZ-${clean}`;
    return clean.startsWith('CEZ') && clean.length >= 7 ? `CEZ-${clean.slice(3, 7)}` : clean;
  }

  function codeToPeerId(code) {
    return `${PEER_PREFIX}${code.replace(/[^A-Z0-9]/g, '')}`;
  }

  function resetOnlineLobbyDom(badgeText = 'Bağlantı Yok', hintText = 'Oda koduyla başka bir cihazdan internet üzerinden bağlanın.') {
    dom.onlineStatusBadge.textContent = badgeText;
    dom.onlineStatusBadge.className = 'online-status-pill status-idle';
    if (hintText) dom.onlineHintText.textContent = hintText;
    dom.onlineLobbyControls.classList.remove('is-hidden');
    dom.onlineActiveBar.classList.add('is-hidden');
    dom.onlineRoomCodeText.textContent = '—';
    dom.onlineRoleText.textContent = '—';
    dom.onlineQrWrap?.classList.add('is-hidden');
  }

  const buttonLabelTimers = new WeakMap();

  function flashButtonLabel(btn, tempText, restoreText, ms = 1300) {
    if (!btn) return;
    const prev = buttonLabelTimers.get(btn);
    if (prev) window.clearTimeout(prev);
    btn.textContent = tempText;
    const id = window.setTimeout(() => {
      if (buttonLabelTimers.get(btn) === id) {
        btn.textContent = restoreText;
        buttonLabelTimers.delete(btn);
      }
    }, ms);
    buttonLabelTimers.set(btn, id);
  }

  function getOnlineInviteUrl(roomCode) {
    const proto = window.location.protocol;
    const host = window.location.hostname;
    const baseHref = (proto === 'file:' || host === 'localhost' || host === '127.0.0.1')
      ? LIVE_SITE_URL.split('#')[0]
      : window.location.href.split('?')[0].split('#')[0];
    return `${baseHref}?oda=${encodeURIComponent(roomCode)}`;
  }

  function renderOnlineQr() {
    if (!dom.onlineQrWrap || !dom.onlineQrSvg) return;
    // QR kod yalnızca Kurucu (Oyuncu A) rakip beklerken gösterilir (oda dolunca veya misafirde gizli)
    const showQr = Boolean(uiState.online.roomCode)
      && uiState.online.role === 'A'
      && uiState.online.status === 'waiting'
      && window.CezeriQR;
    dom.onlineQrWrap.classList.toggle('is-hidden', !showQr);
    if (!showQr) return;
    window.CezeriQR.renderQRToSvg(dom.onlineQrSvg, getOnlineInviteUrl(uiState.online.roomCode));
  }

  function clearOnlineConnectTimer() {
    if (uiState.online.connectTimer) {
      window.clearTimeout(uiState.online.connectTimer);
      uiState.online.connectTimer = null;
    }
  }

  function stopOnlineHeartbeat() {
    clearOnlineConnectTimer();
    if (uiState.online.heartbeatTimer) {
      window.clearInterval(uiState.online.heartbeatTimer);
      uiState.online.heartbeatTimer = null;
    }
    if (uiState.online.icePc && uiState.online.iceHandler) {
      try { uiState.online.icePc.removeEventListener('iceconnectionstatechange', uiState.online.iceHandler); } catch (_) {}
    }
    uiState.online.icePc = null;
    uiState.online.iceHandler = null;
  }

  function setOnlineUI(status, badgeText, hintText) {
    uiState.online.status = status;
    dom.onlineStatusBadge.textContent = badgeText;
    dom.onlineStatusBadge.className = `online-status-pill status-${status}`;
    if (hintText) dom.onlineHintText.textContent = hintText;

    const hasSession = status === 'waiting' || status === 'connected';
    dom.onlineLobbyControls.classList.toggle('is-hidden', hasSession);
    dom.onlineActiveBar.classList.toggle('is-hidden', !hasSession);
    dom.onlineRoomCodeText.textContent = uiState.online.roomCode || '—';
    dom.onlineRoleText.textContent = uiState.online.role === 'A'
      ? 'Oyuncu A (Kurucu)'
      : uiState.online.role === 'B'
        ? 'Oyuncu B (Katılan)'
        : '—';

    renderOnlineQr();
    renderPlayerCards();
    renderActiveStage();
  }

  function disconnectOnline(silent = false) {
    stopSpeechNarration();
    uiState.online.epoch += 1;
    uiState.online.pendingAction = false;
    stopOnlineHeartbeat();
    const prevConn = uiState.online.conn;
    const prevPeer = uiState.online.peer;
    uiState.online.conn = null;
    uiState.online.peer = null;
    if (prevConn) {
      try { if (prevConn.open) prevConn.send({ type: 'PEER_LEFT' }); } catch (_) {}
      try { prevConn.close(); } catch (_) {}
    }
    if (prevPeer) {
      try { prevPeer.destroy(); } catch (_) {}
    }
    uiState.online.role = null;
    uiState.online.roomCode = '';
    clearCertificateState();
    if (uiState.winTarget !== uiState.settings.winTarget) {
      setWinTarget(uiState.settings.winTarget, { persist: false });
    }
    if (!silent) {
      setOnlineUI('idle', 'Bağlantı Yok', 'Oda koduyla başka bir cihazdan internet üzerinden bağlanın.');
    } else {
      uiState.online.status = 'idle';
      resetOnlineLobbyDom();
    }
  }

  function sendOnlineMessage(payload) {
    if (uiState.online.conn && uiState.online.conn.open) uiState.online.conn.send(payload);
  }

  function broadcastOnlineSync() {
    if (uiState.online.role !== 'A') return;
    sendOnlineMessage({
      type: 'SYNC_STATE',
      winTarget: N,
      durum: uiState.durum,
      buildLevel: uiState.buildLevel,
      prevPos: uiState.prevPos,
      turnNumber: uiState.turnNumber,
      gearRotation: uiState.gearRotation,
      stats: uiState.stats,
      streaks: uiState.streaks,
      forcingLock: uiState.forcingLock,
      sabotageTarget: uiState.sabotageTarget,
      sabotageActiveFor: uiState.sabotageActiveFor,
      missedQuestions: uiState.missedQuestions,
      inlineStatus: uiState.inlineStatus,
      questionIds: uiState.questions.map((q) => q.id)
    });
  }

  function isValidSyncMessage(msg) {
    const d = msg && msg.durum;
    const syncTarget = (msg && (msg.winTarget === 3 || msg.winTarget === 5)) ? msg.winTarget : N;
    return Boolean(d)
      && typeof d.pos === 'number' && Math.abs(d.pos) <= syncTarget
      && (d.status === STATUS_PLAYING || d.status === STATUS_FINISHED)
      && (d.activePlayer === 'A' || d.activePlayer === 'B')
      && d.blocked && typeof d.blocked === 'object'
      && Number.isInteger(d.questionIndex) && d.questionIndex >= 0;
  }

  function applyOnlineSync(msg) {
    if (!isValidSyncMessage(msg)) return;
    uiState.online.pendingAction = false;
    if (dom.forceLockBtn) dom.forceLockBtn.textContent = '⚡ Kilidi Zorla (Zor Soru)';
    if ((msg.winTarget === 3 || msg.winTarget === 5) && msg.winTarget !== N) {
      setWinTarget(msg.winTarget, { persist: false });
    }
    const prevBuild = uiState.buildLevel;
    const prevStatus = uiState.durum.status;
    const prevActivePlayer = uiState.durum.activePlayer;
    const prevForcingLock = uiState.forcingLock === true;
    const prevGuestStreak = uiState.streaks?.B || 0;
    const prevGuestCorrect = uiState.stats?.B?.correct || 0;
    const prevGuestWrong = uiState.stats?.B?.wrong || 0;
    const prevQuestion = AktifSoru(uiState.durum, uiState.questions);
    uiState.durum = {
      ...msg.durum,
      blocked: { A: msg.durum.blocked.A === true, B: msg.durum.blocked.B === true }
    };
    uiState.buildLevel = Math.max(0, Math.min(BUILD_MAX, Number(msg.buildLevel) || 0));
    uiState.prevPos = typeof msg.prevPos === 'number' ? msg.prevPos : uiState.durum.pos;
    uiState.turnNumber = Number(msg.turnNumber) || 1;
    uiState.gearRotation = Number(msg.gearRotation) || 0;
    if (msg.stats && msg.stats.A && msg.stats.B) uiState.stats = msg.stats;
    if (msg.streaks && typeof msg.streaks.A === 'number' && typeof msg.streaks.B === 'number') {
      uiState.streaks = { A: msg.streaks.A, B: msg.streaks.B };
    }
    if (uiState.online.role === 'B') {
      const newGuestCorrect = uiState.stats?.B?.correct || 0;
      const newGuestWrong = uiState.stats?.B?.wrong || 0;
      if (newGuestCorrect > prevGuestCorrect) {
        recordFairAnswer(true);
        recordCorrectForAchievements(prevQuestion);
        if (prevForcingLock && prevActivePlayer === 'B') unlockAchievement('lock_breaker');
        if (prevGuestStreak >= 2 && uiState.streaks.B === 0) unlockAchievement('fast_gears');
      } else if (newGuestWrong > prevGuestWrong) {
        recordFairAnswer(false);
      }
      if (prevStatus !== STATUS_FINISHED && uiState.durum.status === STATUS_FINISHED) {
        recordFairGameComplete();
      }
    }
    uiState.forcingLock = msg.forcingLock === true;
    uiState.sabotageTarget = msg.sabotageTarget || null;
    uiState.sabotageActiveFor = msg.sabotageActiveFor || null;
    uiState.missedQuestions = Array.isArray(msg.missedQuestions) ? msg.missedQuestions : [];
    uiState.inlineStatus = msg.inlineStatus || '';
    uiState.awaitingContinue = false;

    const isFreshMatch = uiState.turnNumber === 1
      && uiState.buildLevel === 0
      && uiState.durum.pos === 0
      && uiState.stats.A.correct === 0 && uiState.stats.A.wrong === 0
      && uiState.stats.B.correct === 0 && uiState.stats.B.wrong === 0;
    if (isFreshMatch) {
      resetJokers();
      stopMechSim();
      clearCertificateState();
      setScienceTab('mech');
      resetHydroLab({ silent: true });
    } else {
      uiState.jokers.armedShield = false;
      uiState.jokers.eliminatedIndices = [];
    }

    if (Array.isArray(msg.questionIds) && msg.questionIds.length) {
      const byId = new Map(uiState.allQuestions.map((q) => [q.id, q]));
      const ordered = msg.questionIds.map((id) => byId.get(id)).filter(Boolean);
      if (ordered.length) uiState.questions = ordered;
    }
    if (uiState.durum.questionIndex >= uiState.questions.length) uiState.durum.questionIndex = 0;

    if (uiState.durum.status === STATUS_FINISHED && prevStatus !== STATUS_FINISHED) {
      captureCertificateSnapshot();
    } else if (uiState.durum.status !== STATUS_FINISHED && uiState.certificate.snapshot) {
      clearCertificateState();
    }

    renderBuildProgress(uiState.buildLevel > prevBuild ? uiState.buildLevel : 0);
    renderClockAxis();
    renderPlayerCards();
    renderActiveStage();

    if (uiState.durum.status === STATUS_FINISHED) {
      if (prevStatus !== STATUS_FINISHED) {
        playMechanicalSound('win');
        clearVictoryTimer();
        uiState.victoryTimerId = window.setTimeout(openDuelVictoryModal, 280);
      }
    } else {
      clearDeltaChips();
      closeVictoryModal();
    }
  }

  function handleOnlinePeerDisconnected(conn) {
    // Bilerek kapatılan veya yerine yenisi açılan eski bağlantılar arayüzü bozmasın
    if (uiState.online.conn !== conn) return;
    uiState.online.pendingAction = false;
    if (dom.forceLockBtn) dom.forceLockBtn.textContent = '⚡ Kilidi Zorla (Zor Soru)';
    stopOnlineHeartbeat();
    uiState.online.conn = null;
    try { conn.close(); } catch (_) {}
    if (uiState.mode !== 'online') {
      uiState.online.status = 'idle';
      resetOnlineLobbyDom();
      return;
    }
    if (uiState.online.role === 'A' && uiState.online.peer && !uiState.online.peer.destroyed) {
      const matchFinished = uiState.durum.status === STATUS_FINISHED;
      if (!matchFinished) {
        resetMatchStateOnly();
      }
      const waitHint = matchFinished
        ? 'Rakip ayrıldı. Beratınızı indirebilir veya aynı kodla yeni rakip bekleyebilirsiniz.'
        : 'Rakip ayrıldı. Aynı kodla yeniden bağlanabilir.';
      setOnlineUI('waiting', `Bekleniyor · ${uiState.online.roomCode}`, waitHint);
    } else {
      setOnlineUI('error', 'Rakip Ayrıldı', 'Bağlantı kesildi. Yeniden oda kurabilir veya kodla katılabilirsiniz.');
    }
  }

  function setupOnlineConnection(conn) {
    stopOnlineHeartbeat();
    uiState.online.conn = conn;
    conn.on('open', () => {
      if (uiState.online.conn !== conn) return;
      clearOnlineConnectTimer();
      uiState.online.lastPongAt = Date.now();
      setOnlineUI('connected', 'Bağlı', `Oda ${uiState.online.roomCode} aktif.`);
      if (uiState.online.role === 'A') {
        resetMatchStateOnly();
        broadcastOnlineSync();
      }
      // Sekme ani kapandığında WebRTC close olayı gecikebileceği için kalp atışı + ICE izleme
      const pc = conn.peerConnection;
      if (pc && typeof pc.addEventListener === 'function') {
        const onIceChange = () => {
          if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
            handleOnlinePeerDisconnected(conn);
          }
        };
        uiState.online.icePc = pc;
        uiState.online.iceHandler = onIceChange;
        pc.addEventListener('iceconnectionstatechange', onIceChange);
      }
      uiState.online.heartbeatTimer = window.setInterval(() => {
        if (uiState.online.conn !== conn || !conn.open) {
          handleOnlinePeerDisconnected(conn);
          return;
        }
        if (Date.now() - uiState.online.lastPongAt > 6500) {
          handleOnlinePeerDisconnected(conn);
          return;
        }
        try { conn.send({ type: 'PING' }); } catch (_) { handleOnlinePeerDisconnected(conn); }
      }, 2000);
    });
    conn.on('data', (msg) => {
      if (uiState.online.conn !== conn) return;
      if (!msg || typeof msg !== 'object') return;
      uiState.online.lastPongAt = Date.now();
      if (msg.type === 'PING') {
        try { if (conn.open) conn.send({ type: 'PONG' }); } catch (_) {}
        return;
      }
      if (msg.type === 'PONG') return;
      if (msg.type === 'PEER_LEFT') {
        handleOnlinePeerDisconnected(conn);
        return;
      }
      if (msg.type === 'PLAYER_ACTION' && uiState.online.role === 'A' && uiState.durum.activePlayer === 'B') {
        if (msg.useShield === true && uiState.jokers.B.shield) {
          uiState.jokers.B.shield = false;
          uiState.jokers.armedShield = true;
        }
        if (msg.useSabotage === true && uiState.jokers.B.sabotage) {
          uiState.jokers.B.sabotage = false;
          uiState.sabotageTarget = 'A';
        }
        processPlayerAction(msg.secenekId, true);
        broadcastOnlineSync();
      } else if (msg.type === 'FORCE_LOCK' && uiState.online.role === 'A' && uiState.durum.activePlayer === 'B') {
        activateForceLockLocally();
        broadcastOnlineSync();
      } else if (msg.type === 'SYNC_STATE' && uiState.online.role === 'B') {
        applyOnlineSync(msg);
      } else if (msg.type === 'REQUEST_RESET' && uiState.online.role === 'A') {
        resetMatchStateOnly();
        broadcastOnlineSync();
      }
    });
    conn.on('close', () => handleOnlinePeerDisconnected(conn));
    conn.on('error', () => {
      if (uiState.online.conn !== conn) return;
      stopOnlineHeartbeat();
      uiState.online.conn = null;
      setOnlineUI('error', 'Bağlantı Hatası', 'Bağlantı kurulamadı, tekrar deneyin.');
    });
  }

  async function createOnlineRoom(retryCount = 0) {
    if (typeof retryCount !== 'number') retryCount = 0;
    disconnectOnline(true);
    const myEpoch = ++uiState.online.epoch;
    if (typeof window.Peer === 'undefined') {
      setOnlineUI('waiting', 'Yükleniyor...', 'Çevrimiçi bağlantı modülü hazırlanıyor...');
      const loaded = await ensurePeerJsLoaded();
      if (uiState.online.epoch !== myEpoch || uiState.mode !== 'online') return;
      if (!loaded) {
        setOnlineUI('error', 'İnternet Gerekli', 'Çevrimiçi mod için internet bağlantısı gereklidir.');
        return;
      }
    }
    const code = generateRoomCode();
    uiState.online.role = 'A';
    uiState.online.roomCode = code;
    setOnlineUI('waiting', 'Kuruluyor...', 'Oda açılıyor...');

    const peer = new window.Peer(codeToPeerId(code));
    uiState.online.peer = peer;
    clearOnlineConnectTimer();
    uiState.online.connectTimer = window.setTimeout(() => {
      if (uiState.online.peer !== peer || uiState.online.status === 'connected') return;
      if (peer.open) return;
      disconnectOnline(true);
      setOnlineUI('error', 'Zaman Aşımı', 'Oda sunucusuna ulaşılamadı. İnterneti kontrol edip tekrar deneyin.');
    }, 12000);
    peer.on('open', () => {
      if (uiState.online.peer !== peer) return;
      clearOnlineConnectTimer();
      setOnlineUI('waiting', `Bekleniyor · ${code}`, `Kodu arkadaşınıza gönderin: ${code}`);
    });
    peer.on('connection', (conn) => {
      if (uiState.online.peer !== peer) { try { conn.close(); } catch (_) {} return; }
      if (uiState.online.conn && uiState.online.conn.open) { conn.close(); return; }
      setupOnlineConnection(conn);
    });
    peer.on('error', (err) => {
      if (uiState.online.peer !== peer) return;
      clearOnlineConnectTimer();
      // Aynı oda kodu başka biri tarafından kullanılıyorsa otomatik yeni kod dene
      if (err && err.type === 'unavailable-id' && retryCount < 3) {
        createOnlineRoom(retryCount + 1);
        return;
      }
      if (uiState.online.status === 'connected') return;
      setOnlineUI('error', 'Hata', 'Oda açılamadı, tekrar deneyin.');
    });
  }

  async function joinOnlineRoom(rawCode) {
    const code = normalizeRoomCode(rawCode);
    if (!code || code.length < 4) {
      dom.onlineHintText.textContent = 'Geçerli bir oda kodu girin (örn: CEZ-4829).';
      return;
    }
    if (dom.onlineRoomInput) dom.onlineRoomInput.value = code;
    disconnectOnline(true);
    const myEpoch = ++uiState.online.epoch;
    if (typeof window.Peer === 'undefined') {
      setOnlineUI('waiting', 'Yükleniyor...', 'Çevrimiçi bağlantı modülü hazırlanıyor...');
      const loaded = await ensurePeerJsLoaded();
      if (uiState.online.epoch !== myEpoch || uiState.mode !== 'online') return;
      if (!loaded) {
        setOnlineUI('error', 'İnternet Gerekli', 'Çevrimiçi mod için internet bağlantısı gereklidir.');
        return;
      }
    }
    uiState.online.role = 'B';
    uiState.online.roomCode = code;
    setOnlineUI('waiting', 'Bağlanılıyor...', `${code} odasına bağlanılıyor...`);

    const peer = new window.Peer();
    uiState.online.peer = peer;
    clearOnlineConnectTimer();
    uiState.online.connectTimer = window.setTimeout(() => {
      if (uiState.online.peer !== peer || uiState.online.status === 'connected') return;
      disconnectOnline(true);
      setOnlineUI('error', 'Zaman Aşımı', 'Odaya bağlanılamadı. Kodu kontrol edip tekrar deneyin.');
    }, 12000);
    peer.on('open', () => {
      if (uiState.online.peer !== peer) return;
      setupOnlineConnection(peer.connect(codeToPeerId(code), { reliable: true }));
    });
    peer.on('error', () => {
      if (uiState.online.peer !== peer || uiState.online.status === 'connected') return;
      clearOnlineConnectTimer();
      setOnlineUI('error', 'Bulunamadı', 'Oda bulunamadı, kodu kontrol edin.');
    });
  }

  /* ==========================================================================
     AYARLAR & GİRİŞ EKRANI AKIŞI
     ========================================================================== */
  function loadSettings() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY) || 'null');
      if (parsed) {
        if (['parchment', 'observatory', 'iznik', 'ink'].includes(parsed.theme)) uiState.settings.theme = parsed.theme;
        if (['manuscript', 'normal'].includes(parsed.font)) uiState.settings.font = parsed.font;
        if (typeof parsed.soundEnabled === 'boolean') uiState.settings.soundEnabled = parsed.soundEnabled;
        if (typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1) uiState.settings.volume = parsed.volume;
        if (typeof parsed.eduHints === 'boolean') uiState.settings.eduHints = parsed.eduHints;
        if (typeof parsed.kioskMode === 'boolean') uiState.settings.kioskMode = parsed.kioskMode;
        if (parsed.winTarget === 3 || parsed.winTarget === 5) {
          uiState.settings.winTarget = parsed.winTarget;
          N = parsed.winTarget;
          uiState.winTarget = parsed.winTarget;
        }
        if (Number.isFinite(Number(parsed.soloDurationSec))) {
          const sec = Math.max(30, Math.min(300, Math.round(Number(parsed.soloDurationSec))));
          uiState.settings.soloDurationSec = sec;
          uiState.solo.durationSec = sec;
          uiState.solo.remainingMs = sec * 1000;
        }
        if (['cirak', 'kalfa', 'ustat'].includes(parsed.botLevel)) {
          uiState.settings.botLevel = parsed.botLevel;
          uiState.bot.level = parsed.botLevel;
        }
      }
    } catch (_) {}
    applySettings();
  }

  function saveSettings() {
    try { window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(uiState.settings)); } catch (_) {}
  }

  function applySettings() {
    const { theme, font, soundEnabled, volume } = uiState.settings;
    uiState.soundEnabled = soundEnabled;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.font = font;
    document.body.dataset.theme = theme;
    document.body.dataset.font = font;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      const themeColors = { parchment: '#1A365D', observatory: '#0E1726', iznik: '#165952', ink: '#222C3A' };
      themeMeta.setAttribute('content', themeColors[theme] || '#1A365D');
    }

    document.querySelectorAll('[data-theme-choice]').forEach((b) => {
      const selected = b.dataset.themeChoice === theme;
      b.classList.toggle('is-selected', selected);
      b.setAttribute('aria-checked', selected ? 'true' : 'false');
    });
    document.querySelectorAll('[data-font-choice]').forEach((b) => {
      const selected = b.dataset.fontChoice === font;
      b.classList.toggle('is-selected', selected);
      b.setAttribute('aria-checked', selected ? 'true' : 'false');
    });
    document.querySelectorAll('[data-bot-level]').forEach((b) => {
      const selected = b.dataset.botLevel === uiState.bot.level;
      b.classList.toggle('is-selected', selected);
      b.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    if (dom.botStatusLabel) dom.botStatusLabel.textContent = `Rakip: ${BOT_CONFIG[uiState.bot.level]?.label || 'Bot'}`;

    const pct = Math.round(volume * 100);
    dom.settingsSoundToggle.checked = soundEnabled;
    dom.settingsVolumeSlider.value = String(pct);
    dom.settingsVolumeSlider.disabled = !soundEnabled;
    dom.settingsVolumeValue.textContent = soundEnabled ? `%${pct}` : 'Kapalı';
    if (dom.settingsEduHintsToggle) dom.settingsEduHintsToggle.checked = uiState.settings.eduHints;
    if (dom.settingsKioskToggle) dom.settingsKioskToggle.checked = uiState.settings.kioskMode;
    document.body.classList.toggle('is-kiosk-mode', uiState.settings.kioskMode === true);

    if (uiState.settings.kioskMode) startKioskWatcher();
    else stopKioskWatcher();
  }

  let lastModalTrigger = null;

  function captureModalTrigger(preferredEl = null) {
    const el = (preferredEl && typeof preferredEl.focus === 'function')
      ? preferredEl
      : document.activeElement;
    if (el && el !== document.body && typeof el.focus === 'function') {
      lastModalTrigger = el;
    }
  }

  function restoreModalFocus() {
    const target = lastModalTrigger;
    lastModalTrigger = null;
    if (target && document.contains(target) && !target.closest('.is-hidden')) {
      try { target.focus({ preventScroll: true }); } catch (_) { target.focus(); }
    }
  }

  function trapFocusInModal(e, modalEl) {
    if (e.key !== 'Tab' || !modalEl) return;
    const focusables = Array.from(modalEl.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
    )).filter((el) => !el.closest('.is-hidden'));
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && (document.activeElement === first || !modalEl.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !modalEl.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  }

  function openSettingsModal() {
    if (!dom.settingsModal.classList.contains('is-open')) captureModalTrigger();
    pauseSoloTimer();
    stopHydroAnim();
    pauseMechSimAuto();
    stopSpeechNarration();
    stopAutoSim();
    if (uiState.bot.thinking) {
      uiState.bot.pausedBySettings = true;
      stopBotTurn();
    }
    closeClearLeaderboardConfirm();
    renderFairStats();
    const panel = dom.settingsModal.querySelector('.settings-panel');
    if (panel) panel.scrollTop = 0;
    dom.settingsModal.classList.add('is-open');
    dom.settingsModal.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => {
      if (dom.settingsModal.classList.contains('is-open')) dom.closeSettingsXBtn.focus();
    }, 30);
  }

  function closeSettingsModal() {
    const wasOpen = dom.settingsModal.classList.contains('is-open');
    closeClearLeaderboardConfirm();
    dom.settingsModal.classList.remove('is-open');
    dom.settingsModal.setAttribute('aria-hidden', 'true');
    resumeSoloTimer();
    syncHydroAnimLifecycle();
    if (uiState.bot.pausedBySettings) {
      uiState.bot.pausedBySettings = false;
      if (uiState.mode === 'bot' && uiState.durum.status === STATUS_PLAYING && uiState.durum.activePlayer === 'B') {
        scheduleBotTurn();
      }
    }
    if (wasOpen) restoreModalFocus();
  }

  function openHowToModal() {
    if (!dom.howToModal) return;
    if (!dom.howToModal.classList.contains('is-open')) captureModalTrigger();
    stopHydroAnim();
    stopSpeechNarration();
    const panel = dom.howToModal.querySelector('.settings-panel');
    if (panel) panel.scrollTop = 0;
    dom.howToModal.classList.add('is-open');
    dom.howToModal.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => {
      if (dom.howToModal.classList.contains('is-open')) dom.closeHowToXBtn?.focus();
    }, 30);
  }

  function closeHowToModal() {
    if (!dom.howToModal) return;
    const wasOpen = dom.howToModal.classList.contains('is-open');
    dom.howToModal.classList.remove('is-open');
    dom.howToModal.setAttribute('aria-hidden', 'true');
    syncHydroAnimLifecycle();
    if (wasOpen) restoreModalFocus();
  }

  function getPhoneShareUrl() {
    const proto = window.location.protocol;
    const host = window.location.hostname;
    if (proto === 'file:' || host === 'localhost' || host === '127.0.0.1') {
      return LIVE_SITE_URL;
    }
    return `${window.location.origin}${window.location.pathname}#/ana-menu`;
  }

  function openPhoneQrModal() {
    if (!dom.phoneQrModal) return;
    if (!dom.phoneQrModal.classList.contains('is-open')) captureModalTrigger();
    stopHydroAnim();
    stopSpeechNarration();
    const url = getPhoneShareUrl();
    if (dom.phoneQrUrlText) dom.phoneQrUrlText.textContent = url;
    if (dom.phoneQrSvg && window.CezeriQR) window.CezeriQR.renderQRToSvg(dom.phoneQrSvg, url);
    const panel = dom.phoneQrModal.querySelector('.settings-panel');
    if (panel) panel.scrollTop = 0;
    dom.phoneQrModal.classList.add('is-open');
    dom.phoneQrModal.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => {
      if (dom.phoneQrModal.classList.contains('is-open')) dom.closePhoneQrXBtn?.focus();
    }, 30);
  }

  function closePhoneQrModal() {
    if (!dom.phoneQrModal) return;
    const wasOpen = dom.phoneQrModal.classList.contains('is-open');
    dom.phoneQrModal.classList.remove('is-open');
    dom.phoneQrModal.setAttribute('aria-hidden', 'true');
    syncHydroAnimLifecycle();
    if (wasOpen) restoreModalFocus();
  }

  /* ==========================================================================
     ÇOK SAYFALI TARAYICI GEÇMİŞİ (Geri/İleri + Aktif Oyunda Hile Koruması)
     ========================================================================== */
  const MODE_TO_ROUTE = {
    duel: '#/oyun/duello',
    bot: '#/oyun/bot',
    solo: '#/oyun/solo',
    online: '#/oyun/online',
    split: '#/oyun/mobil-bolmeli',
    inspect: '#/incele',
    sim: '#/oyun/simule'
  };

  function isGameSessionLocked() {
    if (dom.appShell.classList.contains('is-hidden')) return false;
    if (uiState.mode === 'inspect') return false;
    if (uiState.mode === 'solo') return uiState.solo.running === true;
    if (uiState.mode === 'online' && uiState.online.status !== 'connected') return false;
    return uiState.durum.status === STATUS_PLAYING;
  }

  function pushRoute(route, replace = false) {
    uiState.currentRoute = route;
    try {
      const targetUrl = window.location.protocol === 'file:'
        ? route
        : `${window.location.pathname}${window.location.search}${route}`;
      if (replace) {
        window.history.replaceState({ route }, '', targetUrl);
      } else if (window.location.hash !== route) {
        window.history.pushState({ route }, '', targetUrl);
      }
    } catch (_) {
      window.location.hash = route;
    }
  }

  function applyRouteFromBrowser(route) {
    // Aktif oyun sürerken tarayıcı Geri/İleri tuşuna basılırsa soru geri alınamaz;
    // site tepki vermez ve oyunu olduğu yerde tutar.
    if (isGameSessionLocked()) {
      pushRoute(uiState.currentRoute, false);
      return;
    }

    closeSettingsModal();
    closeHowToModal();
    closePhoneQrModal();
    closeAchievementsModal();
    closeCertificateModal();
    closeVictoryModal();
    stopMechSim();
    uiState.currentRoute = route;

    if (route === '#/mod-sec') {
      showStartScreen('modes', { skipHistory: true });
      return;
    }
    if (route === '#/solo-sure') {
      updateStartSoloTime(uiState.solo.durationSec);
      showStartScreen('solo-time', { skipHistory: true });
      return;
    }

    const matchedMode = Object.keys(MODE_TO_ROUTE).find((m) => MODE_TO_ROUTE[m] === route);
    if (matchedMode) {
      if (matchedMode === 'sim' && uiState.settings.kioskMode) {
        showStartScreen('home', { skipHistory: true });
        pushRoute('#/ana-menu', true);
        return;
      }
      if (matchedMode === 'inspect') {
        openInspectMode({ skipHistory: true });
        return;
      }
      hideStartScreen();
      if (matchedMode === 'solo') {
        setMode('solo', { skipHistory: true });
        startSoloRun();
      } else {
        resetMatchStateOnly();
        setMode(matchedMode, { skipHistory: true });
      }
      // Masaüstünde mobil-bölmeli rotası düelloya dönüşürse adres çubuğu da eşleşsin
      const actualRoute = MODE_TO_ROUTE[uiState.mode] || route;
      if (actualRoute !== route) pushRoute(actualRoute, true);
      else uiState.currentRoute = route;
      return;
    }

    showStartScreen('home', { skipHistory: true });
  }

  function switchStartView(viewName, skipHistory = false) {
    dom.startHomeView.classList.toggle('is-active-view', viewName === 'home');
    dom.startModeView.classList.toggle('is-active-view', viewName === 'modes');
    dom.startSoloTimeView.classList.toggle('is-active-view', viewName === 'solo-time');
    if (dom.startScreen) dom.startScreen.scrollTop = 0;

    const routeMap = { home: '#/ana-menu', modes: '#/mod-sec', 'solo-time': '#/solo-sure' };
    if (!skipHistory) pushRoute(routeMap[viewName] || '#/ana-menu');
    else uiState.currentRoute = routeMap[viewName] || '#/ana-menu';
  }

  function showStartScreen(viewName = 'home', opts = {}) {
    stopAutoSim();
    uiState.bot.pausedBySettings = false;
    stopBotTurn();
    stopSoloTimer();
    stopMechSim();
    uiState.displayedQuestion = null;
    setScienceTab('mech');
    resetHydroLab({ silent: true });
    closeVictoryModal();
    clearCertificateState();
    if (uiState.online.status !== 'idle') disconnectOnline(true);
    syncClockSvgMount(false);
    document.body.classList.remove('is-split-active');
    dom.startScreen.classList.add('is-visible');
    dom.appShell.classList.add('is-hidden');
    renderHomeLeaderboard();
    updateFilterUI();
    switchStartView(viewName, Boolean(opts.skipHistory));
  }

  function hideStartScreen() {
    dom.startScreen.classList.remove('is-visible');
    dom.appShell.classList.remove('is-hidden');
    window.scrollTo(0, 0);
  }

  function updateStartSoloTime(seconds, opts = {}) {
    const clamped = Math.max(30, Math.min(300, Number(seconds) || 90));
    uiState.solo.durationSec = clamped;
    uiState.solo.remainingMs = clamped * 1000;
    if (opts.persist !== false) {
      uiState.settings.soloDurationSec = clamped;
      saveSettings();
    }
    dom.startSoloRange.value = String(clamped);
    dom.startSoloPreviewTime.textContent = formatTimeMs(clamped * 1000);
    dom.startSoloSecReadout.textContent = `${clamped} sn`;
    document.querySelectorAll('[data-start-sec]').forEach((c) => {
      const selected = Number(c.dataset.startSec) === clamped;
      c.classList.toggle('is-selected', selected);
      c.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
  }

  function updateZoneHeaderTexts() {
    const isSolo = uiState.mode === 'solo';
    const isBot = uiState.mode === 'bot';
    const isInspect = uiState.mode === 'inspect';
    dom.zoneHeaderTopText.textContent = isInspect
      ? 'CEZERİ FİL SAATİ · 1206'
      : isSolo
        ? 'HEDEF: 6/6 PARÇA (KUŞ)'
        : `OYUNCU A · +${N} (KUŞ)`;
    const botTier = uiState.bot.level === 'ustat' ? 'ÜSTAT' : uiState.bot.level === 'cirak' ? 'ÇIRAK' : 'KALFA';
    dom.zoneHeaderBottomText.textContent = isInspect
      ? 'MEKANİK İNCELEME (6/6)'
      : isSolo
        ? 'BAŞLANGIÇ: 0/6 (FİL)'
        : isBot
          ? `BOT (${botTier}) · −${N} (FİL)`
          : `OYUNCU B · −${N} (FİL)`;
  }

  function setMode(newMode, opts = {}) {
    if (newMode === 'split' && !isMobileViewport()) newMode = 'duel';
    if (newMode === 'sim' && uiState.settings.kioskMode) newMode = 'duel';

    stopAutoSim();
    uiState.bot.pausedBySettings = false;
    stopBotTurn();
    stopSoloTimer();
    stopMechSim();
    uiState.mode = newMode;
    dom.activeModePill.textContent = MODE_LABELS[newMode] || 'Düello';

    const isSplit = newMode === 'split';
    const isSolo = newMode === 'solo';
    const isOnline = newMode === 'online';
    const isBot = newMode === 'bot';
    const isSim = newMode === 'sim';
    const isInspect = newMode === 'inspect';
    if (!isInspect) {
      setScienceTab('mech');
      resetHydroLab({ silent: true });
    }

    document.body.classList.toggle('is-split-active', isSplit);
    syncClockSvgMount(isSplit);
    dom.appShell.classList.toggle('is-solo-mode', isSolo || isInspect);
    dom.standardLayout.classList.toggle('is-hidden', isSplit);
    dom.mobileSplitArena.classList.toggle('is-hidden', !isSplit);

    dom.soloPanel.classList.toggle('is-hidden', !isSolo);
    dom.onlinePanel.classList.toggle('is-hidden', !isOnline);
    dom.botPanel?.classList.toggle('is-hidden', !isBot);
    dom.simPanel.classList.toggle('is-hidden', !isSim);
    dom.playersStrip.classList.toggle('is-hidden', isSolo || isInspect);
    if (dom.resetBtn) dom.resetBtn.title = isInspect ? 'İncelemeyi sıfırla' : 'Oyunu sıfırla';

    updateZoneHeaderTexts();

    if (!isOnline && uiState.online.status !== 'idle') disconnectOnline(true);
    else if (isOnline) {
      if (uiState.online.status === 'idle') resetOnlineLobbyDom();
      ensurePeerJsLoaded();
    }
    if (!isSplit && !dom.victoryModal.classList.contains('is-hidden')) {
      dom.inspectBoardBtn.classList.remove('is-hidden');
    }
    if (!opts.skipHistory) pushRoute(MODE_TO_ROUTE[newMode] || '#/oyun/duello');

    renderBuildProgress(0);
    renderClockAxis();
    renderPlayerCards();
    renderActiveStage();
    renderSplitArena();
  }

  function launchModeFromStart(modeKey) {
    if (modeKey === 'solo') {
      updateStartSoloTime(uiState.solo.durationSec);
      switchStartView('solo-time');
      return;
    }
    hideStartScreen();
    resetMatchStateOnly();
    setMode(modeKey);
  }

  /* ==========================================================================
     SİMÜLASYON & SIFIRLAMA
     ========================================================================== */
  function simulateTurn(expectedPlayer, shouldBeCorrect) {
    const durum = uiState.durum;
    if (durum.status !== STATUS_PLAYING) return;
    if (uiState.awaitingContinue) continueToNextTurn();
    if (expectedPlayer && durum.activePlayer !== expectedPlayer) return;
    if (durum.blocked[durum.activePlayer] && !uiState.forcingLock) { processPlayerAction(null, true); return; }
    const q = AktifSoru(durum, uiState.questions);
    if (!q) return;
    const dogruId = q.dogruId !== undefined ? q.dogruId : q.correctIndex;
    processPlayerAction(shouldBeCorrect ? dogruId : (dogruId + 1) % q.options.length, true);
  }

  function toggleAutoSim() {
    if (uiState.autoSimTimer) { stopAutoSim(); return; }
    if (uiState.durum.status === STATUS_FINISHED) resetMatchStateOnly();
    dom.simAutoPlayBtn.textContent = 'Durdur';
    dom.simAutoPlayBtn.classList.add('is-running');
    const step = () => {
      if (uiState.durum.status === STATUS_FINISHED) { stopAutoSim(); return; }
      simulateTurn(uiState.durum.activePlayer, Math.random() < 0.62);
    };
    step();
    uiState.autoSimTimer = window.setInterval(step, 650);
  }

  function stopAutoSim() {
    if (uiState.autoSimTimer) { window.clearInterval(uiState.autoSimTimer); uiState.autoSimTimer = null; }
    dom.simAutoPlayBtn.textContent = 'Otomatik';
    dom.simAutoPlayBtn.classList.remove('is-running');
  }

  function resetMatchStateOnly() {
    stopAutoSim();
    uiState.bot.pausedBySettings = false;
    stopBotTurn();
    stopMechSim();
    closeVictoryModal();
    clearCertificateState();
    setScienceTab('mech');
    resetHydroLab({ silent: true });
    uiState.durum = createInitialDurum();
    uiState.awaitingContinue = false;
    uiState.prevPos = 0;
    uiState.buildLevel = 0;
    uiState.turnNumber = 1;
    uiState.gearRotation = 0;
    uiState.inlineStatus = '';
    uiState.splitFeedback = null;
    uiState.missedQuestions = [];
    uiState.usedQuestionIds = new Set();
    uiState.streaks = { A: 0, B: 0 };
    uiState.forcingLock = false;
    uiState.sabotageTarget = null;
    uiState.sabotageActiveFor = null;
    resetJokers();
    if (dom.soloNoteBanner) {
      dom.soloNoteBanner.classList.add('is-hidden');
      dom.soloNoteBanner.textContent = '';
    }
    uiState.stats = { A: { correct: 0, wrong: 0, locks: 0 }, B: { correct: 0, wrong: 0, locks: 0 } };
    const pool = getFilteredQuestionPool();
    uiState.questions = shuffleArray(pool);

    clearDeltaChips();
    renderBuildProgress(0);
    renderClockAxis();
    renderPlayerCards();
    renderActiveStage();
    renderSplitArena();
  }

  function setWinTarget(targetVal, opts = {}) {
    const valid = Number(targetVal) === 3 ? 3 : 5;
    N = valid;
    uiState.winTarget = valid;
    if (opts.persist !== false) {
      uiState.settings.winTarget = valid;
      saveSettings();
    }
    document.querySelectorAll('[data-win-target]').forEach((b) => {
      const selected = Number(b.dataset.winTarget) === valid;
      b.classList.toggle('is-selected', selected);
      b.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    if (dom.howToWinRuleTitle) {
      dom.howToWinRuleTitle.textContent = `Hedefe İlk Ulaşan Kazanır (±${valid} · ${valid === 3 ? 'Hızlı' : 'Standart'})`;
    }
    if (dom.elephantClockSvg) {
      dom.elephantClockSvg.setAttribute('aria-label', `Cezeri Fil Saati aşamalı inşa sütunu ve −${valid} ile +${valid} arası konum cetveli`);
    }
    buildScaleTicks();
    updateZoneHeaderTexts();
    renderClockAxis();
    renderPlayerCards();
    renderSplitArena();
  }

  function openInspectMode(opts = {}) {
    hideStartScreen();
    stopAutoSim();
    stopBotTurn();
    stopSoloTimer();
    closeVictoryModal();
    clearCertificateState();
    uiState.buildLevel = BUILD_MAX;
    uiState.durum = createInitialDurum();
    setMode('inspect', opts);
    setScienceTab('mech');
    renderBuildProgress(0);
    renderClockAxis();
    startMechSim();
    resetPartInspectorCard();
    resetHydroLab({ silent: true });
  }

  function resetPartInspectorCard() {
    document.querySelectorAll('.is-inspected-part').forEach((el) => el.classList.remove('is-inspected-part'));
    document.querySelectorAll('[data-inspect-part]').forEach((chip) => {
      chip.classList.remove('is-selected');
      chip.setAttribute('aria-pressed', 'false');
    });
    if (dom.partInspectorPhysics) dom.partInspectorPhysics.textContent = 'Mekanik';
    if (dom.partInspectorName) dom.partInspectorName.textContent = 'Çizimdeki bir parçaya dokun';
    if (dom.partInspectorDesc) {
      dom.partInspectorDesc.textContent = 'Soldaki Fil Saati çiziminde Kuş, Ejderha, Kâtip, Delikli Kâse, Fil Bakıcısı veya Filin üzerine tıklayarak görevini inceleyebilirsin.';
    }
  }

  function inspectClockPart(partId) {
    if (!dom.clockStage || !dom.clockStage.classList.contains('is-inspectable')) return;
    const info = PART_INSPECTOR_DATA[partId];
    if (!info) return;
    document.querySelectorAll('.is-inspected-part').forEach((el) => el.classList.remove('is-inspected-part'));
    const targetEl = document.getElementById(partId);
    if (targetEl) targetEl.classList.add('is-inspected-part');
    document.querySelectorAll('[data-inspect-part]').forEach((chip) => {
      const active = chip.dataset.inspectPart === partId;
      chip.classList.toggle('is-selected', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (uiState.scienceTab !== 'mech') setScienceTab('mech');
    if (dom.partInspectorCard) dom.partInspectorCard.classList.remove('is-hidden');
    if (dom.partInspectorPhysics) dom.partInspectorPhysics.textContent = info.physics;
    if (dom.partInspectorName) dom.partInspectorName.textContent = info.name;
    if (dom.partInspectorDesc) dom.partInspectorDesc.textContent = info.desc;
    playMechanicalSound('unlock');
  }

  function resetGame() {
    if (uiState.mode === 'inspect') { startMechSim(); resetPartInspectorCard(); resetHydroLab({ silent: true }); return; }
    if (uiState.mode === 'solo') { startSoloRun(); return; }
    if (uiState.mode === 'online' && uiState.online.status === 'connected') {
      if (uiState.online.role === 'A') { resetMatchStateOnly(); broadcastOnlineSync(); }
      else {
        stopSpeechNarration();
        sendOnlineMessage({ type: 'REQUEST_RESET' });
      }
      return;
    }
    resetMatchStateOnly();
  }

  /* ==========================================================================
     ZORLUK / KATEGORİ FİLTRESİ, JOKERLER, BOT AI, MEKANİZMA SİMÜLATÖRÜ,
     KAÇIRILAN SORULAR, GÜNÜN USTALARI VE FUAR (KİOSK) MODU
     ========================================================================== */
  function getCategoryGroup(q) {
    const c = String((q && q.category) || '');
    if (/Cezeri|Mekanik/i.test(c)) return 'cezeri';
    if (/Şekil|Saat|Çizgi|Renk/i.test(c)) return 'sekil';
    if (/Sayı|Yaş|Gün|Şifre|Harf/i.test(c)) return 'sayi';
    return 'mantik';
  }

  function getFilteredQuestionPool() {
    const base = uiState.allQuestions.length ? uiState.allQuestions : FALLBACK_QUESTIONS;
    const { diff, cat } = uiState.filters;
    const strict = base.filter((q) => {
      const okDiff = diff === 'all' || q.difficulty === diff;
      const okCat = cat === 'all' || getCategoryGroup(q) === cat;
      return okDiff && okCat;
    });
    if (strict.length > 0) return strict;
    const byDiff = base.filter((q) => diff === 'all' || q.difficulty === diff);
    return byDiff.length > 0 ? byDiff : base;
  }

  function updateFilterUI() {
    document.querySelectorAll('[data-filter-diff]').forEach((b) => {
      const selected = b.dataset.filterDiff === uiState.filters.diff;
      b.classList.toggle('is-selected', selected);
      b.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    document.querySelectorAll('[data-filter-cat]').forEach((b) => {
      const selected = b.dataset.filterCat === uiState.filters.cat;
      b.classList.toggle('is-selected', selected);
      b.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    if (!dom.filterPoolCount) return;
    const base = uiState.allQuestions.length ? uiState.allQuestions : FALLBACK_QUESTIONS;
    const strictCount = base.filter((q) => {
      const okDiff = uiState.filters.diff === 'all' || q.difficulty === uiState.filters.diff;
      const okCat = uiState.filters.cat === 'all' || getCategoryGroup(q) === uiState.filters.cat;
      return okDiff && okCat;
    }).length;
    dom.filterPoolCount.textContent = strictCount > 0
      ? `${strictCount} soru`
      : '0 eşleşme (tüm havuz)';

    if (dom.filterSummaryTag) {
      const diffLabels = { all: 'Tümü', Temel: 'Çırak', Orta: 'Kalfa', Zor: 'Üstat' };
      const catLabels = { all: 'Tümü', cezeri: 'Cezeri & Mekanik', mantik: 'Mantık', sayi: 'Sayı & Problem', sekil: 'Şekil' };
      const parts = [];
      if (uiState.filters.diff !== 'all') parts.push(diffLabels[uiState.filters.diff] || uiState.filters.diff);
      if (uiState.filters.cat !== 'all') parts.push(catLabels[uiState.filters.cat] || uiState.filters.cat);
      const label = parts.length ? parts.join(' · ') : 'Tümü';
      dom.filterSummaryTag.textContent = `${label} · ${strictCount > 0 ? `${strictCount} soru` : 'tüm havuz'}`;
    }
  }

  function resetJokers() {
    uiState.jokers = {
      A: { shield: true, hint: true, sabotage: true },
      B: { shield: true, hint: true, sabotage: true },
      armedShield: false,
      eliminatedIndices: []
    };
  }

  function getJokerOwner() {
    if (uiState.mode === 'solo' || uiState.mode === 'bot') return 'A';
    return uiState.durum.activePlayer === 'B' ? 'B' : 'A';
  }

  function renderJokerBar() {
    if (!dom.jokerBar || !dom.jokerShieldBtn || !dom.jokerHintBtn) return;
    const isBlockedInput = (uiState.mode === 'bot' && uiState.durum.activePlayer === 'B')
      || (uiState.mode === 'online' && uiState.online.role !== uiState.durum.activePlayer)
      || (uiState.mode === 'solo' && (!uiState.solo.running || uiState.solo.finished))
      || (uiState.mode !== 'solo' && uiState.durum.status !== STATUS_PLAYING)
      || uiState.awaitingContinue;

    const owner = getJokerOwner();
    const bag = uiState.jokers[owner] || { shield: false, hint: false, sabotage: false };

    dom.jokerShieldBtn.classList.toggle('is-armed', uiState.jokers.armedShield);
    dom.jokerShieldBtn.disabled = isBlockedInput || uiState.forcingLock || (!bag.shield && !uiState.jokers.armedShield);
    const shieldTitleEl = dom.jokerShieldBtn.querySelector('.joker-title');
    if (shieldTitleEl) {
      shieldTitleEl.textContent = uiState.jokers.armedShield ? 'Denge Aktif' : 'Denge Çarkı';
    }

    dom.jokerHintBtn.disabled = isBlockedInput || !bag.hint || uiState.jokers.eliminatedIndices.length > 0;

    if (dom.jokerSabotageBtn) {
      const hideSabotage = uiState.mode === 'solo';
      dom.jokerSabotageBtn.classList.toggle('is-hidden', hideSabotage);
      const isArmed = uiState.sabotageTarget === Rakip(owner);
      dom.jokerSabotageBtn.classList.toggle('is-armed', isArmed);
      dom.jokerSabotageBtn.disabled = hideSabotage || isBlockedInput || (!bag.sabotage && !isArmed);
      const sabTitle = dom.jokerSabotageBtn.querySelector('.joker-title');
      if (sabTitle) sabTitle.textContent = isArmed ? 'Tıkaç Hazır' : 'Kum Tıkacı';
    }
  }

  function getSplitActiveStatusText(player) {
    if (uiState.forcingLock) return '⚡ Kilit Zorlama';
    if (uiState.jokers.armedShield) {
      return uiState.streaks[player] >= 2 ? '⚙ Denge · 2/3' : '⚙ Denge Aktif';
    }
    return uiState.streaks[player] >= 2 ? '⚙ 2/3 Seri' : 'Sıra Sende';
  }

  function renderSplitJokerBars() {
    const { status, activePlayer, blocked } = uiState.durum;
    const isFinished = status === STATUS_FINISHED;
    const q = AktifSoru(uiState.durum, uiState.questions);
    const canEliminate = Boolean(q && Array.isArray(q.options) && q.options.length >= 3);

    ['A', 'B'].forEach((player) => {
      const barEl = player === 'A' ? dom.splitJokerBarA : dom.splitJokerBarB;
      const shieldBtn = player === 'A' ? dom.splitJokerShieldA : dom.splitJokerShieldB;
      const hintBtn = player === 'A' ? dom.splitJokerHintA : dom.splitJokerHintB;
      if (!barEl || !shieldBtn || !hintBtn) return;

      barEl.classList.toggle('is-hidden', isFinished);
      if (isFinished) return;

      const bag = uiState.jokers[player] || { shield: false, hint: false };
      const isMyTurn = status === STATUS_PLAYING && activePlayer === player && !uiState.awaitingContinue;
      const isBlockedPrompt = isMyTurn && blocked[player] === true && !uiState.forcingLock;
      const canActNow = isMyTurn && !isBlockedPrompt;

      const shieldArmed = isMyTurn && uiState.jokers.armedShield === true;
      const shieldUsed = !bag.shield && !shieldArmed;
      const shieldWaiting = !shieldArmed && !shieldUsed && (!canActNow || uiState.forcingLock);
      shieldBtn.classList.toggle('is-armed', shieldArmed);
      shieldBtn.classList.toggle('is-used', shieldUsed);
      shieldBtn.classList.toggle('is-waiting', shieldWaiting);
      shieldBtn.disabled = shieldUsed || shieldWaiting;
      shieldBtn.setAttribute('aria-pressed', shieldArmed ? 'true' : 'false');
      const shieldTitleEl = shieldBtn.querySelector('.split-joker-title');
      if (shieldTitleEl) shieldTitleEl.textContent = shieldArmed ? 'Denge Aktif' : 'Denge Çarkı';
      if (shieldArmed) {
        shieldBtn.title = 'Denge Çarkı aktif: Bu tur yanlış cevapta kilitlenmezsin';
        shieldBtn.setAttribute('aria-label', `Oyuncu ${player} Denge Çarkı aktif, bu tur kilitlenmeyi iptal eder`);
      } else if (shieldUsed) {
        shieldBtn.title = 'Denge Çarkı bu maçta kullanıldı';
        shieldBtn.setAttribute('aria-label', `Oyuncu ${player} Denge Çarkı kullanıldı`);
      } else if (uiState.forcingLock && isMyTurn) {
        shieldBtn.title = 'Kilit zorlama riskinde Denge Çarkı kullanılamaz';
        shieldBtn.setAttribute('aria-label', `Oyuncu ${player} Denge Çarkı kilit zorlamada kullanılamaz`);
      } else if (!canActNow) {
        shieldBtn.title = isBlockedPrompt
          ? 'Soru açıldığında kullanılabilir'
          : 'Sıra sana geçtiğinde kullanılabilir (maçta 1 hak)';
        shieldBtn.setAttribute('aria-label', `Oyuncu ${player} Denge Çarkı hazır, sıra bekleniyor`);
      } else {
        shieldBtn.title = 'Bu turda yanlış cevapta kilitlenmeyi iptal eder (maçta 1 hak)';
        shieldBtn.setAttribute('aria-label', `Oyuncu ${player} Denge Çarkı: Kilit veya ceza iptal (1 hak)`);
      }

      const hintUsed = !bag.hint;
      const hintWaiting = !hintUsed && (!canActNow || uiState.jokers.eliminatedIndices.length > 0 || !canEliminate);
      hintBtn.classList.toggle('is-used', hintUsed);
      hintBtn.classList.toggle('is-waiting', hintWaiting);
      hintBtn.disabled = hintUsed || hintWaiting;
      if (hintUsed) {
        hintBtn.title = 'Hiyel İpucu bu maçta kullanıldı';
        hintBtn.setAttribute('aria-label', `Oyuncu ${player} Hiyel İpucu kullanıldı`);
      } else if (!canActNow) {
        hintBtn.title = isBlockedPrompt
          ? 'Soru açıldığında kullanılabilir'
          : 'Sıra sana geçtiğinde kullanılabilir (maçta 1 hak)';
        hintBtn.setAttribute('aria-label', `Oyuncu ${player} Hiyel İpucu hazır, sıra bekleniyor`);
      } else {
        hintBtn.title = 'İki yanlış şıkkı eler (maçta 1 hak)';
        hintBtn.setAttribute('aria-label', `Oyuncu ${player} Hiyel İpucu: 2 şık eler (1 hak)`);
      }
    });
  }

  function canUseJokerNow() {
    if (uiState.mode === 'inspect') return false;
    if (uiState.mode === 'solo') return uiState.solo.running && !uiState.solo.finished;
    if (uiState.durum.status !== STATUS_PLAYING || uiState.awaitingContinue) return false;
    if (uiState.durum.blocked[uiState.durum.activePlayer] && !uiState.forcingLock) return false;
    if (uiState.mode === 'bot' && uiState.durum.activePlayer === 'B') return false;
    if (uiState.mode === 'online' && (uiState.online.status !== 'connected' || uiState.online.role !== uiState.durum.activePlayer || uiState.online.pendingAction)) return false;
    return true;
  }

  function useSabotageJoker() {
    if (uiState.mode === 'solo' || uiState.mode === 'split' || !canUseJokerNow()) return;
    const owner = getJokerOwner();
    const opponent = Rakip(owner);
    const bag = uiState.jokers[owner];
    if (!bag || !bag.sabotage || uiState.sabotageTarget === opponent) return;
    bag.sabotage = false;
    uiState.sabotageTarget = opponent;
    playMechanicalSound('gear');
    renderJokerBar();
  }

  function setSoloVariant(variant) {
    const clean = variant === 'fault' ? 'fault' : 'classic';
    uiState.solo.variant = clean;
    document.querySelectorAll('[data-solo-variant]').forEach((b) => {
      const selected = b.dataset.soloVariant === clean;
      b.classList.toggle('is-selected', selected);
      b.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    if (dom.startSoloVariantDesc) {
      dom.startSoloVariantDesc.textContent = clean === 'fault'
        ? 'Her 15 sn doğru bilmezsen 1 parça gevşer — hızlı çözüp saati onar!'
        : '6 parçayı süre dolmadan sırayla inşa et.';
    }
  }

  function useShieldJoker(expectedOwner = null) {
    if (uiState.jokers.armedShield || uiState.forcingLock || !canUseJokerNow()) return;
    const targetOwner = (expectedOwner === 'A' || expectedOwner === 'B') ? expectedOwner : null;
    const owner = getJokerOwner();
    if (targetOwner && owner !== targetOwner) return;
    const bag = uiState.jokers[owner];
    if (!bag || !bag.shield) return;
    bag.shield = false;
    uiState.jokers.armedShield = true;
    playMechanicalSound('gear');
    renderJokerBar();
    if (uiState.mode === 'split') {
      const statusEl = owner === 'A' ? dom.splitStatusA : dom.splitStatusB;
      if (statusEl) statusEl.textContent = getSplitActiveStatusText(owner);
      renderSplitJokerBars();
    }
  }

  function useHintJoker(expectedOwner = null) {
    if (!canUseJokerNow()) return;
    const targetOwner = (expectedOwner === 'A' || expectedOwner === 'B') ? expectedOwner : null;
    const owner = getJokerOwner();
    if (targetOwner && owner !== targetOwner) return;
    const bag = uiState.jokers[owner];
    if (!bag || !bag.hint || uiState.jokers.eliminatedIndices.length > 0) return;
    const q = AktifSoru(uiState.durum, uiState.questions);
    if (!q || !Array.isArray(q.options) || q.options.length < 3) return;
    const dogruId = q.dogruId !== undefined ? q.dogruId : q.correctIndex;
    const wrongIndices = q.options.map((_, i) => i).filter((i) => i !== dogruId);
    const toEliminate = shuffleArray(wrongIndices).slice(0, 2);

    bag.hint = false;
    uiState.jokers.eliminatedIndices = toEliminate;
    if (uiState.speechActive && (uiState.speechSource === 'question' || uiState.speechSource === 'split')) {
      stopSpeechNarration();
    }
    playMechanicalSound('gear');

    if (uiState.mode === 'split') {
      const bodyEl = owner === 'A' ? dom.splitBodyA : dom.splitBodyB;
      bodyEl?.querySelectorAll('.split-opt-btn').forEach((btn, idx) => {
        if (toEliminate.includes(idx)) {
          btn.disabled = true;
          btn.classList.add('is-eliminated');
          btn.setAttribute('aria-disabled', 'true');
        }
      });
      renderSplitJokerBars();
    } else {
      dom.optionsList.querySelectorAll('.option-btn').forEach((btn, idx) => {
        if (toEliminate.includes(idx)) {
          btn.disabled = true;
          btn.classList.add('is-eliminated');
        }
      });
    }
    renderJokerBar();
  }

  function recordMissedQuestion(q, playerLabel, chosenIdx) {
    if (!q) return;
    const dogruId = q.dogruId !== undefined ? q.dogruId : q.correctIndex;
    const exists = uiState.missedQuestions.some((m) => m.id === q.id && m.player === playerLabel);
    if (exists) return;
    uiState.missedQuestions.push({
      id: q.id,
      player: playerLabel,
      question: q.question,
      chosenText: q.options[chosenIdx] || '—',
      correctText: q.options[dogruId] || '—',
      explanation: q.explanation || ''
    });
  }

  function renderMissedSummary() {
    if (!dom.missedSummaryDetails || !dom.missedSummaryTitle || !dom.missedSummaryList) return;
    const list = uiState.missedQuestions;
    dom.missedSummaryDetails.open = false;
    dom.missedSummaryTitle.textContent = list.length > 0
      ? `Neleri Kaçırdın? — Yanlış Sorular & Doğru Cevaplar (${list.length})`
      : 'Neleri Öğrendin? — Hiç Yanlış Cevap Yok ✦';
    dom.missedSummaryList.innerHTML = '';

    if (list.length === 0) {
      const li = document.createElement('li');
      li.className = 'is-perfect';
      li.textContent = 'Tebrikler! Bu oyunda hiç yanlış cevap verilmedi.';
      dom.missedSummaryList.appendChild(li);
      return;
    }

    const missedFrag = document.createDocumentFragment();
    list.forEach((item) => {
      const li = document.createElement('li');
      li.innerHTML = `
        <span class="missed-q-title">[${escapeHtml(item.player)}] ${escapeHtml(item.question.split('\n')[0])}</span>
        <span class="missed-q-ans">✓ Doğru: ${escapeHtml(item.correctText)}</span>
        <span>${escapeHtml(item.explanation)}</span>
      `;
      missedFrag.appendChild(li);
    });
    dom.missedSummaryList.replaceChildren(missedFrag);
  }

  // Bot'a Karşı (Cezeri'nin Çırağı)
  function stopBotTurn() {
    if (uiState.bot.timerId) {
      window.clearTimeout(uiState.bot.timerId);
      uiState.bot.timerId = null;
    }
    uiState.bot.thinking = false;
  }

  function scheduleBotTurn() {
    stopBotTurn();
    if (uiState.mode !== 'bot' || uiState.durum.status !== STATUS_PLAYING || uiState.durum.activePlayer !== 'B') return;
    const cfg = BOT_CONFIG[uiState.bot.level] || BOT_CONFIG.kalfa;
    uiState.bot.thinking = true;
    if (dom.botStatusLabel) dom.botStatusLabel.textContent = `${cfg.label} düşünüyor...`;

    uiState.bot.timerId = window.setTimeout(() => {
      uiState.bot.timerId = null;
      uiState.bot.thinking = false;
      if (uiState.mode !== 'bot' || uiState.durum.status !== STATUS_PLAYING || uiState.durum.activePlayer !== 'B') return;
      if (dom.botStatusLabel) dom.botStatusLabel.textContent = `Rakip: ${cfg.label}`;

      if (uiState.durum.blocked.B) {
        processPlayerAction(null, true);
        return;
      }
      const q = AktifSoru(uiState.durum, uiState.questions);
      if (!q) return;
      const dogruId = q.dogruId !== undefined ? q.dogruId : q.correctIndex;
      const effectiveAcc = uiState.sabotageActiveFor === 'B' ? Math.max(0.3, cfg.accuracy - 0.18) : cfg.accuracy;
      const willBeRight = Math.random() < effectiveAcc;
      const choice = willBeRight ? dogruId : (dogruId + 1 + Math.floor(Math.random() * (q.options.length - 1))) % q.options.length;
      processPlayerAction(choice, true);
    }, cfg.delayMs);
  }

  function pauseMechSimAuto() {
    if (uiState.mechSim.timerId) {
      window.clearInterval(uiState.mechSim.timerId);
      uiState.mechSim.timerId = null;
      if (dom.mechSimAutoBtn) dom.mechSimAutoBtn.textContent = '▶ Otomatik';
    }
  }

  // Etkileşimli "Yarım Saati Simüle Et" Mekanizma Simülatörü (6 Adım) + Sesli Rehber + Bilgi Sekmeleri
  function setScienceTab(tabKey) {
    const valid = ['mech', 'symbols', 'math'].includes(tabKey) ? tabKey : 'mech';
    const prevTab = uiState.scienceTab;
    uiState.scienceTab = valid;
    if (valid !== 'mech') {
      stopSpeechNarration();
      pauseMechSimAuto();
    }
    if (prevTab === 'math' && valid !== 'math') {
      if (uiState.mechSim.active) {
        applyMechSimStep(uiState.mechSim.step, { silent: true });
      } else {
        dom.simGongWave?.setAttribute('opacity', '0');
        renderClockAxis();
      }
    }
    document.querySelectorAll('[data-science-tab]').forEach((btn) => {
      const active = btn.dataset.scienceTab === valid;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    dom.scienceTabMech?.classList.toggle('is-hidden', valid !== 'mech');
    dom.scienceTabSymbols?.classList.toggle('is-hidden', valid !== 'symbols');
    dom.scienceTabMath?.classList.toggle('is-hidden', valid !== 'math');
    if (valid === 'math') updateHydroLabUI();
    syncHydroAnimLifecycle();
  }

  function getActiveSplitSpeakBtn() {
    return dom.mobileSplitArena?.querySelector('.split-speak-btn') || null;
  }

  function updateSpeakButtonUI() {
    if (dom.mechSimSpeakBtn) {
      const mechActive = uiState.speechActive && uiState.speechSource === 'mech';
      dom.mechSimSpeakBtn.classList.toggle('is-speaking', mechActive);
      dom.mechSimSpeakBtn.setAttribute('aria-pressed', mechActive ? 'true' : 'false');
      dom.mechSimSpeakBtn.textContent = mechActive ? '⏹ Durdur' : '🔊 Sesli Anlat';
    }
    if (dom.questionSpeakBtn && !dom.questionSpeakBtn.classList.contains('is-unsupported')) {
      const qActive = uiState.speechActive && uiState.speechSource === 'question';
      dom.questionSpeakBtn.classList.toggle('is-speaking', qActive);
      dom.questionSpeakBtn.setAttribute('aria-pressed', qActive ? 'true' : 'false');
      dom.questionSpeakBtn.setAttribute('aria-label', qActive ? 'Sesli okumayı durdur' : 'Soruyu sesli oku');
      dom.questionSpeakBtn.title = qActive ? 'Sesli okumayı durdur (S)' : 'Soruyu sesli oku (S)';
      const iconEl = dom.questionSpeakBtn.querySelector('.question-speak-icon');
      if (iconEl) iconEl.textContent = qActive ? '⏹' : '🔊';
    }
    const splitBtn = getActiveSplitSpeakBtn();
    if (splitBtn && !splitBtn.classList.contains('is-unsupported')) {
      const splitActive = uiState.speechActive && uiState.speechSource === 'split';
      splitBtn.classList.toggle('is-speaking', splitActive);
      splitBtn.setAttribute('aria-pressed', splitActive ? 'true' : 'false');
      splitBtn.setAttribute('aria-label', splitActive ? 'Sesli okumayı durdur' : 'Soruyu sesli oku');
      splitBtn.title = splitActive ? 'Sesli okumayı durdur' : 'Soruyu sesli oku';
      const iconEl = splitBtn.querySelector('span');
      if (iconEl) iconEl.textContent = splitActive ? '⏹' : '🔊';
    }
  }

  function isSpeechSynthesisSupported() {
    try {
      return typeof window !== 'undefined'
        && Boolean(window.speechSynthesis)
        && typeof window.speechSynthesis.speak === 'function'
        && typeof window.SpeechSynthesisUtterance === 'function';
    } catch (_) {
      return false;
    }
  }

  function clearSpeechWatchdog() {
    if (uiState.speechWatchdogId) {
      window.clearInterval(uiState.speechWatchdogId);
      uiState.speechWatchdogId = null;
    }
  }

  function clearSpeakUnsupportedFlash() {
    if (uiState.speakUnsupportedTimer) {
      window.clearTimeout(uiState.speakUnsupportedTimer);
      uiState.speakUnsupportedTimer = null;
    }
    if (uiState.speakUnsupportedSavedNote !== null
      && dom.inlineStatusNote
      && dom.inlineStatusNote.textContent === 'Tarayıcınız sesli okumayı desteklemiyor') {
      dom.inlineStatusNote.textContent = uiState.speakUnsupportedSavedNote;
    }
    uiState.speakUnsupportedSavedNote = null;
    dom.questionSpeakBtn?.classList.remove('is-unsupported');
    getActiveSplitSpeakBtn()?.classList.remove('is-unsupported');
  }

  function stopSpeechNarration() {
    clearSpeechWatchdog();
    clearSpeakUnsupportedFlash();
    uiState.speechToken += 1;
    uiState.speechActive = false;
    uiState.speechSource = null;
    uiState.speechQuestionKey = '';
    uiState.speechStartedAt = 0;
    uiState.activeUtterance = null;
    try {
      if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
    updateSpeakButtonUI();
  }

  function refreshPreferredTrVoice() {
    try {
      if (typeof window === 'undefined' || !window.speechSynthesis || typeof window.speechSynthesis.getVoices !== 'function') return null;
      const voices = window.speechSynthesis.getVoices() || [];
      const exactLocal = voices.find((v) => v && v.localService && /^tr[-_]TR$/i.test(v.lang));
      const exact = exactLocal || voices.find((v) => v && /^tr[-_]TR$/i.test(v.lang));
      const anyTr = exact || voices.find((v) => v && /^tr\b/i.test(v.lang));
      if (anyTr) uiState.preferredTrVoice = anyTr;
      return uiState.preferredTrVoice;
    } catch (_) {
      return null;
    }
  }

  function formatTextForTurkishSpeech(rawText) {
    const lines = String(rawText || '')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.replace(/^\s*•\s*/, '').trim())
      .filter(Boolean)
      .map((line) => {
        let s = line
          .replace(/[⚙⚡✓✕⛨✦❖🔒🔓⚠📜⏱]/gu, ' ')
          .replace(/\(\?\)/g, '')
          .replace(/\(\s*[△▲○●□■]\s*\)/g, '')
          .replace(/△/g, ', beyaz üçgen, ')
          .replace(/▲/g, ', siyah üçgen, ')
          .replace(/○/g, ', beyaz daire, ')
          .replace(/●/g, ', siyah daire, ')
          .replace(/□/g, ', beyaz kare, ')
          .replace(/■/g, ', siyah kare, ')
          .replace(/\b0(\d{2,})\b/g, (_, rest) => `0, ${rest.split('').join(', ')}`)
          .replace(/\b3gen\b/gi, 'üçgen')
          .replace(/\b4gen\b/gi, 'dörtgen')
          .replace(/\b5gen\b/gi, 'beşgen')
          .replace(/\b6gen\b/gi, 'altıgen')
          .replace(/²/g, ' karesi')
          .replace(/³/g, ' küpü')
          .replace(/(\d)\s*×\s*(\d)/g, '$1 çarpı $2')
          .replace(/×/g, ' çarpı ')
          .replace(/\s*÷\s*/g, ' bölü ')
          .replace(/\s*⇒\s*/g, ', dolayısıyla ')
          .replace(/\s*≡\s*/g, ' denktir ')
          .replace(/\s*≥\s*/g, ' büyük eşittir ')
          .replace(/\s*≤\s*/g, ' küçük eşittir ')
          .replace(/\s*>\s*/g, ' büyüktür ')
          .replace(/\s*<\s*/g, ' küçüktür ')
          .replace(/−\s*(\d)/g, ' eksi $1')
          .replace(/−/g, ' eksi ')
          .replace(/\+\s*(\d)/g, ' artı $1')
          .replace(/\s*\+\s*/g, ' artı ')
          .replace(/\s*=\s*/g, ' eşittir ')
          .replace(/°/g, ' derece')
          .replace(/\s*&\s*/g, ' ve ')
          .replace(/\s*→\s*/g, ', ')
          .replace(/\s*\|\s*/g, ', ')
          .replace(/\s+[-–—]\s+/g, ', ')
          .replace(/([A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû])–([A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû])/g, '$1, $2')
          .replace(/([A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû])\s*\/\s*([A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû])/g, '$1, $2')
          .replace(/(^|[\s,(])\?(?=[\s.,;)]|$)/g, '$1soru işareti')
          .replace(/(["'(])\s*,\s*/g, '$1')
          .replace(/\s*,\s*(["')\.?!:;])/g, '$1')
          .replace(/\(\s+/g, '(')
          .replace(/\s+\)/g, ')')
          .replace(/,\s*,+/g, ', ')
          .replace(/^,\s*/, '')
          .replace(/,\s*$/, '')
          .replace(/\s+,/g, ',')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (s && !/[.?!:;]$/.test(s)) s += '.';
        return s;
      });
    return lines.join(' ');
  }

  function buildQuestionSpeechText(q, eliminatedIndices = []) {
    if (!q) return '';
    const parts = [formatTextForTurkishSpeech(q.question)];
    const opts = Array.isArray(q.options) ? q.options : [];
    const eliminated = new Set(Array.isArray(eliminatedIndices) ? eliminatedIndices : []);
    const spokenOptions = [];
    opts.forEach((optText, idx) => {
      if (eliminated.has(idx)) return;
      const letter = LETTERS[idx] || String(idx + 1);
      const formatted = formatTextForTurkishSpeech(optText);
      if (formatted) spokenOptions.push(`${letter} şıkkı: ${formatted}`);
    });
    if (spokenOptions.length > 0) {
      parts.push(`Seçenekler. ${spokenOptions.join(' ')}`);
    }
    return parts.filter(Boolean).join(' ');
  }

  function getCurrentQuestionSpeechKey(q) {
    if (!q) return '';
    return `${uiState.mode}:${uiState.turnNumber}:${uiState.durum.activePlayer}:${uiState.forcingLock ? 1 : 0}:${uiState.durum.questionIndex}:${q.id || ''}`;
  }

  function flashQuestionSpeechUnsupported(btn) {
    if (!btn) return;
    if (uiState.speakUnsupportedTimer) {
      window.clearTimeout(uiState.speakUnsupportedTimer);
      uiState.speakUnsupportedTimer = null;
    }
    const msg = 'Tarayıcınız sesli okumayı desteklemiyor';
    const iconEl = btn.querySelector('span') || btn;
    btn.classList.add('is-unsupported');
    btn.title = msg;
    btn.setAttribute('aria-label', msg);
    iconEl.textContent = '🔇';
    const canFlashNote = btn === dom.questionSpeakBtn
      && dom.inlineStatusNote
      && !dom.questionContentWrap.classList.contains('is-hidden');
    if (canFlashNote) {
      if (uiState.speakUnsupportedSavedNote === null && dom.inlineStatusNote.textContent !== msg) {
        uiState.speakUnsupportedSavedNote = dom.inlineStatusNote.textContent || '';
      }
      dom.inlineStatusNote.textContent = msg;
    }
    uiState.speakUnsupportedTimer = window.setTimeout(() => {
      uiState.speakUnsupportedTimer = null;
      btn.classList.remove('is-unsupported');
      if (uiState.speakUnsupportedSavedNote !== null
        && dom.inlineStatusNote
        && dom.inlineStatusNote.textContent === msg) {
        dom.inlineStatusNote.textContent = uiState.speakUnsupportedSavedNote;
      }
      uiState.speakUnsupportedSavedNote = null;
      updateSpeakButtonUI();
    }, 1800);
  }

  function speakTurkishText(text, source, opts = {}) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return false;
    if (!isSpeechSynthesisSupported()) {
      if (source === 'mech') {
        flashButtonLabel(dom.mechSimSpeakBtn, 'Ses Desteklenmiyor', '🔊 Sesli Anlat', 1400);
      } else {
        flashQuestionSpeechUnsupported(opts.triggerBtn || dom.questionSpeakBtn);
      }
      return false;
    }
    clearSpeechWatchdog();
    clearSpeakUnsupportedFlash();
    const token = ++uiState.speechToken;
    try {
      const synth = window.speechSynthesis;
      if (typeof synth.cancel === 'function') {
        synth.cancel();
      }
      if (synth.paused && typeof synth.resume === 'function') {
        synth.resume();
      }
      const utter = new window.SpeechSynthesisUtterance(cleanText);
      utter.lang = 'tr-TR';
      utter.rate = opts.rate || 0.96;
      const rawVol = uiState.settings.soundEnabled ? uiState.settings.volume : Math.max(0.7, uiState.settings.volume);
      utter.volume = Math.max(0.15, Math.min(1, Number.isFinite(rawVol) ? rawVol : 0.8));
      const trVoice = uiState.preferredTrVoice || refreshPreferredTrVoice();
      if (trVoice) utter.voice = trVoice;

      let utteranceStarted = false;
      let quietTicks = 0;
      const finish = () => {
        if (uiState.speechToken !== token) return;
        clearSpeechWatchdog();
        uiState.speechActive = false;
        uiState.speechSource = null;
        uiState.speechQuestionKey = '';
        uiState.speechStartedAt = 0;
        uiState.activeUtterance = null;
        updateSpeakButtonUI();
      };
      utter.onstart = () => {
        if (uiState.speechToken !== token) return;
        utteranceStarted = true;
        quietTicks = 0;
      };
      utter.onend = finish;
      utter.onerror = finish;

      uiState.speechActive = true;
      uiState.speechSource = source;
      uiState.speechQuestionKey = opts.questionKey || '';
      uiState.speechStartedAt = Date.now();
      uiState.activeUtterance = utter;
      updateSpeakButtonUI();
      synth.speak(utter);

      // Bazı Chromium/Android tarayıcılarında uzun okumalarda onend atlanırsa düğmeyi kilitten kurtar
      uiState.speechWatchdogId = window.setInterval(() => {
        if (uiState.speechToken !== token || !uiState.speechActive) {
          clearSpeechWatchdog();
          return;
        }
        const elapsed = Date.now() - uiState.speechStartedAt;
        if (elapsed > 120000) {
          finish();
          return;
        }
        if (utteranceStarted && !synth.speaking && !synth.pending) {
          quietTicks += 1;
          if (quietTicks >= 2) finish();
        } else {
          quietTicks = 0;
        }
      }, 700);
      return true;
    } catch (_) {
      if (uiState.speechToken === token) {
        clearSpeechWatchdog();
        uiState.speechActive = false;
        uiState.speechSource = null;
        uiState.speechQuestionKey = '';
        uiState.speechStartedAt = 0;
        uiState.activeUtterance = null;
        updateSpeakButtonUI();
      }
      return false;
    }
  }

  function toggleMechStepSpeech() {
    if (uiState.speechActive && uiState.speechSource === 'mech') {
      stopSpeechNarration();
      return;
    }
    const info = MECH_SIM_STEPS[uiState.mechSim.step] || MECH_SIM_STEPS[0];
    if (!info) return;
    // Otomatik simülatör açıksa sesli anlatımın bölünmemesi için duraklat
    pauseMechSimAuto();
    const raw = `Adım ${uiState.mechSim.step + 1}. ${info.physics}. ${info.title}. ${info.desc}`;
    speakTurkishText(formatTextForTurkishSpeech(raw), 'mech', { rate: 0.98 });
  }

  function toggleQuestionSpeech(source = 'question', triggerBtn = null) {
    const cleanSource = source === 'split' ? 'split' : 'question';
    if (uiState.speechActive && uiState.speechSource === cleanSource) {
      stopSpeechNarration();
      return;
    }
    if (cleanSource === 'question' && dom.questionContentWrap?.classList.contains('is-hidden')) return;
    if (cleanSource === 'split' && uiState.mode !== 'split') return;
    if (uiState.mode === 'inspect') return;
    if (uiState.mode === 'online' && uiState.online.status !== 'connected') return;
    if (uiState.mode === 'solo' && (!uiState.solo.running || uiState.solo.finished || uiState.solo.paused)) return;
    if (uiState.mode !== 'solo' && uiState.durum.status !== STATUS_PLAYING) return;

    const q = cleanSource === 'split'
      ? AktifSoru(uiState.durum, uiState.questions)
      : (uiState.displayedQuestion || AktifSoru(uiState.durum, uiState.questions));
    if (!q) return;

    let speechText = '';
    if (cleanSource === 'question' && uiState.awaitingContinue) {
      const qText = formatTextForTurkishSpeech(q.question);
      const fbVisible = dom.feedbackBox && !dom.feedbackBox.classList.contains('is-hidden');
      const fbTitle = fbVisible ? formatTextForTurkishSpeech(dom.feedbackTitle?.textContent || '') : '';
      const fbExp = fbVisible ? formatTextForTurkishSpeech(dom.feedbackExplanation?.textContent || '') : '';
      speechText = [qText, fbTitle, fbExp ? `Cezeri'nin Notu: ${fbExp}` : ''].filter(Boolean).join(' ');
    } else {
      const eliminated = (cleanSource === 'question' || cleanSource === 'split') ? uiState.jokers.eliminatedIndices : [];
      speechText = buildQuestionSpeechText(q, eliminated);
    }
    if (!speechText) return;

    speakTurkishText(speechText, cleanSource, {
      rate: 0.95,
      questionKey: getCurrentQuestionSpeechKey(q),
      triggerBtn: triggerBtn || (cleanSource === 'split' ? getActiveSplitSpeakBtn() : dom.questionSpeakBtn)
    });
  }

  function stopMechSim() {
    stopSpeechNarration();
    stopHydroAnim();
    if (uiState.mechSim.timerId) {
      window.clearInterval(uiState.mechSim.timerId);
      uiState.mechSim.timerId = null;
    }
    uiState.mechSim.active = false;
    uiState.mechSim.step = 0;
    if (dom.mechSimPanel) dom.mechSimPanel.classList.add('is-hidden');
    if (dom.mechSimAutoBtn) dom.mechSimAutoBtn.textContent = '▶ Otomatik';
    if (dom.simFloatRope) dom.simFloatRope.setAttribute('opacity', '0');
    if (dom.simMarble) {
      dom.simMarble.setAttribute('opacity', '0');
      dom.simMarble.setAttribute('transform', 'translate(0, 0)');
    }
    if (dom.simGongWave) dom.simGongWave.setAttribute('opacity', '0');
    resetPartInspectorCard();
  }

  function applyMechSimStep(stepIdx, opts = {}) {
    stopSpeechNarration();
    const clamped = Math.max(0, Math.min(MECH_SIM_STEPS.length - 1, stepIdx));
    uiState.mechSim.step = clamped;
    uiState.mechSim.active = true;
    const info = MECH_SIM_STEPS[clamped];

    if (dom.mechSimPanel) dom.mechSimPanel.classList.remove('is-hidden');
    if (dom.mechSimStartBtn) dom.mechSimStartBtn.classList.add('is-hidden');
    if (dom.mechSimStepBadge) dom.mechSimStepBadge.textContent = `Adım ${clamped + 1}/${MECH_SIM_STEPS.length}`;
    if (uiState.mode === 'inspect' && dom.axisReadoutBadge) {
      dom.axisReadoutBadge.textContent = `Adım ${clamped + 1}/${MECH_SIM_STEPS.length}`;
      dom.axisReadoutBadge.className = 'axis-readout tone-a';
    }
    if (dom.mechSimPhysicsBadge) dom.mechSimPhysicsBadge.textContent = info.physics || 'Mekanik İlke';
    if (dom.mechSimStepTitle) dom.mechSimStepTitle.textContent = info.title;
    if (dom.mechSimStepDesc) dom.mechSimStepDesc.textContent = info.desc;
    if (dom.mechSimPrevBtn) dom.mechSimPrevBtn.disabled = clamped === 0;
    if (dom.mechSimNextBtn) dom.mechSimNextBtn.disabled = clamped === MECH_SIM_STEPS.length - 1;

    // SVG katmanlarını mevcut mekanik adıma göre canlandır
    dom.tarceharBowl.setAttribute('transform', clamped >= 0 ? 'translate(152, 490)' : 'translate(152, 476)');
    dom.simFloatRope?.setAttribute('opacity', clamped >= 1 ? '1' : '0.35');
    dom.clockGear.setAttribute('transform', `translate(150, 222) rotate(${(clamped + 1) * 55})`);

    if (clamped >= 2) {
      dom.birdFigure.setAttribute('transform', 'translate(150, 78) scale(1.16)');
      dom.birdHalo.setAttribute('opacity', '0.95');
    } else {
      dom.birdFigure.setAttribute('transform', 'translate(150, 86) scale(1)');
      dom.birdHalo.setAttribute('opacity', '0.25');
    }

    if (clamped >= 3) {
      dom.dragonArms.setAttribute('transform', 'translate(150, 222) rotate(-13)');
      dom.simMarble?.setAttribute('opacity', '1');
      dom.simMarble?.setAttribute('transform', clamped === 3 ? 'translate(0, 95)' : 'translate(0, 225)');
    } else {
      dom.dragonArms.setAttribute('transform', 'translate(150, 222) rotate(0)');
      dom.simMarble?.setAttribute('opacity', '0');
      dom.simMarble?.setAttribute('transform', 'translate(0, 0)');
    }

    dom.scribeStylus.setAttribute('transform', clamped >= 4 ? 'translate(8, 12) rotate(-34)' : 'translate(8, 12) rotate(0)');

    if (clamped === 5) {
      dom.mahoutFigure.setAttribute('transform', 'translate(84, 446) rotate(-14)');
      dom.simGongWave?.setAttribute('opacity', '1');
      if (!opts.silent) playMechanicalSound('gong');
    } else if (clamped === 0) {
      dom.mahoutFigure.setAttribute('transform', 'translate(84, 446) rotate(0)');
      dom.simGongWave?.setAttribute('opacity', '0');
      if (!opts.silent) playMechanicalSound('water');
    } else {
      dom.mahoutFigure.setAttribute('transform', 'translate(84, 446) rotate(0)');
      dom.simGongWave?.setAttribute('opacity', '0');
      if (!opts.silent) playMechanicalSound('gear');
    }
  }

  function startMechSim() {
    setScienceTab('mech');
    if (uiState.mechSim.timerId) {
      window.clearInterval(uiState.mechSim.timerId);
      uiState.mechSim.timerId = null;
    }
    if (dom.mechSimAutoBtn) dom.mechSimAutoBtn.textContent = '▶ Otomatik';
    applyMechSimStep(0);
  }

  function toggleMechSimAuto() {
    if (uiState.mechSim.timerId) {
      window.clearInterval(uiState.mechSim.timerId);
      uiState.mechSim.timerId = null;
      if (dom.mechSimAutoBtn) dom.mechSimAutoBtn.textContent = '▶ Otomatik';
      return;
    }
    if (uiState.mechSim.step >= MECH_SIM_STEPS.length - 1) applyMechSimStep(0);
    if (dom.mechSimAutoBtn) dom.mechSimAutoBtn.textContent = '⏸ Durdur';
    uiState.mechSim.timerId = window.setInterval(() => {
      if (uiState.mechSim.step >= MECH_SIM_STEPS.length - 1) {
        window.clearInterval(uiState.mechSim.timerId);
        uiState.mechSim.timerId = null;
        if (dom.mechSimAutoBtn) dom.mechSimAutoBtn.textContent = '▶ Tekrar';
        return;
      }
      applyMechSimStep(uiState.mechSim.step + 1);
    }, 1850);
  }

  /* ==========================================================================
     ETKİLEŞİMLİ TARCEHAR HİDROSTATİK DENEYİ (#/incele → Mühendislik Sekmesi)
     Arşimet Kaldırma Kuvveti + Torricelli Delik Akışı Fizik Laboratuvarı
     ========================================================================== */
  function formatTrDecimal(value, decimals = 1) {
    const num = Number(value);
    if (!Number.isFinite(num)) return (0).toFixed(decimals).replace('.', ',');
    const factor = Math.pow(10, decimals);
    const rounded = Math.round(num * factor) / factor;
    const safe = Object.is(rounded, -0) || Math.abs(rounded) < (0.5 / factor) ? 0 : rounded;
    const absStr = Math.abs(safe).toFixed(decimals).replace('.', ',');
    return safe < 0 ? `−${absStr}` : absStr;
  }

  function formatSignedTr(value, decimals = 1) {
    const num = Number(value);
    if (!Number.isFinite(num)) return (0).toFixed(decimals).replace('.', ',');
    const factor = Math.pow(10, decimals);
    const rounded = Math.round(num * factor) / factor;
    if (Math.abs(rounded) < (0.5 / factor)) {
      return (0).toFixed(decimals).replace('.', ',');
    }
    const absStr = Math.abs(rounded).toFixed(decimals).replace('.', ',');
    return rounded > 0 ? `+${absStr}` : `−${absStr}`;
  }

  function computeHydroExperiment(rawDiameter, rawMass) {
    const numD = Number(rawDiameter);
    const numM = Number(rawMass);
    const d = Math.max(
      HYDRO_LAB_DEFAULTS.minDiameter,
      Math.min(HYDRO_LAB_DEFAULTS.maxDiameter, Number.isFinite(numD) ? numD : HYDRO_LAB_DEFAULTS.diameterMm)
    );
    const m = Math.max(
      HYDRO_LAB_DEFAULTS.minMass,
      Math.min(HYDRO_LAB_DEFAULTS.maxMass, Number.isFinite(numM) ? numM : HYDRO_LAB_DEFAULTS.massG)
    );

    const {
      diameterMm: d0,
      massG: m0,
      volumeMl: vMax,
      waterDensityGPerCm3: rho,
      targetPeriodMin: t0
    } = HYDRO_LAB_DEFAULTS;
    const fullMassG = vMax * rho;
    const areaFactor = (d0 / d) * (d0 / d);
    const fillRatio = (fullMassG - m) / (fullMassG - m0);
    const headFactor = Math.sqrt(m0 / m);
    const periodMin = t0 * areaFactor * fillRatio * headFactor;
    const deltaMin = periodMin - t0;
    const displayedPeriodMin = Math.round(periodMin * 10) / 10;
    const displayedDeltaMin = Math.round((displayedPeriodMin - t0) * 10) / 10;
    const dailyCycles = 1440 / periodMin;
    const hourlyDriftMin = 60 * ((t0 / periodMin) - 1);
    const initialDraftRatio = m / fullMassG;
    const headRatio = Math.sqrt(m / m0);

    let status = 'calibrated';
    if (Math.abs(deltaMin) >= HYDRO_LAB_DEFAULTS.calToleranceMin) {
      status = deltaMin < 0 ? 'fast' : 'slow';
    }

    return {
      diameterMm: d,
      massG: m,
      periodMin,
      deltaMin,
      displayedPeriodMin,
      displayedDeltaMin,
      dailyCycles,
      hourlyDriftMin,
      initialDraftRatio,
      headRatio,
      status
    };
  }

  function buildHydroVerdict(res) {
    const dStr = `${formatTrDecimal(res.diameterMm, 1)} mm`;
    const mStr = `${Math.round(res.massG)} g`;
    const tStr = `${formatTrDecimal(res.displayedPeriodMin, 1)} dk`;
    const cyclesStr = formatTrDecimal(res.dailyCycles, 1);
    const dChanged = Math.abs(res.diameterMm - HYDRO_LAB_DEFAULTS.diameterMm) >= 0.05;
    const mChanged = Math.abs(res.massG - HYDRO_LAB_DEFAULTS.massG) >= 1;

    if (res.status === 'calibrated') {
      if (!dChanged && !mChanged) {
        return `Tam kalibrasyon: ${dStr} delik ve ${mStr} bakır kâse dengede. Kâse tam ${tStr}'da batar; Fil Saati günde 48 kez gong çalar.`;
      }
      if (Math.abs(res.displayedDeltaMin) < 0.05) {
        return `Alternatif kalibrasyon yakalandı! Delik çapı (${dStr}) ile kâse ağırlığı (${mStr}) birbirini dengeledi; batma süresi yeniden tam ${tStr} oldu.`;
      }
      return `Dengeli kalibrasyon yakalandı! Delik çapı (${dStr}) ile kâse ağırlığı (${mStr}) birbirini büyük ölçüde dengeledi; batma süresi 30 dk'ya çok yaklaştı (${tStr}).`;
    }

    const paceText = res.status === 'fast'
      ? (res.periodMin < 14 ? 'saat çok hızlı (ileri) gider' : 'saat hızlı (ileri) gider')
      : (res.periodMin > 60 ? 'saat çok yavaş (geri) gider' : 'saat yavaş (geri) gider');

    const dFaster = res.diameterMm > HYDRO_LAB_DEFAULTS.diameterMm;
    const mFaster = res.massG > HYDRO_LAB_DEFAULTS.massG;
    let lead = '';

    if (dChanged && !mChanged) {
      lead = dFaster
        ? `Delik çapı ${dStr}'ye büyüdüğü için su giriş alanı genişledi`
        : `Delik çapı ${dStr}'ye küçüldüğü için su giriş debisi azaldı`;
    } else if (!dChanged && mChanged) {
      lead = mFaster
        ? `Kâse ağırlığı ${mStr}'a çıktığı için su içinde daha derinde yüzüp daha çabuk doldu`
        : `Kâse ağırlığı ${mStr}'a düştüğü için daha yukarıda yüzüp daha geç doldu`;
    } else if (dChanged && mChanged) {
      if (dFaster === mFaster) {
        lead = dFaster
          ? `Delik çapı ${dStr}'ye büyüyüp kâse ağırlığı da ${mStr}'a çıktığı için iki hızlandırıcı etki birleşti`
          : `Delik çapı ${dStr}'ye küçülüp kâse ağırlığı da ${mStr}'a düştüğü için iki yavaşlatıcı etki birleşti`;
      } else {
        const netFaster = res.deltaMin < 0;
        const dNote = dFaster
          ? `Delik çapı ${dStr}'ye büyüdü (hızlandırır)`
          : `Delik çapı ${dStr}'ye küçüldü (yavaşlatır)`;
        const mNote = mFaster
          ? `kâse ${mStr}'a ağırlaştı (hızlandırır)`
          : `kâse ${mStr}'a hafifledi (yavaşlatır)`;
        const dominant = dFaster === netFaster
          ? 'delik alanının karesel (d²) etkisi baskın geldi'
          : 'kâse ağırlığı etkisi baskın geldi';
        lead = `${dNote}, ${mNote}; ${dominant}`;
      }
    } else {
      lead = `Mevcut ayarlarda (${dStr}, ${mStr})`;
    }

    return `${lead} → kâse 30 dk yerine ${tStr}'da batar; ${paceText} (24 saatte ${cyclesStr} gong).`;
  }

  function formatHydroDrift(res) {
    if (Math.abs(res.hourlyDriftMin) < 0.25) {
      return 'Tam Zamanında';
    }
    const absDrift = Math.abs(res.hourlyDriftMin);
    const dec = absDrift >= 10 ? 0 : 1;
    const valStr = formatTrDecimal(absDrift, dec);
    return res.hourlyDriftMin > 0
      ? `+${valStr} dk/sa ileri`
      : `−${valStr} dk/sa geri`;
  }

  function isHydroLabVisible() {
    if (!dom.hydroLab || !dom.appShell || !dom.postGameCard) return false;
    if (document.hidden) return false;
    if (dom.appShell.classList.contains('is-hidden')) return false;
    if (dom.postGameCard.classList.contains('is-hidden')) return false;
    if (dom.settingsModal?.classList.contains('is-open')) return false;
    if (dom.howToModal?.classList.contains('is-open')) return false;
    if (dom.phoneQrModal?.classList.contains('is-open')) return false;
    if (dom.achievementsModal?.classList.contains('is-open')) return false;
    if (dom.certificateModal?.classList.contains('is-open')) return false;
    if (!dom.victoryModal?.classList.contains('is-hidden')) return false;
    return uiState.scienceTab === 'math';
  }

  function updateHydroPlayBtnUI() {
    if (!dom.hydroPlayBtn) return;
    const running = !uiState.hydroLab.userPaused;
    dom.hydroPlayBtn.textContent = running ? '⏸ Duraklat' : '▶ Oynat';
    dom.hydroPlayBtn.setAttribute('aria-pressed', running ? 'true' : 'false');
  }

  function renderHydroTankFrame(res, progress) {
    if (!dom.hydroSvgBowl) return;
    const WATER_SURFACE_Y = 46;
    const BOWL_HEIGHT = 32;
    const SINK_FLOOR_RIM_Y = 104;
    const draftRatio = res.initialDraftRatio;
    const startRimY = WATER_SURFACE_Y - BOWL_HEIGHT * (1 - draftRatio);
    const maxPreSinkFillH = BOWL_HEIGHT * (1 - draftRatio);
    const holeNorm = (res.diameterMm - HYDRO_LAB_DEFAULTS.minDiameter)
      / (HYDRO_LAB_DEFAULTS.maxDiameter - HYDRO_LAB_DEFAULTS.minDiameter);
    const holeW = 3 + holeNorm * 12;

    let bowlRimY = startRimY;
    let innerFillH = 0;
    let jetOpacity = 0;
    let jetHeight = 7;
    let pulseOpacity = 0;
    let clockText = '';

    if (progress < 1) {
      const p = Math.max(0, progress);
      bowlRimY = startRimY + p * (WATER_SURFACE_Y - startRimY);
      innerFillH = p * maxPreSinkFillH;
      const pulseWave = Math.sin(p * Math.PI * 10);
      jetHeight = Math.max(4.5, Math.min(13, (6.5 + 1.4 * pulseWave) * res.headRatio));
      jetOpacity = 0.36 + 0.24 * Math.abs(pulseWave);
      clockText = `${formatTrDecimal(p * res.periodMin, 1)} / ${formatTrDecimal(res.displayedPeriodMin, 1)} dk`;
    } else if (progress < 1.18) {
      const sub = (progress - 1) / 0.18;
      const easeIn = sub * sub;
      bowlRimY = WATER_SURFACE_Y + easeIn * (SINK_FLOOR_RIM_Y - WATER_SURFACE_Y);
      innerFillH = maxPreSinkFillH + easeIn * (30 - maxPreSinkFillH);
      pulseOpacity = sub > 0.5 ? Math.sin(((sub - 0.5) / 0.5) * Math.PI) : 0;
      clockText = `Battı! (${formatTrDecimal(res.displayedPeriodMin, 1)} dk)`;
    } else {
      const ret = Math.min(1, (progress - 1.18) / 0.16);
      const easeOut = 1 - Math.pow(1 - ret, 2);
      bowlRimY = SINK_FLOOR_RIM_Y - easeOut * (SINK_FLOOR_RIM_Y - startRimY);
      innerFillH = Math.max(0, 30 * (1 - ret * 1.45));
      clockText = 'Karşı ağırlık kaldırıyor...';
    }

    const innerWaterY = 31 - innerFillH;
    dom.hydroSvgBowl.setAttribute('transform', `translate(110, ${bowlRimY.toFixed(2)})`);
    if (dom.hydroSvgRope) {
      dom.hydroSvgRope.setAttribute('y2', Math.max(16, bowlRimY).toFixed(2));
    }
    if (dom.hydroSvgHole) {
      dom.hydroSvgHole.setAttribute('x', (-holeW / 2).toFixed(2));
      dom.hydroSvgHole.setAttribute('width', holeW.toFixed(2));
    }
    if (dom.hydroSvgInnerWater) {
      dom.hydroSvgInnerWater.setAttribute('y', innerWaterY.toFixed(2));
      dom.hydroSvgInnerWater.setAttribute('height', Math.max(0, innerFillH).toFixed(2));
    }
    if (dom.hydroSvgJet) {
      const halfBase = Math.max(1.3, holeW * 0.36);
      const halfMid = halfBase * 1.35;
      const tipY = 31 - jetHeight;
      const midY = 31 - jetHeight * 0.62;
      dom.hydroSvgJet.setAttribute(
        'd',
        `M${(-halfBase).toFixed(2)},31 Q${(-halfMid).toFixed(2)},${midY.toFixed(2)} 0,${tipY.toFixed(2)} Q${halfMid.toFixed(2)},${midY.toFixed(2)} ${halfBase.toFixed(2)},31 Z`
      );
      dom.hydroSvgJet.setAttribute('opacity', jetOpacity.toFixed(2));
    }
    if (dom.hydroSvgSinkPulse) {
      dom.hydroSvgSinkPulse.setAttribute('opacity', pulseOpacity.toFixed(2));
    }
    if (dom.hydroSimClock && uiState.hydroLab.lastClockText !== clockText) {
      uiState.hydroLab.lastClockText = clockText;
      dom.hydroSimClock.textContent = clockText;
    }
    // Mühendislik sekmesi aktifken soldaki büyük Fil Saati tarcehar kâsesi ve gong dalgasını eşgüdümlü oynat
    if (uiState.scienceTab === 'math' && dom.tarceharBowl) {
      const normalizedSink = Math.max(0, Math.min(1, (bowlRimY - 22) / (SINK_FLOOR_RIM_Y - 22)));
      const mainBowlY = 474 + normalizedSink * 18;
      dom.tarceharBowl.setAttribute('transform', `translate(152, ${mainBowlY.toFixed(1)})`);
      if (dom.simGongWave) {
        dom.simGongWave.setAttribute('opacity', pulseOpacity.toFixed(2));
      }
    }
  }

  function updateHydroLabUI() {
    if (!dom.hydroLab) return;
    const res = computeHydroExperiment(uiState.hydroLab.diameterMm, uiState.hydroLab.massG);
    const toneClass = `is-${res.status}`;
    const dStr = `${formatTrDecimal(res.diameterMm, 1)} mm`;
    const mStr = `${Math.round(res.massG)} g`;
    const tStr = `${formatTrDecimal(res.displayedPeriodMin, 1)} dk`;
    const cyclesStr = formatTrDecimal(res.dailyCycles, 1);

    if (dom.hydroDiameterRange) {
      dom.hydroDiameterRange.value = res.diameterMm.toFixed(1);
      dom.hydroDiameterRange.setAttribute('aria-valuetext', `${formatTrDecimal(res.diameterMm, 1)} milimetre`);
    }
    if (dom.hydroDiameterOut) dom.hydroDiameterOut.textContent = dStr;
    if (dom.hydroMassRange) {
      dom.hydroMassRange.value = String(Math.round(res.massG));
      dom.hydroMassRange.setAttribute('aria-valuetext', `${Math.round(res.massG)} gram`);
    }
    if (dom.hydroMassOut) dom.hydroMassOut.textContent = mStr;

    if (dom.hydroStatusBadge) {
      dom.hydroStatusBadge.className = `hydro-status-pill ${toneClass}`;
      dom.hydroStatusBadge.textContent = res.status === 'calibrated'
        ? (Math.abs(res.displayedDeltaMin) < 0.05 ? '✦ Tam Kalibreli' : '✦ Kalibreli (±0,1 dk)')
        : res.status === 'fast'
          ? '▲ Saat Hızlı Gider'
          : '▼ Saat Yavaş Gider';
    }

    if (dom.hydroPeriodValue) {
      dom.hydroPeriodValue.className = `hydro-period-value ${toneClass}`;
      dom.hydroPeriodValue.textContent = tStr;
    }

    if (dom.hydroDeltaPill) {
      dom.hydroDeltaPill.className = `hydro-delta-pill ${toneClass}`;
      dom.hydroDeltaPill.textContent = `${formatSignedTr(res.displayedDeltaMin, 1)} dk sapma`;
    }

    if (dom.hydroRulerNeedle) {
      // 30 dk merkezli logaritmik cetvel: ~4,6 dk -> %0, 30 dk -> %50, ~195 dk -> %100
      const ratioLog = Math.log(res.periodMin / HYDRO_LAB_DEFAULTS.targetPeriodMin) / Math.log(6.5);
      const pct = Math.max(3, Math.min(97, 50 + ratioLog * 50));
      dom.hydroRulerNeedle.style.left = `${pct.toFixed(2)}%`;
      dom.hydroRulerNeedle.className = `hydro-ruler-needle ${toneClass}`;
    }

    if (dom.hydroDailyCycles) dom.hydroDailyCycles.textContent = `${cyclesStr} gong`;
    if (dom.hydroDriftValue) dom.hydroDriftValue.textContent = formatHydroDrift(res);
    if (dom.hydroVerdictText) {
      dom.hydroVerdictText.className = `hydro-verdict-text ${toneClass}`;
      dom.hydroVerdictText.textContent = buildHydroVerdict(res);
    }

    if (dom.hydroVarIndepVal) dom.hydroVarIndepVal.textContent = `d = ${dStr} · m = ${mStr}`;
    if (dom.hydroVarDepVal) dom.hydroVarDepVal.textContent = `T = ${tStr} · ${cyclesStr} gong/gün`;

    document.querySelectorAll('[data-hydro-d]').forEach((btn) => {
      const pd = Number(btn.dataset.hydroD);
      const pm = Number(btn.dataset.hydroM);
      const match = Math.abs(pd - res.diameterMm) < 0.05 && Math.abs(pm - res.massG) < 1;
      btn.classList.toggle('is-selected', match);
      btn.setAttribute('aria-pressed', match ? 'true' : 'false');
    });

    updateHydroPlayBtnUI();
    renderHydroTankFrame(res, uiState.hydroLab.progress);
  }

  function stopHydroAnim() {
    if (uiState.hydroLab.rafId) {
      window.cancelAnimationFrame(uiState.hydroLab.rafId);
      uiState.hydroLab.rafId = null;
    }
    uiState.hydroLab.lastFrameTs = 0;
  }

  function hydroAnimFrame(ts) {
    uiState.hydroLab.rafId = null;
    if (!isHydroLabVisible() || uiState.hydroLab.userPaused) {
      uiState.hydroLab.lastFrameTs = 0;
      return;
    }
    if (!uiState.hydroLab.lastFrameTs) uiState.hydroLab.lastFrameTs = ts;
    const dtSec = Math.min(0.1, Math.max(0, (ts - uiState.hydroLab.lastFrameTs) / 1000));
    uiState.hydroLab.lastFrameTs = ts;

    const res = computeHydroExperiment(uiState.hydroLab.diameterMm, uiState.hydroLab.massG);
    if (uiState.hydroLab.progress < 1) {
      uiState.hydroLab.progress += (dtSec * HYDRO_LAB_DEFAULTS.simSpeedMinPerSec) / res.periodMin;
    } else {
      uiState.hydroLab.progress += dtSec * 0.34;
    }
    if (uiState.hydroLab.progress >= 1.34) {
      uiState.hydroLab.progress = 0;
    }
    renderHydroTankFrame(res, uiState.hydroLab.progress);
    uiState.hydroLab.rafId = window.requestAnimationFrame(hydroAnimFrame);
  }

  function syncHydroAnimLifecycle() {
    if (isHydroLabVisible() && !uiState.hydroLab.userPaused) {
      if (!uiState.hydroLab.rafId) {
        uiState.hydroLab.lastFrameTs = 0;
        uiState.hydroLab.rafId = window.requestAnimationFrame(hydroAnimFrame);
      }
    } else {
      stopHydroAnim();
    }
  }

  function setHydroParams(diameterMm, massG, opts = {}) {
    const res = computeHydroExperiment(diameterMm, massG);
    uiState.hydroLab.diameterMm = res.diameterMm;
    uiState.hydroLab.massG = res.massG;
    if (opts.resetProgress) {
      uiState.hydroLab.progress = uiState.hydroLab.userPaused ? 0.42 : 0;
      uiState.hydroLab.lastClockText = '';
    }
    updateHydroLabUI();
    syncHydroAnimLifecycle();
  }

  function resetHydroLab(opts = {}) {
    const prefersReduced = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    uiState.hydroLab.diameterMm = HYDRO_LAB_DEFAULTS.diameterMm;
    uiState.hydroLab.massG = HYDRO_LAB_DEFAULTS.massG;
    if (opts.silent) {
      uiState.hydroLab.userPaused = prefersReduced;
    }
    uiState.hydroLab.progress = uiState.hydroLab.userPaused ? 0.42 : 0;
    uiState.hydroLab.lastClockText = '';
    updateHydroLabUI();
    syncHydroAnimLifecycle();
  }

  // Cezeri'nin Mührü (6 Başarım / Rozet) & Fuar Standı Canlı Sayacı
  function isHumanActor(oyuncu) {
    if (uiState.mode === 'sim') return false;
    if (uiState.mode === 'bot' && oyuncu === 'B') return false;
    if (uiState.mode === 'online' && uiState.online.role && oyuncu !== uiState.online.role) return false;
    return true;
  }

  function loadAchievements() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        const validIds = new Set(ACHIEVEMENTS_CATALOG.map((b) => b.id));
        uiState.achievements.unlocked = Array.isArray(raw.unlocked)
          ? [...new Set(raw.unlocked.filter((id) => validIds.has(id)))]
          : [];
        uiState.achievements.cezeriCorrectIds = Array.isArray(raw.cezeriCorrectIds)
          ? [...new Set(raw.cezeriCorrectIds.filter((id) => typeof id === 'string'))]
          : [];
      }
    } catch (_) {}
    renderAchievementsUI();
  }

  function saveAchievements() {
    try {
      window.localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(uiState.achievements));
    } catch (_) {}
  }

  function showAchievementToast(badge) {
    if (!dom.achievementToast || !badge) return;
    if (uiState.achievementToastTimer) window.clearTimeout(uiState.achievementToastTimer);
    dom.achievementToast.innerHTML = `
      <span class="achievement-toast-icon" aria-hidden="true">${escapeHtml(badge.icon)}</span>
      <div class="achievement-toast-copy">
        <small>CEZERİ'NİN MÜHRÜ AÇILDI</small>
        <strong>${escapeHtml(badge.title)}</strong>
      </div>
    `;
    dom.achievementToast.classList.remove('is-hidden');
    uiState.achievementToastTimer = window.setTimeout(() => {
      dom.achievementToast?.classList.add('is-hidden');
      uiState.achievementToastTimer = null;
    }, 3500);
  }

  function unlockAchievement(id) {
    const badge = ACHIEVEMENTS_CATALOG.find((b) => b.id === id);
    if (!badge || uiState.achievements.unlocked.includes(id)) return;
    uiState.achievements.unlocked.push(id);
    saveAchievements();
    renderAchievementsUI();
    showAchievementToast(badge);
  }

  function recordCorrectForAchievements(q) {
    unlockAchievement('first_gear');
    if (q && q.id && getCategoryGroup(q) === 'cezeri') {
      if (!uiState.achievements.cezeriCorrectIds.includes(q.id)) {
        uiState.achievements.cezeriCorrectIds.push(q.id);
        saveAchievements();
      }
      if (uiState.achievements.cezeriCorrectIds.length >= 5) {
        unlockAchievement('cezeri_scholar');
      }
    }
  }

  function renderAchievementsUI() {
    const count = uiState.achievements.unlocked.length;
    const total = ACHIEVEMENTS_CATALOG.length;
    if (dom.homeBadgesCount) dom.homeBadgesCount.textContent = `${count}/${total}`;
    if (dom.achievementsProgressTag) dom.achievementsProgressTag.textContent = `${count} / ${total}`;
    if (!dom.achievementsGrid) return;

    const badgeFrag = document.createDocumentFragment();
    ACHIEVEMENTS_CATALOG.forEach((badge) => {
      const unlocked = uiState.achievements.unlocked.includes(badge.id);
      const card = document.createElement('div');
      card.className = `badge-card${unlocked ? ' is-unlocked' : ''}`;
      let statusText = unlocked ? '✦ Kazanıldı' : '🔒 Kilitli';
      if (!unlocked && badge.id === 'cezeri_scholar') {
        statusText = `🔒 İlerleme: ${Math.min(5, uiState.achievements.cezeriCorrectIds.length)}/5`;
      }
      card.innerHTML = `
        <span class="badge-seal" aria-hidden="true">${escapeHtml(badge.icon)}</span>
        <div class="badge-copy">
          <strong>${escapeHtml(badge.title)}</strong>
          <span>${escapeHtml(badge.desc)}</span>
          <span class="badge-status-tag">${statusText}</span>
        </div>
      `;
      badgeFrag.appendChild(card);
    });
    dom.achievementsGrid.replaceChildren(badgeFrag);
  }

  function openAchievementsModal() {
    if (!dom.achievementsModal) return;
    if (!dom.achievementsModal.classList.contains('is-open')) captureModalTrigger();
    stopHydroAnim();
    stopSpeechNarration();
    renderAchievementsUI();
    const panel = dom.achievementsModal.querySelector('.settings-panel');
    if (panel) panel.scrollTop = 0;
    dom.achievementsModal.classList.add('is-open');
    dom.achievementsModal.setAttribute('aria-hidden', 'false');
    window.setTimeout(() => {
      if (dom.achievementsModal.classList.contains('is-open')) dom.closeAchievementsXBtn?.focus();
    }, 30);
  }

  function closeAchievementsModal() {
    if (!dom.achievementsModal) return;
    const wasOpen = dom.achievementsModal.classList.contains('is-open');
    dom.achievementsModal.classList.remove('is-open');
    dom.achievementsModal.setAttribute('aria-hidden', 'true');
    syncHydroAnimLifecycle();
    if (wasOpen) restoreModalFocus();
  }

  function loadFairStats() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(FAIR_STATS_STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        uiState.fairStats.totalGames = Math.max(0, Number(raw.totalGames) || 0);
        uiState.fairStats.totalAnswered = Math.max(0, Number(raw.totalAnswered) || 0);
        uiState.fairStats.totalCorrect = Math.max(0, Number(raw.totalCorrect) || 0);
      }
    } catch (_) {}
    renderFairStats();
  }

  function saveFairStats() {
    try {
      window.localStorage.setItem(FAIR_STATS_STORAGE_KEY, JSON.stringify(uiState.fairStats));
    } catch (_) {}
  }

  function recordFairAnswer(isCorrect) {
    uiState.fairStats.totalAnswered += 1;
    if (isCorrect) uiState.fairStats.totalCorrect += 1;
    saveFairStats();
    renderFairStats();
  }

  function recordFairGameComplete() {
    uiState.fairStats.totalGames += 1;
    saveFairStats();
    renderFairStats();
  }

  function renderFairStats() {
    if (!dom.fairStatsLine) return;
    const { totalGames, totalAnswered, totalCorrect } = uiState.fairStats;
    const rate = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
    dom.fairStatsLine.textContent = `Fuar Sayacı: ${totalGames} Oyun · ${totalAnswered} Soru · %${rate} Başarı`;
  }

  // "Günün Ustaları" Liderlik Tablosu
  function normalizeLeaderboardNameKey(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR');
  }

  function loadLeaderboard() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(LEADERBOARD_STORAGE_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      const valid = raw
        .filter((e) => e && typeof e.name === 'string' && Number.isFinite(Number(e.elapsedMs)) && Number(e.elapsedMs) > 0)
        .map((e) => ({
          name: e.name.trim().replace(/\s+/g, ' ').slice(0, 22),
          elapsedMs: Number(e.elapsedMs),
          durationSec: Number(e.durationSec) || 90,
          variant: e.variant === 'fault' ? 'fault' : 'classic'
        }))
        .filter((e) => e.name.length > 0);

      // Daha önce kaydolmuş tekrar eden adları en hızlı süre kalacak şekilde temizle
      valid.sort((a, b) => a.elapsedMs - b.elapsedMs);
      const seen = new Set();
      const unique = [];
      for (const entry of valid) {
        const key = normalizeLeaderboardNameKey(entry.name);
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(entry);
      }
      const top5 = unique.slice(0, 5);
      if (top5.length !== raw.length) {
        try { window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(top5)); } catch (_) {}
      }
      return top5;
    } catch (_) {
      return [];
    }
  }

  function saveLeaderboardEntry(name, elapsedMs, durationSec, variant = 'classic') {
    const cleanName = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 22);
    if (!cleanName) {
      return { ok: false, reason: 'empty', message: '✕ Lütfen bir ad veya rumuz girin.' };
    }
    const list = loadLeaderboard();
    const targetKey = normalizeLeaderboardNameKey(cleanName);
    if (list.some((e) => normalizeLeaderboardNameKey(e.name) === targetKey)) {
      return {
        ok: false,
        reason: 'duplicate',
        message: '✕ Bu ad listede zaten mevcut, lütfen farklı bir ad veya rumuz seçin.'
      };
    }
    list.push({
      name: cleanName,
      elapsedMs: Math.max(1000, Number(elapsedMs) || 1000),
      durationSec,
      variant: variant === 'fault' ? 'fault' : 'classic'
    });
    list.sort((a, b) => a.elapsedMs - b.elapsedMs);
    const top5 = list.slice(0, 5);
    const rank = top5.findIndex((e) => normalizeLeaderboardNameKey(e.name) === targetKey) + 1;
    if (rank > 0) {
      try { window.localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(top5)); } catch (_) {}
      renderHomeLeaderboard();
    }
    return { ok: true, list: top5, rank, cutoffMs: top5[4]?.elapsedMs || 0 };
  }

  function renderHomeLeaderboard() {
    if (!dom.homeLeaderboardBox || !dom.homeLeaderboardList) return;
    const list = loadLeaderboard();
    dom.homeLeaderboardBox.classList.toggle('is-hidden', list.length === 0);
    if (list.length === 0) return;

    const lbFrag = document.createDocumentFragment();
    list.forEach((entry, idx) => {
      const li = document.createElement('li');
      const faultMark = entry.variant === 'fault' ? ' <span title="Arıza Modu (Bozulan Saat)">⚠</span>' : '';
      li.innerHTML = `
        <span class="leaderboard-rank">#${idx + 1}</span>
        <span class="leaderboard-name">${escapeHtml(entry.name)}${faultMark}</span>
        <span class="leaderboard-time">${formatTimeMs(entry.elapsedMs)}</span>
      `;
      lbFrag.appendChild(li);
    });
    dom.homeLeaderboardList.replaceChildren(lbFrag);
  }

  function clearLeaderboard() {
    try {
      window.localStorage.removeItem(LEADERBOARD_STORAGE_KEY);
      window.localStorage.removeItem(FAIR_STATS_STORAGE_KEY);
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('cezeri_filsaati_solo_best_')) {
          window.localStorage.removeItem(k);
        }
      }
    } catch (_) {}
    invalidateSoloBestCache();
    uiState.fairStats = { totalGames: 0, totalAnswered: 0, totalCorrect: 0 };
    renderHomeLeaderboard();
    renderFairStats();
    updateSoloTimerUI(true);
  }

  function openClearLeaderboardConfirm() {
    if (!dom.clearLbConfirmBox) return;
    const needsPin = uiState.settings.kioskMode === true;
    if (dom.clearLbConfirmText) {
      dom.clearLbConfirmText.textContent = needsPin
        ? 'Fuar Modu koruması: Listeyi sıfırlamak için yetkili kodunu (1206) girin.'
        : 'Günün Ustaları listesini tamamen sıfırlamak istediğinize emin misiniz?';
    }
    if (dom.clearLbPinInput) {
      dom.clearLbPinInput.value = '';
      dom.clearLbPinInput.classList.toggle('is-hidden', !needsPin);
    }
    if (dom.clearLbErrorText) {
      dom.clearLbErrorText.textContent = '';
      dom.clearLbErrorText.classList.add('is-hidden');
    }
    dom.clearLbConfirmBox.classList.remove('is-hidden');
    dom.clearLbConfirmBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (needsPin) {
      window.setTimeout(() => {
        if (dom.settingsModal.classList.contains('is-open') && !dom.clearLbConfirmBox.classList.contains('is-hidden')) {
          dom.clearLbPinInput?.focus();
        }
      }, 20);
    }
  }

  function closeClearLeaderboardConfirm() {
    dom.clearLbConfirmBox?.classList.add('is-hidden');
    if (dom.clearLbPinInput) dom.clearLbPinInput.value = '';
    if (dom.clearLbErrorText) {
      dom.clearLbErrorText.textContent = '';
      dom.clearLbErrorText.classList.add('is-hidden');
    }
  }

  function confirmClearLeaderboard() {
    if (uiState.settings.kioskMode === true) {
      const entered = String(dom.clearLbPinInput?.value || '').trim();
      if (entered !== KIOSK_ADMIN_PIN) {
        if (dom.clearLbErrorText) {
          dom.clearLbErrorText.textContent = 'Hatalı kod! Fuar yetkili kodu: 1206';
          dom.clearLbErrorText.classList.remove('is-hidden');
          dom.clearLbErrorText.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
        playMechanicalSound('wrong');
        return;
      }
    }
    clearLeaderboard();
    closeClearLeaderboardConfirm();
    playMechanicalSound('unlock');
    flashButtonLabel(dom.clearLeaderboardBtn, 'Sıfırlandı ✓', 'Listeyi Sıfırla', 1300);
  }

  // Fuar / Kiosk Modu (45 sn hareketsizlikte Ana Menüye dönüş)
  function stopKioskWatcher() {
    if (uiState.kiosk.timerId) {
      window.clearInterval(uiState.kiosk.timerId);
      uiState.kiosk.timerId = null;
    }
    uiState.kiosk.idleSec = 0;
    if (uiState.kiosk.toastVisible) {
      dom.kioskToast?.classList.add('is-hidden');
      uiState.kiosk.toastVisible = false;
    }
  }

  function resetKioskIdle() {
    uiState.kiosk.idleSec = 0;
    if (uiState.kiosk.toastVisible) {
      dom.kioskToast?.classList.add('is-hidden');
      uiState.kiosk.toastVisible = false;
    }
  }

  function startKioskWatcher() {
    if (uiState.kiosk.timerId) return;
    uiState.kiosk.idleSec = 0;
    uiState.kiosk.timerId = window.setInterval(() => {
      if (!uiState.settings.kioskMode) { stopKioskWatcher(); return; }
      const onHomeView = dom.startScreen.classList.contains('is-visible')
        && dom.startHomeView.classList.contains('is-active-view')
        && !dom.settingsModal.classList.contains('is-open')
        && !(dom.howToModal && dom.howToModal.classList.contains('is-open'))
        && !(dom.phoneQrModal && dom.phoneQrModal.classList.contains('is-open'))
        && !(dom.achievementsModal && dom.achievementsModal.classList.contains('is-open'))
        && !(dom.certificateModal && dom.certificateModal.classList.contains('is-open'));
      if (onHomeView) {
        resetKioskIdle();
        return;
      }
      // Ziyaretçi soruyu sesli dinlerken Fuar geri sayımı yarıda kesmesin (üst sınır: 90 sn)
      const speechInProgress = uiState.speechActive
        && uiState.speechStartedAt > 0
        && (Date.now() - uiState.speechStartedAt) < 90000
        && typeof window !== 'undefined'
        && Boolean(window.speechSynthesis)
        && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
      if (speechInProgress) return;
      uiState.kiosk.idleSec += 1;
      const remaining = KIOSK_TIMEOUT_SEC - uiState.kiosk.idleSec;
      if (remaining <= 10 && remaining > 0 && dom.kioskToast) {
        dom.kioskToast.textContent = `Fuar Modu · Ana menüye dönülüyor: ${remaining} sn`;
        if (!uiState.kiosk.toastVisible) {
          dom.kioskToast.classList.remove('is-hidden');
          uiState.kiosk.toastVisible = true;
        }
      }
      if (remaining <= 0) {
        resetKioskIdle();
        stopSoloTimer();
        stopHydroAnim();
        uiState.bot.pausedBySettings = false;
        uiState.filters = { diff: 'all', cat: 'all' };
        if (dom.filterAccordion) dom.filterAccordion.open = false;
        setSoloVariant('classic');
        closeSettingsModal();
        closeHowToModal();
        closePhoneQrModal();
        closeAchievementsModal();
        closeCertificateModal();
        showStartScreen('home');
      }
    }, 1000);
  }

  async function loadQuestions() {
    try {
      const response = await fetch('./questions.json?v=71', { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP');
      const data = await response.json();
      return Array.isArray(data) && data.length > 0 ? data : FALLBACK_QUESTIONS;
    } catch (_) {
      return FALLBACK_QUESTIONS;
    }
  }

  function bindEvents() {
    // Giriş Ekranı
    dom.startPlayBtn.addEventListener('click', () => { playMechanicalSound('unlock'); switchStartView('modes'); });
    dom.startInspectBtn?.addEventListener('click', () => { playMechanicalSound('unlock'); openInspectMode(); });
    dom.startHowToBtn?.addEventListener('click', openHowToModal);
    dom.closeHowToBtn?.addEventListener('click', closeHowToModal);
    dom.closeHowToXBtn?.addEventListener('click', closeHowToModal);
    dom.howToModal?.addEventListener('click', (e) => { if (e.target === dom.howToModal) closeHowToModal(); });
    dom.startPhoneQrBtn?.addEventListener('click', openPhoneQrModal);
    dom.startBadgesBtn?.addEventListener('click', openAchievementsModal);
    dom.closeAchievementsBtn?.addEventListener('click', closeAchievementsModal);
    dom.closeAchievementsXBtn?.addEventListener('click', closeAchievementsModal);
    dom.achievementsModal?.addEventListener('click', (e) => { if (e.target === dom.achievementsModal) closeAchievementsModal(); });
    dom.closePhoneQrBtn?.addEventListener('click', closePhoneQrModal);
    dom.closePhoneQrXBtn?.addEventListener('click', closePhoneQrModal);
    dom.phoneQrModal?.addEventListener('click', (e) => { if (e.target === dom.phoneQrModal) closePhoneQrModal(); });
    dom.phoneQrCopyBtn?.addEventListener('click', () => {
      copyTextSafely(getPhoneShareUrl()).then((ok) => {
        flashButtonLabel(dom.phoneQrCopyBtn, ok ? 'Kopyalandı ✓' : 'Kopyalanamadı', 'Linki Kopyala', 1300);
      });
    });
    dom.startSettingsBtn.addEventListener('click', openSettingsModal);
    dom.modeViewSettingsBtn.addEventListener('click', openSettingsModal);
    dom.headerSettingsBtn.addEventListener('click', openSettingsModal);
    dom.homeMenuBtn.addEventListener('click', () => showStartScreen('home'));
    dom.victoryHomeBtn.addEventListener('click', () => showStartScreen('home'));
    dom.exitSplitBtn.addEventListener('click', () => showStartScreen('home'));
    dom.backToHomeBtn.addEventListener('click', () => switchStartView('home'));
    dom.backToModesBtn.addEventListener('click', () => switchStartView('modes'));

    document.querySelectorAll('[data-pick-mode]').forEach((card) => {
      card.addEventListener('click', () => { playMechanicalSound('unlock'); launchModeFromStart(card.dataset.pickMode); });
    });

    document.querySelectorAll('[data-start-sec]').forEach((chip) => {
      chip.addEventListener('click', () => updateStartSoloTime(Number(chip.dataset.startSec)));
    });
    document.querySelectorAll('[data-solo-variant]').forEach((btn) => {
      btn.addEventListener('click', () => setSoloVariant(btn.dataset.soloVariant));
    });
    dom.startSoloRange.addEventListener('input', (e) => updateStartSoloTime(Number(e.target.value)));
    dom.startSoloLaunchBtn.addEventListener('click', () => {
      hideStartScreen();
      setMode('solo');
      startSoloRun();
    });

    // Ayarlar
    dom.closeSettingsBtn.addEventListener('click', closeSettingsModal);
    dom.closeSettingsXBtn.addEventListener('click', closeSettingsModal);
    dom.settingsModal.addEventListener('click', (e) => { if (e.target === dom.settingsModal) closeSettingsModal(); });

    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      btn.addEventListener('click', () => { uiState.settings.theme = btn.dataset.themeChoice; applySettings(); saveSettings(); });
    });
    document.querySelectorAll('[data-font-choice]').forEach((btn) => {
      btn.addEventListener('click', () => { uiState.settings.font = btn.dataset.fontChoice; applySettings(); saveSettings(); });
    });
    dom.settingsSoundToggle.addEventListener('change', (e) => {
      uiState.settings.soundEnabled = e.target.checked;
      applySettings();
      saveSettings();
      if (uiState.settings.soundEnabled) playMechanicalSound('unlock');
    });
    dom.settingsVolumeSlider.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      uiState.settings.volume = pct / 100;
      if (pct > 0 && !uiState.settings.soundEnabled) uiState.settings.soundEnabled = true;
      applySettings();
      saveSettings();
    });
    dom.settingsTestSoundBtn.addEventListener('click', () => {
      let changed = false;
      if (!uiState.settings.soundEnabled) { uiState.settings.soundEnabled = true; changed = true; }
      if (uiState.settings.volume <= 0) { uiState.settings.volume = 0.5; changed = true; }
      if (changed) { applySettings(); saveSettings(); }
      playMechanicalSound('correct');
    });
    dom.settingsEduHintsToggle?.addEventListener('change', (e) => {
      uiState.settings.eduHints = e.target.checked;
      if (!uiState.settings.eduHints && dom.soloNoteBanner) {
        dom.soloNoteBanner.classList.add('is-hidden');
        dom.soloNoteBanner.textContent = '';
      }
      saveSettings();
    });
    dom.settingsKioskToggle?.addEventListener('change', (e) => {
      uiState.settings.kioskMode = e.target.checked;
      applySettings();
      saveSettings();
      if (uiState.settings.kioskMode && uiState.mode === 'sim' && !dom.appShell.classList.contains('is-hidden')) {
        closeSettingsModal();
        showStartScreen('home');
      }
    });
    dom.clearLeaderboardBtn?.addEventListener('click', openClearLeaderboardConfirm);
    dom.clearLbConfirmBtn?.addEventListener('click', confirmClearLeaderboard);
    dom.clearLbCancelBtn?.addEventListener('click', closeClearLeaderboardConfirm);
    dom.clearLbPinInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); confirmClearLeaderboard(); } });
    dom.clearLbPinInput?.addEventListener('input', () => {
      if (dom.clearLbErrorText && !dom.clearLbErrorText.classList.contains('is-hidden')) {
        dom.clearLbErrorText.textContent = '';
        dom.clearLbErrorText.classList.add('is-hidden');
      }
    });

    // Düello Uzunluğu (±3 Hızlı / ±5 Standart)
    document.querySelectorAll('[data-win-target]').forEach((btn) => {
      btn.addEventListener('click', () => setWinTarget(Number(btn.dataset.winTarget)));
    });

    // Tıklanabilir Parça Müfettişi (SVG Parçaları + hızlı seçim çipleri + erişilebilirlik etiketleri)
    ['tarceharBowl', 'mahoutFigure', 'stage6', 'stage5', 'stage4', 'stage3', 'stage2', 'stage1'].forEach((partId) => {
      const el = document.getElementById(partId);
      if (!el) return;
      const info = PART_INSPECTOR_DATA[partId];
      if (info) el.setAttribute('aria-label', info.name);
      el.addEventListener('click', (e) => {
        if (!dom.clockStage?.classList.contains('is-inspectable')) return;
        e.stopPropagation();
        inspectClockPart(partId);
      });
    });
    document.querySelectorAll('[data-inspect-part]').forEach((chip) => {
      chip.addEventListener('click', () => inspectClockPart(chip.dataset.inspectPart));
    });

    // Zorluk & Kategori Filtreleri
    dom.filterAccordion?.addEventListener('toggle', () => {
      const sum = dom.filterAccordion.querySelector('summary');
      if (sum) sum.setAttribute('aria-expanded', dom.filterAccordion.open ? 'true' : 'false');
    });
    document.querySelectorAll('[data-filter-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.filters.diff = btn.dataset.filterDiff;
        updateFilterUI();
      });
    });
    document.querySelectorAll('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.filters.cat = btn.dataset.filterCat;
        updateFilterUI();
      });
    });

    // Bot Zorluk Düzeyi
    document.querySelectorAll('[data-bot-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.bot.level = btn.dataset.botLevel;
        uiState.settings.botLevel = uiState.bot.level;
        saveSettings();
        document.querySelectorAll('[data-bot-level]').forEach((b) => {
          const selected = b.dataset.botLevel === uiState.bot.level;
          b.classList.toggle('is-selected', selected);
          b.setAttribute('aria-pressed', selected ? 'true' : 'false');
        });
        if (dom.botStatusLabel) dom.botStatusLabel.textContent = `Rakip: ${BOT_CONFIG[uiState.bot.level]?.label || 'Bot'}`;
        updateZoneHeaderTexts();
        renderPlayerCards();
      });
    });

    // Jokerler & Mekanizma Simülatörü & Solo Liderlik Kaydı
    dom.jokerShieldBtn?.addEventListener('click', () => useShieldJoker());
    dom.jokerHintBtn?.addEventListener('click', () => useHintJoker());
    dom.jokerSabotageBtn?.addEventListener('click', useSabotageJoker);
    dom.splitJokerShieldA?.addEventListener('click', () => useShieldJoker('A'));
    dom.splitJokerHintA?.addEventListener('click', () => useHintJoker('A'));
    dom.splitJokerShieldB?.addEventListener('click', () => useShieldJoker('B'));
    dom.splitJokerHintB?.addEventListener('click', () => useHintJoker('B'));
    dom.forceLockBtn?.addEventListener('click', handleForceLockClick);
    dom.mechSimStartBtn?.addEventListener('click', startMechSim);
    dom.mechSimPrevBtn?.addEventListener('click', () => applyMechSimStep(uiState.mechSim.step - 1));
    dom.mechSimNextBtn?.addEventListener('click', () => applyMechSimStep(uiState.mechSim.step + 1));
    dom.mechSimAutoBtn?.addEventListener('click', toggleMechSimAuto);
    dom.mechSimSpeakBtn?.addEventListener('click', toggleMechStepSpeech);
    dom.questionSpeakBtn?.addEventListener('click', () => toggleQuestionSpeech('question', dom.questionSpeakBtn));
    const scienceTabBtns = Array.from(document.querySelectorAll('[data-science-tab]'));
    scienceTabBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        playMechanicalSound('gear');
        setScienceTab(btn.dataset.scienceTab);
      });
      btn.addEventListener('keydown', (e) => {
        let nextIdx = -1;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % scienceTabBtns.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + scienceTabBtns.length) % scienceTabBtns.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = scienceTabBtns.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          const target = scienceTabBtns[nextIdx];
          target.focus();
          playMechanicalSound('gear');
          setScienceTab(target.dataset.scienceTab);
        }
      });
    });

    // Tarcehar Hidrostatik Deneyi (#/incele → Mühendislik Sekmesi)
    dom.hydroDiameterRange?.addEventListener('input', () => {
      setHydroParams(dom.hydroDiameterRange.value, uiState.hydroLab.massG);
    });
    dom.hydroDiameterRange?.addEventListener('change', () => playMechanicalSound('gear'));
    dom.hydroMassRange?.addEventListener('input', () => {
      setHydroParams(uiState.hydroLab.diameterMm, dom.hydroMassRange.value);
    });
    dom.hydroMassRange?.addEventListener('change', () => playMechanicalSound('gear'));
    dom.hydroResetBtn?.addEventListener('click', () => {
      resetHydroLab();
      playMechanicalSound('water');
    });
    dom.hydroPlayBtn?.addEventListener('click', () => {
      uiState.hydroLab.userPaused = !uiState.hydroLab.userPaused;
      updateHydroPlayBtnUI();
      syncHydroAnimLifecycle();
      playMechanicalSound('gear');
    });
    document.querySelectorAll('[data-hydro-d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setHydroParams(btn.dataset.hydroD, btn.dataset.hydroM, { resetProgress: true });
        playMechanicalSound('unlock');
      });
    });

    const handleSaveSoloScore = () => {
      if (uiState.soloScoreSaved) return;
      const result = saveLeaderboardEntry(dom.soloPlayerNameInput?.value, uiState.lastSoloElapsedMs, uiState.solo.durationSec, uiState.solo.variant);
      if (!result.ok) {
        if (dom.soloSaveStatus) {
          dom.soloSaveStatus.textContent = result.message;
          dom.soloSaveStatus.classList.remove('is-hidden');
          dom.soloSaveStatus.classList.add('is-error');
        }
        playMechanicalSound('wrong');
        dom.soloPlayerNameInput?.focus();
        dom.soloPlayerNameInput?.select?.();
        return;
      }
      uiState.soloScoreSaved = true;
      const savedCertName = sanitizeCertName(dom.soloPlayerNameInput?.value);
      if (savedCertName && !uiState.certificate.nameTouchedByUser) {
        uiState.certificate.customName = savedCertName;
      }
      dom.soloLeaderboardForm?.classList.add('is-hidden');
      if (dom.soloSaveStatus) {
        dom.soloSaveStatus.textContent = result.rank > 0
          ? `✓ Günün Ustaları listesine #${result.rank}. sıradan kaydedildi!`
          : `İlk 5 için #5 süresi (${formatTimeMs(result.cutoffMs)}) geçilmeli — tekrar dene!`;
        dom.soloSaveStatus.classList.remove('is-hidden', 'is-error');
      }
      playMechanicalSound('correct');
    };
    dom.soloSaveScoreBtn?.addEventListener('click', handleSaveSoloScore);
    dom.soloLeaderboardForm?.addEventListener('submit', (e) => { e.preventDefault(); handleSaveSoloScore(); });
    dom.soloPlayerNameInput?.addEventListener('input', () => {
      if (dom.soloSaveStatus && dom.soloSaveStatus.classList.contains('is-error')) {
        dom.soloSaveStatus.textContent = '';
        dom.soloSaveStatus.classList.add('is-hidden');
        dom.soloSaveStatus.classList.remove('is-error');
      }
    });

    // Fuar / Kiosk kullanıcı etkileşimi dinleyicileri
    ['pointerdown', 'keydown', 'input', 'touchstart', 'wheel'].forEach((ev) => {
      window.addEventListener(ev, () => {
        if (uiState.settings.kioskMode) resetKioskIdle();
      }, { passive: true });
    });

    // Oyun içi kontroller (rAF ile sınırlandırılmış resize)
    let resizeRaf = 0;
    window.addEventListener('resize', () => {
      if (resizeRaf) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = 0;
        if (uiState.mode === 'split' && !isMobileViewport() && !dom.appShell.classList.contains('is-hidden')) {
          setMode('duel', { skipHistory: true });
          pushRoute(MODE_TO_ROUTE.duel, true);
        }
      });
    }, { passive: true });
    window.addEventListener('popstate', () => {
      applyRouteFromBrowser(window.location.hash || '#/ana-menu');
    });
    window.addEventListener('hashchange', () => {
      const target = window.location.hash || '#/ana-menu';
      if (target !== uiState.currentRoute) applyRouteFromBrowser(target);
    });

    dom.resetBtn.addEventListener('click', resetGame);
    dom.splitResetBtn?.addEventListener('click', resetGame);
    dom.nextTurnBtn.addEventListener('click', continueToNextTurn);
    dom.resolveBlockBtn.addEventListener('click', handleResolveBlockClick);
    dom.postGameReplayBtn?.addEventListener('click', () => {
      if (uiState.mode === 'inspect') showStartScreen('modes');
      else resetGame();
    });
    dom.postGameHomeBtn?.addEventListener('click', () => showStartScreen('home'));

    // Sekme kapanırken çevrimiçi rakibe ayrılma sinyali gönder ve sesli anlatımı sustur
    const notifyPeerUnload = () => {
      stopSpeechNarration();
      try {
        if (uiState.online.conn && uiState.online.conn.open) {
          uiState.online.conn.send({ type: 'PEER_LEFT' });
        }
      } catch (_) {}
    };
    window.addEventListener('pagehide', notifyPeerUnload);
    window.addEventListener('beforeunload', notifyPeerUnload);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopSpeechNarration();
        stopHydroAnim();
      } else {
        syncHydroAnimLifecycle();
      }
    });

    // Online
    dom.onlineCreateBtn.addEventListener('click', () => createOnlineRoom(0));
    dom.onlineJoinBtn.addEventListener('click', () => joinOnlineRoom(dom.onlineRoomInput.value));
    dom.onlineRoomInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinOnlineRoom(dom.onlineRoomInput.value); });
    dom.onlineDisconnectBtn.addEventListener('click', () => disconnectOnline(false));
    dom.onlineCopyCodeBtn.addEventListener('click', () => {
      if (!uiState.online.roomCode) return;
      copyTextSafely(uiState.online.roomCode).then((ok) => {
        flashButtonLabel(dom.onlineCopyCodeBtn, ok ? 'Kopyalandı ✓' : 'Kopyalanamadı', 'Kodu Kopyala', 1300);
      });
    });
    dom.onlineCopyLinkBtn.addEventListener('click', () => {
      if (!uiState.online.roomCode) return;
      copyTextSafely(getOnlineInviteUrl(uiState.online.roomCode)).then((ok) => {
        flashButtonLabel(dom.onlineCopyLinkBtn, ok ? 'Kopyalandı ✓' : 'Kopyalanamadı', 'Davet Linki', 1300);
      });
    });

    // Simüle
    dom.simACorrectBtn.addEventListener('click', () => simulateTurn('A', true));
    dom.simAWrongBtn.addEventListener('click', () => simulateTurn('A', false));
    dom.simBCorrectBtn.addEventListener('click', () => simulateTurn('B', true));
    dom.simBWrongBtn.addEventListener('click', () => simulateTurn('B', false));
    dom.simResolveBlockBtn.addEventListener('click', () => processPlayerAction(null, true));
    dom.simAutoPlayBtn.addEventListener('click', toggleAutoSim);

    // Bitiş modalı & Ustalık Beratı
    dom.victoryCertBtn?.addEventListener('click', () => openCertificateModal(dom.victoryCertBtn));
    dom.postGameCertBtn?.addEventListener('click', () => openCertificateModal(dom.postGameCertBtn));
    dom.closeCertBtn?.addEventListener('click', closeCertificateModal);
    dom.closeCertXBtn?.addEventListener('click', closeCertificateModal);
    dom.certificateModal?.addEventListener('click', (e) => { if (e.target === dom.certificateModal) closeCertificateModal(); });
    dom.certDownloadBtn?.addEventListener('click', downloadCertificatePng);
    dom.certNameForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      downloadCertificatePng();
    });
    dom.certRecipientInput?.addEventListener('input', () => {
      uiState.certificate.nameTouchedByUser = true;
      uiState.certificate.customName = sanitizeCertName(dom.certRecipientInput.value);
      updateCertClearBtnVisibility();
      if (dom.certDownloadStatus && !dom.certDownloadStatus.classList.contains('is-hidden')) {
        dom.certDownloadStatus.textContent = '';
        dom.certDownloadStatus.classList.add('is-hidden');
        dom.certDownloadStatus.classList.remove('is-error');
      }
      renderCertificateCanvas();
    });
    dom.certClearNameBtn?.addEventListener('click', () => {
      uiState.certificate.nameTouchedByUser = true;
      if (dom.certRecipientInput) {
        dom.certRecipientInput.value = '';
        dom.certRecipientInput.focus();
      }
      uiState.certificate.customName = '';
      updateCertClearBtnVisibility();
      renderCertificateCanvas();
    });
    const certStyleBtns = Array.from(document.querySelectorAll('[data-cert-style]'));
    certStyleBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        playMechanicalSound('gear');
        setCertificateStyle(btn.dataset.certStyle, { fromUser: true });
      });
      btn.addEventListener('keydown', (e) => {
        let nextIdx = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % certStyleBtns.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + certStyleBtns.length) % certStyleBtns.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = certStyleBtns.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          const target = certStyleBtns[nextIdx];
          target.focus();
          playMechanicalSound('gear');
          setCertificateStyle(target.dataset.certStyle, { fromUser: true });
        }
      });
    });

    dom.playAgainBtn.addEventListener('click', resetGame);
    dom.inspectBoardBtn.addEventListener('click', () => {
      if (uiState.mode === 'split') openInspectMode();
      else closeVictoryModal({ focusPostGame: true });
    });
    dom.victoryModal.addEventListener('click', (e) => { if (e.target === dom.victoryModal) closeVictoryModal({ focusPostGame: true }); });

    // Klavye (capture aşamasında Escape ve modal Tab odak tuzağı yakalanır)
    window.addEventListener('keydown', (e) => {
      const isEsc = e.key === 'Escape' || e.key === 'Esc' || e.code === 'Escape';
      if (dom.certificateModal && dom.certificateModal.classList.contains('is-open')) {
        if (isEsc) {
          e.preventDefault();
          closeCertificateModal();
        } else {
          trapFocusInModal(e, dom.certificateModal);
        }
        return;
      }
      if (dom.achievementsModal && dom.achievementsModal.classList.contains('is-open')) {
        if (isEsc) {
          e.preventDefault();
          closeAchievementsModal();
        } else {
          trapFocusInModal(e, dom.achievementsModal);
        }
        return;
      }
      if (dom.phoneQrModal && dom.phoneQrModal.classList.contains('is-open')) {
        if (isEsc) {
          e.preventDefault();
          closePhoneQrModal();
        } else {
          trapFocusInModal(e, dom.phoneQrModal);
        }
        return;
      }
      if (dom.howToModal && dom.howToModal.classList.contains('is-open')) {
        if (isEsc) {
          e.preventDefault();
          closeHowToModal();
        } else {
          trapFocusInModal(e, dom.howToModal);
        }
        return;
      }
      if (dom.settingsModal.classList.contains('is-open')) {
        if (isEsc) {
          e.preventDefault();
          closeSettingsModal();
        } else {
          trapFocusInModal(e, dom.settingsModal);
        }
        return;
      }
      if (dom.startScreen.classList.contains('is-visible')) return;
      if (!dom.victoryModal.classList.contains('is-hidden')) {
        if (isEsc) {
          e.preventDefault();
          closeVictoryModal({ focusPostGame: true });
        } else {
          trapFocusInModal(e, dom.victoryModal);
        }
        return;
      }
      if (document.activeElement === dom.onlineRoomInput || document.activeElement === dom.soloPlayerNameInput) return;
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable)) return;
      // Odaktaki başka bir butonda (Ana Menü, Sıfırla vb.) Enter/Boşluk o butonun kendi işlevini çalıştırsın
      const isActivationKey = e.key === 'Enter' || e.key === ' ';
      if (isActivationKey && active && active.tagName === 'BUTTON'
        && active !== dom.nextTurnBtn && active !== dom.resolveBlockBtn
        && !active.classList.contains('option-btn')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEsc && uiState.speechActive) {
        e.preventDefault();
        stopSpeechNarration();
        return;
      }
      if ((e.key === 's' || e.key === 'S') && !e.repeat
        && uiState.mode !== 'inspect' && uiState.mode !== 'split'
        && dom.questionContentWrap && !dom.questionContentWrap.classList.contains('is-hidden')) {
        e.preventDefault();
        toggleQuestionSpeech('question', dom.questionSpeakBtn);
        return;
      }
      // Hem #/incele hem oyun sonu "Saati İncele" simülatöründe Sağ/Sol ok tuşuyla adım geçişi (sekme düğmesi odaklı değilken)
      if (uiState.mechSim.active && uiState.scienceTab === 'mech' && !active?.matches?.('[data-science-tab]')) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          applyMechSimStep(uiState.mechSim.step + 1);
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          applyMechSimStep(uiState.mechSim.step - 1);
          return;
        }
      }
      if (uiState.mode === 'inspect') return;
      if (uiState.mode === 'solo') {
        if (uiState.solo.running && ['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (!uiState.jokers.eliminatedIndices.includes(idx)) handleSoloAnswer(idx);
        }
        return;
      }
      // Mobil 2 bölmeli modunda oyun içi klavye kısayolları devre dışı
      if (uiState.mode === 'split') return;
      if (uiState.durum.status !== STATUS_PLAYING) return;
      if (uiState.awaitingContinue && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        continueToNextTurn();
      } else if (!uiState.awaitingContinue && uiState.durum.blocked[uiState.durum.activePlayer] && !uiState.forcingLock) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleResolveBlockClick(); }
      } else if (!uiState.awaitingContinue && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (!uiState.jokers.eliminatedIndices.includes(idx)) handleUserOptionClick(idx);
      }
    }, true);
  }

  async function init() {
    const fontsLink = document.getElementById('googleFontsLink');
    if (fontsLink) {
      if (fontsLink.sheet) fontsLink.media = 'all';
      else fontsLink.addEventListener('load', () => { fontsLink.media = 'all'; }, { once: true });
    }
    loadSettings();
    loadAchievements();
    loadFairStats();
    refreshPreferredTrVoice();
    try {
      if ('speechSynthesis' in window && typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', refreshPreferredTrVoice);
      }
    } catch (_) {}
    buildScaleTicks();
    bindEvents();
    // Anlık ilk etkileşim (0ms ağ beklemesi): yerleşik havuzla hemen aç, questions.json'ı arka planda doğrula
    uiState.allQuestions = FALLBACK_QUESTIONS.slice();
    setWinTarget(uiState.winTarget, { persist: false });
    resetMatchStateOnly();
    updateStartSoloTime(uiState.solo.durationSec, { persist: false });
    setSoloVariant(uiState.solo.variant);
    renderHomeLeaderboard();
    updateFilterUI();
    resetHydroLab({ silent: true });

    loadQuestions().then((fresh) => {
      if (!Array.isArray(fresh) || !fresh.length) return;
      const changed = fresh.length !== uiState.allQuestions.length
        || fresh.some((q, idx) => !uiState.allQuestions[idx] || uiState.allQuestions[idx].id !== q.id);
      if (changed) {
        uiState.allQuestions = fresh;
        updateFilterUI();
        if (dom.startScreen.classList.contains('is-visible')) {
          uiState.questions = shuffleArray(getFilteredQuestionPool());
        }
      }
    }).catch(() => {});

    // PWA Çevrimdışı Önbellekleme (yalnızca HTTP/HTTPS ortamında güvenli kayıt)
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }

    const rawInvite = new URLSearchParams(window.location.search).get('oda');
    const normalizedInvite = normalizeRoomCode(rawInvite);
    if (normalizedInvite && normalizedInvite.length >= 4) {
      hideStartScreen();
      setMode('online', { skipHistory: true });
      // Eski davet parametresini URL'den temizle ki Ana Menüye dönüp yenileyince tekrar odaya atmasın
      try {
        if (window.location.protocol !== 'file:') {
          const params = new URLSearchParams(window.location.search);
          params.delete('oda');
          const rest = params.toString();
          const cleanUrl = `${window.location.pathname}${rest ? `?${rest}` : ''}#/oyun/online`;
          window.history.replaceState({ route: '#/oyun/online' }, '', cleanUrl);
          uiState.currentRoute = '#/oyun/online';
        } else {
          pushRoute('#/oyun/online', true);
        }
      } catch (_) {
        pushRoute('#/oyun/online', true);
      }
      dom.onlineRoomInput.value = normalizedInvite;
      dom.onlineHintText.textContent = `Davet kodu algılandı (${normalizedInvite}). "Katıl" butonuna basın.`;
    } else {
      const initialHash = window.location.hash;
      if (initialHash === '#/mod-sec') {
        showStartScreen('modes', { skipHistory: true });
        pushRoute('#/mod-sec', true);
      } else if (initialHash === '#/solo-sure') {
        showStartScreen('solo-time', { skipHistory: true });
        pushRoute('#/solo-sure', true);
      } else if (initialHash === '#/incele') {
        openInspectMode({ skipHistory: true });
        pushRoute('#/incele', true);
      } else {
        showStartScreen('home', { skipHistory: true });
        pushRoute('#/ana-menu', true);
      }
    }
  }

  init();
})();
