// مولَّد من tools/profile.json بالسكربت tools/build.py
window.RATTILHA_APP = {"id": "bayan", "title": "رتّلها • بَيان", "short": "بَيان", "slogan": "انطق كل كلمة كما نزلت", "color": "#166534", "theme": "green", "prefix": "rb_", "modes": ["train"], "home": "train", "hideTabs": true, "about": "بَيان لتعلّم النطق الصحيح لكل كلمة في القرآن: المصحف بسطر النطق المقطّعي، وتدريب كلمة كلمة، والمقاطع ببطء، ومخارج الحروف وصفاتها، والتسجيل والمقارنة، والكراسات، وتقدّمك. أحكام التجويد بأسمائها في «مِيزان»، والفاتحة في «المَثاني».", "nav": [{"i": "🎤", "t": "النطق", "sec": "train"}, {"i": "📖", "t": "المصحف", "sec": "mushaf"}, {"i": "👄", "t": "المخارج", "sec": "makharij"}, {"i": "📚", "t": "كراساتي", "run": "openBooksModal()"}, {"i": "📊", "t": "تقدّمي", "sec": "progress"}], "hideMore": ["openModeChooser", "suHuntStart", "suMaddSheet"], "data_base": "../Hamza_Quran/"};
// عزل التخزين: تطبيقات رتّلها كلها على النطاق نفسه (alkuime.github.io)، فيُسبق كل مفتاح في localStorage بحروف التطبيق
// حتى لا تختلط إعدادات تطبيق وكراساته وتقدّمه بغيره. يجب أن يُحمَّل هذا قبل أي سكربت آخر.
(function () {
  var A = window.RATTILHA_APP, P = A.prefix, S = Storage.prototype;
  var g = S.getItem, st = S.setItem, rm = S.removeItem;
  function mine(o) { try { return o === window.localStorage; } catch (e) { return false; } }
  S.getItem = function (k) { return g.call(this, mine(this) ? P + k : k); };
  S.setItem = function (k, v) { return st.call(this, mine(this) ? P + k : k, v); };
  S.removeItem = function (k) { return rm.call(this, mine(this) ? P + k : k); };
  try {
    // ألوان التطبيق وواجهته في أول تشغيل، ثم يبقى اختيار المستخدم
    if (window.localStorage.getItem('quranSuTheme') === null && A.theme) window.localStorage.setItem('quranSuTheme', A.theme);
    if (window.localStorage.getItem('quranAppModeRemember') === null) window.localStorage.setItem('quranAppModeRemember', '1');
    window.localStorage.setItem('quranAppMode', A.home);
  } catch (e) {}
})();
