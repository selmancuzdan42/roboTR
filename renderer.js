// renderer.js - arayüz mantığı (contextIsolation:true)
// Node yok: çeviri/dosya işlemleri window.robotr (preload) üzerinden.
// require/define global'leri = Monaco loader.js (AMD), temiz yüklenir.

const PALET = {
  "LED'ler": [
    ["LED tanımla", "led tanımla led1 = 13"],
    ["LED yak", "led1 yan"],
    ["LED söndür", "led1 sön"],
  ],
  "LCD'ler": [
    ["LCD tanımla", "lcd tanımla ekran = 12,11,5,4,3,2"],
    ["LCD'ye yaz", 'ekran yaz "Merhaba"'],
    ["İmleç git", "ekran imleç 0 1"],
    ["LCD temizle", "ekran temizle"],
  ],
  "Motorlar": [
    ["Motor tanımla", "motor tanımla motorSag = 5, 6, 9"],
    ["İleri", "motorSag ilerle 255"],
    ["Geri", "motorSag geri 255"],
    ["Dur", "motorSag dur"],
  ],
  "Servo": [
    ["Servo tanımla", "servo tanımla kol = 9"],
    ["Açıya dön", "kol dön 90"],
  ],
  "Buzzer": [
    ["Buzzer tanımla", "buzzer tanımla zil = 8"],
    ["Öt (frekans)", "zil öt 1000"],
    ["Sus", "zil sus"],
  ],
  "Butonlar": [
    ["Buton tanımla", "buton tanımla buton1 = 2"],
    ["Basınca (koşul)", "eğer buton1 == 1"],
    ["Buton değerini al", "deger = buton1"],
  ],
  "Analog": [
    ["Potansiyometre tanımla", "pot tanımla pot1 = A0"],
    ["Pot değerini al", "deger = pot1"],
    ["Şu değerden büyükse", "eğer pot1 > 250"],
    ["Ölçekle (map)", "ölçekle deger 0 1023 0 255"],
    ["LED parlaklık (PWM)", "led1 parlak 128"],
  ],
  "Sensörler": [
    ["Mesafe (HC-SR04) tanımla", "mesafe tanımla mesafe1 = 9, 8"],
    ["Yakınsa (koşul)", "eğer mesafe1 < 20"],
    ["Mesafe değerini al", "deger = mesafe1"],
  ],
  "RGB LED": [
    ["RGB tanımla", "rgb tanımla rgb1 = 9, 10, 11"],
    ["Renk ver (R G B)", "rgb1 renk 255 0 0"],
  ],
  "Değişken & Koşul": [
    ["Sayı tanımla", "sayı deger = 0"],
    ["Değer ata", "deger = oku pot1"],
    ["Rastgele sayı", "deger = rastgele 2 7"],
    ["Eğer (koşul)", "eğer deger > 200"],
    ["Değilse eğer", "değilse eğer deger > 100"],
    ["Değilse", "değilse"],
    ["Blok bitir", "bitir"],
  ],
  "Seri Monitör": [
    ["Seri başlat", "seri başlat"],
    ["Seri başlat (hız)", "seri başlat(115200)"],
    ["Metin yaz (satır atla)", 'seri yaz "Merhaba"'],
    ["Yazdır (satır atlamaz)", 'seri yazdır "deger: "'],
    ["Değer yaz", "seri yaz deger"],
    ["Buton değeri yaz", "seri yaz oku buton1"],
  ],
  "Kontrol": [
    ["Bekle (ms)", "bekle 1000"],
    ["Tekrarla", "tekrarla 3"],
    ["Blok bitir", "bitir"],
    ["Yorum", "# açıklama"],
  ],
};

const ORNEK = `# RoboTR örnek - potla LED kontrolü + seri monitör
sayı deger
pot tanımla pot1 = A0
led tanımla led1 = 13
seri başlat

deger = oku pot1
deger = ölçekle deger 0 1023 0 255
seri yaz deger

eğer deger > 200
    led1 yan
değilse
    led1 sön
bitir
`;

// Kart Yöneticisi'nde kurulabilir çekirdekler
const KURULABILIR = [
  ["Arduino AVR (Uno/Nano/Mega)", "arduino:avr"],
  ["Deneyap (Kart/1A/Mini)", "deneyap:esp32"],
  ["ESP32", "esp32:esp32"],
  ["ESP8266", "esp8266:esp8266"],
];
// çekirdek id -> kategori adı (board selector optgroup başlıkları)
const CORE_AD = {
  "arduino:avr": "Arduino AVR",
  "deneyap:esp32": "Deneyap",
  "esp32:esp32": "ESP32",
  "esp8266:esp8266": "ESP8266",
};

// Board dropdown'da option value = FQBN (sabit fallback + board listall ile dinamik)
function aktifFqbn() {
  return document.getElementById("kartSec").value;
}

// Dropdown'u kurulu çekirdeklerdeki TÜM kartlarla doldur (Arduino IDE gibi kategorize)
async function boardSelectorDoldur() {
  const sel = document.getElementById("kartSec");
  const onceki = sel.value;
  const r = await window.arduino.boardListall();
  if (!r.ok) return; // arduino-cli yok -> sabit liste kalsın
  let boards;
  try { boards = JSON.parse(r.stdout || "{}").boards || []; } catch { return; }
  if (!boards.length) return;
  // Aynı isimli kartları tekille — Deneyap kartları hem deneyap:esp32 hem esp32:esp32
  // core'unda var; Deneyap'ın resmi core'unu tercih et.
  const adMap = {};
  boards.forEach((b) => {
    if (!b.fqbn) return;
    const m = adMap[b.name];
    if (!m || (b.fqbn.startsWith("deneyap:") && !m.fqbn.startsWith("deneyap:"))) adMap[b.name] = b;
  });
  boards = Object.values(adMap);
  const gruplar = {};
  boards.forEach((b) => {
    if (!b.fqbn) return;
    const core = b.fqbn.split(":").slice(0, 2).join(":");
    (gruplar[core] = gruplar[core] || []).push(b);
  });
  sel.innerHTML = "";
  Object.keys(gruplar).sort().forEach((core) => {
    const og = document.createElement("optgroup");
    og.label = CORE_AD[core] || core;
    gruplar[core].sort((a, b) => a.name.localeCompare(b.name)).forEach((b) => {
      const o = document.createElement("option");
      o.value = b.fqbn;
      o.textContent = b.name;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
  if ([...sel.querySelectorAll("option")].some((o) => o.value === onceki)) sel.value = onceki;
}

// Otomatik tamamlama önerileri: [tetik, snippet, açıklama]  ($1,$2.. = Tab ile gezilen alanlar)
const ONERILER = [
  ["led tanımla", "led tanımla ${1:led1} = ${2:13}", "LED pinini tanımla"],
  ["yan", "${1:led1} yan", "LED yak"],
  ["sön", "${1:led1} sön", "LED söndür"],
  ["parlak", "${1:led1} parlak ${2:128}", "LED parlaklık (PWM 0-255)"],
  ["buton tanımla", "buton tanımla ${1:buton1} = ${2:2}", "Buton pini"],
  ["pot tanımla", "pot tanımla ${1:pot1} = ${2:A0}", "Potansiyometre"],
  ["motor tanımla", "motor tanımla ${1:motorSag} = ${2:5}, ${3:6}, ${4:9}", "Motor (yön1, yön2, hız)"],
  ["ilerle", "${1:motorSag} ilerle ${2:255}", "Motor ileri"],
  ["geri", "${1:motorSag} geri ${2:255}", "Motor geri"],
  ["dur", "${1:motorSag} dur", "Motor dur"],
  ["servo tanımla", "servo tanımla ${1:kol} = ${2:9}", "Servo motor"],
  ["dön", "${1:kol} dön ${2:90}", "Servo açıya dön"],
  ["buzzer tanımla", "buzzer tanımla ${1:zil} = ${2:8}", "Buzzer"],
  ["öt", "${1:zil} öt ${2:1000}", "Buzzer öt (frekans)"],
  ["sus", "${1:zil} sus", "Buzzer sus"],
  ["lcd tanımla", "lcd tanımla ${1:ekran} = 12,11,5,4,3,2", "LCD ekran"],
  ["yaz", '${1:ekran} yaz "${2:Merhaba}"', "LCD'ye yaz"],
  ["imleç", "${1:ekran} imleç ${2:0} ${3:1}", "LCD imleç konumu"],
  ["temizle", "${1:ekran} temizle", "LCD temizle"],
  ["mesafe tanımla", "mesafe tanımla ${1:mesafe1} = ${2:9}, ${3:8}", "Mesafe sensörü (trig, echo)"],
  ["rgb tanımla", "rgb tanımla ${1:rgb1} = ${2:9}, ${3:10}, ${4:11}", "RGB LED (R, G, B)"],
  ["renk", "${1:rgb1} renk ${2:255} ${3:0} ${4:0}", "RGB renk ver"],
  ["sayı", "sayı ${1:deger} = ${2:0}", "Değişken tanımla"],
  ["eğer", "eğer ${1:deger} > ${2:200}", "Koşul (eğer)"],
  ["eğer buton basınca", "eğer ${1:buton1} == 1", "Butona basınca"],
  ["eğer pot büyükse", "eğer ${1:pot1} > ${2:250}", "Pot değeri büyükse"],
  ["eğer mesafe yakınsa", "eğer ${1:mesafe1} < ${2:20}", "Mesafe yakınsa"],
  ["değilse eğer", "değilse eğer ${1:deger} > ${2:100}", "Koşul (değilse eğer)"],
  ["değilse", "değilse", "Koşul (değilse)"],
  ["bitir", "bitir", "Blok kapat"],
  ["tekrarla", "tekrarla ${1:3}", "Döngü"],
  ["bekle", "bekle ${1:1000}", "Bekle (ms)"],
  ["oku", "oku ${1:pot1}", "Analog/buton/mesafe oku"],
  ["ölçekle", "ölçekle ${1:deger} 0 1023 0 255", "Değer ölçekle (map)"],
  ["rastgele", "rastgele ${1:2} ${2:7}", "Rastgele sayı"],
  ["seri başlat", "seri başlat", "Seri haberleşmeyi başlat"],
  ["seri yaz", 'seri yaz "${1:Merhaba}"', "Seri monitöre yaz (satır atlar)"],
  ["seri yazdır", 'seri yazdır "${1:deger: }"', "Seri monitöre yaz (satır atlamaz)"],
];

let editor = null;
let arduinoEditor = null;
let aktifDosya = null;

// Accordion: kategori başlığına tıkla -> o grup açılır, diğerleri kapanır
function paletiKur() {
  const liste = document.getElementById("paletListe");
  liste.innerHTML = "";
  for (const [kategori, ogeler] of Object.entries(PALET)) {
    const bas = document.createElement("button");
    bas.className = "palet-kategori";
    bas.innerHTML = "<span class='ok'>▸</span>" + kategori;

    const grup = document.createElement("div");
    grup.className = "palet-grup";
    ogeler.forEach(([etiket, metin]) => {
      const b = document.createElement("button");
      b.className = "palet-btn";
      b.textContent = etiket;
      b.onclick = () => komutEkle(metin);
      grup.appendChild(b);
    });

    bas.onclick = () => {
      const acikti = grup.classList.contains("acik");
      liste.querySelectorAll(".palet-grup").forEach((g) => g.classList.remove("acik"));
      liste.querySelectorAll(".palet-kategori .ok").forEach((o) => (o.textContent = "▸"));
      if (!acikti) {
        grup.classList.add("acik");
        bas.querySelector(".ok").textContent = "▾";
      }
    };

    liste.appendChild(bas);
    liste.appendChild(grup);
  }
  // ilk kategori açık başlasın
  const ilkGrup = liste.querySelector(".palet-grup");
  if (ilkGrup) {
    ilkGrup.classList.add("acik");
    liste.querySelector(".palet-kategori .ok").textContent = "▾";
  }
}

function komutEkle(metin) {
  if (!editor) return;
  const sec = editor.getSelection();
  editor.executeEdits("palet", [{ range: sec, text: metin + "\n", forceMoveMarkers: true }]);
  editor.focus();
}

// Monaco worker'ını mutlak yoldan yükle. Yol ANA thread'de bir kez hesaplanıp
// closure'a gömülür; getWorkerUrl worker'da window'a dokunmaz (orada window yok).
const WORKER_BASE = encodeURI(
  "file://" + ((window.robotr && window.robotr.kokDizin) || "").replace(/\\/g, "/") +
  "/node_modules/monaco-editor/min"
);
self.MonacoEnvironment = {
  getWorkerUrl: function () {
    return "data:text/javascript;charset=utf-8," + encodeURIComponent(
      "self.MonacoEnvironment={baseUrl:'" + WORKER_BASE + "/'};" +
      "importScripts('" + WORKER_BASE + "/vs/base/worker/workerMain.js');"
    );
  },
};

// Monaco yükle (Node yok -> require = AMD loader; relative yol file:// ile çözülür)
require.config({ paths: { vs: "node_modules/monaco-editor/min/vs" } });
require(["vs/editor/editor.main"], function () {
  monaco.languages.register({ id: "robotr" });
  // Türkçe karakterleri kelime parçası say (yoksa "tanım" -> "tan"+"ı"+"m" bölünür, öneri çalışmaz)
  monaco.languages.setLanguageConfiguration("robotr", {
    wordPattern: /[A-Za-z0-9_çğıöşüÇĞİÖŞÜ]+/,
  });
  monaco.languages.setMonarchTokensProvider("robotr", {
    tokenizer: {
      root: [
        [/#.*$/, "comment"],
        [/\b(led|motor|tanımla)\b/, "keyword"],
        [/\b(yan|sön|ilerle|geri|dur|bekle|tekrarla|bitir)\b/, "keyword.command"],
        [/\b\d+\b/, "number"],
        [/[a-zA-ZçğıöşüÇĞİÖŞÜ_]\w*/, "identifier"],
      ],
    },
  });
  // otomatik tamamlama (yazarken öneri, Tab ile kabul + alanlar arası gez)
  monaco.languages.registerCompletionItemProvider("robotr", {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber, endLineNumber: position.lineNumber,
        startColumn: word.startColumn, endColumn: word.endColumn,
      };
      return {
        suggestions: ONERILER.map(([label, insert, detay]) => ({
          label, detail: detay,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: insert,
          insertTextRules: monaco.languages.CompletionItemInsertTextRules.InsertAsSnippet,
          range,
        })),
      };
    },
  });

  monaco.editor.defineTheme("robotr-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "569cd6", fontStyle: "bold" },
      { token: "keyword.command", foreground: "4ec9b0", fontStyle: "bold" },
      { token: "number", foreground: "b5cea8" },
      { token: "comment", foreground: "6a9955", fontStyle: "italic" },
    ],
    colors: { "editor.background": "#1e1e1e" },
  });

  editor = monaco.editor.create(document.getElementById("editor"), {
    value: ORNEK,
    language: "robotr",
    theme: "robotr-dark",
    fontSize: 15,
    fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
    minimap: { enabled: false },
    automaticLayout: true,
    scrollBeyondLastLine: false,
    tabSize: 4,
    tabCompletion: "on",                 // Tab ile öneriyi kabul et
    quickSuggestions: { other: true, comments: false, strings: false },
    suggestOnTriggerCharacters: true,
    wordBasedSuggestions: false,         // sadece bizim komut önerileri çıksın
  });

  editor.onDidChangeCursorPosition((e) => {
    document.getElementById("durumKonum").textContent =
      `satır ${e.position.lineNumber}, sütun ${e.position.column}`;
  });

  // sağ panel: üretilen Arduino kodu (salt okunur)
  arduinoEditor = monaco.editor.create(document.getElementById("arduinoEditor"), {
    value: "// 'Doğrula'ya basınca Arduino kodu burada görünür. Elle de düzenleyebilirsin.",
    language: "cpp",
    theme: "robotr-dark",
    readOnly: false,
    fontSize: 14,
    fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
    minimap: { enabled: false },
    automaticLayout: true,
    scrollBeyondLastLine: false,
  });

  paletiKur();
  baglantilariKur();
  durum("Hazır. Kod yaz, ✓ Doğrula'ya bas.");
  console.log("ROBOTR_OK: hazir, satir=" + editor.getModel().getLineCount() +
    ", robotr=" + (typeof window.robotr) + ", kok=" + (window.robotr && window.robotr.kokDizin));
  boardSelectorDoldur();
  kurulumSihirbazi();
});

function durum(mesaj, tur = "") {
  const el = document.getElementById("durumMesaj");
  el.textContent = mesaj;
  el.className = tur;
}

function konsolYaz(metin, hata = false) {
  const k = document.getElementById("konsol");
  k.textContent = metin;
  k.className = hata ? "hata" : "";
}
function konsolTemizle() {
  const k = document.getElementById("konsol");
  k.textContent = "";
  k.className = "";
}
function konsolEkle(metin, hata = false) {
  const k = document.getElementById("konsol");
  k.textContent += metin;
  if (hata) k.className = "hata";
  k.scrollTop = k.scrollHeight;
}

// sadece çeviri (.ino Kaydet için) — Arduino kodunu sağ panele yazar
function cevirCalistir() {
  const r = window.robotr.cevir(editor.getValue());
  if (r.ok) { arduinoEditor.setValue(r.kod); durum("✓ Çeviri başarılı.", "ok"); return r.kod; }
  arduinoEditor.setValue("// HATA: " + r.hata);
  durum("✗ " + r.hata, "hata");
  return null;
}

// ✓ Doğrula: Türkçe -> Arduino (sağ panel) + gerçek arduino-cli derleme (alt konsol)
async function dogrula() {
  const cev = window.robotr.cevir(editor.getValue());
  if (!cev.ok) {
    arduinoEditor.setValue("// ÇEVİRİ HATASI\n// " + cev.hata);
    konsolYaz("✗ " + cev.hata, true);
    durum("✗ " + cev.hata, "hata");
    return null;
  }
  arduinoEditor.setValue(cev.kod);          // sağ panel = üretilen Arduino kodu
  seriSekmeGec("cikti");
  const v = await window.arduino.version();
  if (!v.ok) { konsolYaz("✓ Çeviri tamam. (arduino-cli yok, derleme atlandı)"); durum("✓ Çeviri tamam", "ok"); return cev.kod; }
  if (!(await sistemHazirGaranti(aktifFqbn()))) return cev.kod; // Deneyap/ESP izin/pyserial
  konsolYaz("⚙ Derleniyor… (" + aktifFqbn() + ")");
  const r = await window.arduino.derle({ fqbn: aktifFqbn(), kod: cev.kod });
  if (r.ok) { konsolYaz("✓ DERLEME BAŞARILI\n" + (r.stdout || "")); durum("✓ Derleme başarılı", "ok"); }
  else { konsolYaz("✗ DERLEME HATASI\n" + (r.hata || ""), true); durum("✗ Derleme hatası", "hata"); }
  return cev.kod;
}

// ▶ Yükle: çevir + derle + karta gönder (bağlı kartın portuna)
async function yukle() {
  // Sağ panelde geçerli Arduino kodu varsa onu yükle (kullanıcı elle düzenlemiş olabilir);
  // yoksa Türkçe koddan üret.
  let arduinoKod = arduinoEditor.getValue();
  if (!arduinoKod.includes("void setup")) {
    const cev = window.robotr.cevir(editor.getValue());
    if (!cev.ok) { arduinoEditor.setValue("// HATA: " + cev.hata); konsolYaz("✗ " + cev.hata, true); durum("✗ " + cev.hata, "hata"); return; }
    arduinoKod = cev.kod; arduinoEditor.setValue(arduinoKod);
  }
  const v = await window.arduino.version();
  if (!v.ok) { durum("✗ arduino-cli kurulu değil", "hata"); konsolYaz("arduino-cli kurulu değil.", true); return; }
  const port = await bagliPortBul();
  if (!port) { durum("✗ Bağlı port yok — USB'yi kontrol et", "hata"); konsolYaz("Hiç seri port yok. Kartı USB'ye tak.", true); return; }
  if (!(await sistemHazirGaranti(aktifFqbn()))) return; // Deneyap/ESP izin/pyserial
  seriSekmeGec("cikti");   // çıktı sekmesine geç (seri monitörü durdurur, portu serbest bırakır)
  konsolTemizle();         // canlı akış dolduracak
  durum("Karta yükleniyor: " + port + " …");
  const r = await window.arduino.yukle({ fqbn: aktifFqbn(), port, kod: arduinoKod });
  if (r.ok) { konsolEkle("\n✓ KARTA YÜKLENDİ (" + port + ")"); durum("✓ Yüklendi: " + port, "ok"); }
  else { konsolEkle("\n✗ " + (r.hata || "Yükleme başarısız"), true); durum("✗ Yükleme hatası", "hata"); }
}

// Deneyap/ESP derleme+yükleme öncesi pyserial + seri port iznini garanti et.
// (Deneyap/ESP hem compile hem upload'da python esptool çağırır → pyserial şart.)
// Gerekliyse pkexec ile bir kez kurar; kullanıcı izin vermezse false döner → işlem durdurulur.
async function sistemHazirGaranti(fqbn) {
  if (!/^(deneyap|esp32|esp8266):/.test(fqbn || "")) return true;
  let sd;
  try { sd = await window.arduino.sistemDurum(); } catch { return true; }
  if (!sd || !sd.gerekli) return true;
  // Tam ekran, kapatılamaz bilgilendirme — kullanıcı bekler, başka butona basamaz.
  modalGoster("Bir kez kurulum yapılıyor",
    "Deneyap kartı için gerekli izin ve <code>pyserial</code> kuruluyor.<br><br>" +
    "<b>Birazdan sistem şifren sorulacak.</b> Açılan kutuya şifreni gir.<br>" +
    "Bu yalnızca ilk seferde olur — sonra bir daha sorulmaz." +
    "<div id='kurulumBar'><div id='kurulumBarDolu' class='belirsiz'></div></div>" +
    "<div id='kurulumBilgi'>izin bekleniyor…</div>");
  durum("Kart erişim izni hazırlanıyor…");
  let hr;
  try { hr = await window.arduino.sistemHazirla(); } catch (e) { hr = { ok: false, hata: e.message }; }
  if (!hr.ok) {
    modalIcerikYaz("İzin " + (hr.iptal ? "verilmedi" : "tamamlanamadı") + ".<br>" +
      "<span class='kucuk'>" + esc(hr.hata || "") + "</span><br><br>" +
      "Deneyap'a derleme/yükleme için bu izin gerekli. Tekrar denemek için yeniden Doğrula'ya bas.");
    modalButonlar([["Kapat", "ikincil", modalKapat]]);
    durum("✗ Sistem izni gerekli", "hata");
    return false;
  }
  modalKapat();
  konsolYaz("✓ İzin hazır, devam ediliyor…");
  return true;
}

// İşlem sürerken Doğrula/Yükle'yi kilitle (art arda / çift tıklama engeli)
function butonlariKilitle(kilit) {
  const a = document.getElementById("btnCevir"), b = document.getElementById("btnYukle");
  if (a) a.disabled = kilit;
  if (b) b.disabled = kilit;
}
let _mesgul = false;
async function mesgulSar(fn) {
  if (_mesgul) return; // zaten bir derleme/yükleme sürüyor
  _mesgul = true; butonlariKilitle(true);
  try { await fn(); } finally { _mesgul = false; butonlariKilitle(false); }
}

function baglantilariKur() {
  document.getElementById("btnCevir").onclick = () => mesgulSar(dogrula);
  document.getElementById("btnYukle").onclick = () => mesgulSar(yukle);

  // activity bar geçişleri
  document.querySelectorAll(".act").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".act").forEach((a) => a.classList.remove("aktif"));
      btn.classList.add("aktif");
      const hedef = btn.dataset.panel;
      document.querySelectorAll(".panel-ic").forEach((p) => {
        p.classList.toggle("gizli", p.dataset.panel !== hedef);
      });
      if (hedef === "kart") { kartPaneliDoldur(); urlYukle(); }
      if (hedef === "kutuphane") libKuruluDoldur();
      if (hedef === "eskiz") eskizDoldur();
    };
  });

  document.getElementById("kartYenile").onclick = kartPaneliDoldur;

  // --- Çalışmalarım (sketchbook) ---
  document.getElementById("eskizYeni").onclick = () => {
    editor.setValue(ORNEK);
    aktifDosya = null;
    document.querySelector(".sekme").textContent = "robot.tr";
    durum("Yeni çalışma — Ctrl+S ile Çalışmalarım'a kaydet", "ok");
  };
  document.getElementById("eskizKlasor").onclick = () => window.robotr.sketchbookKlasorAc();

  // --- ek kart URL'leri (Arduino IDE "Additional Boards Manager URLs" karşılığı) ---
  document.getElementById("urlKaydet").onclick = async () => {
    const ta = document.getElementById("urlAlan");
    const urls = ta.value.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    const btn = document.getElementById("urlKaydet");
    btn.textContent = "kaydediliyor…"; btn.disabled = true;
    durum("Kart URL'leri kaydediliyor, index güncelleniyor…");
    const r = await window.arduino.urlSet(urls);
    btn.textContent = "Kaydet ve güncelle"; btn.disabled = false;
    durum(r.ok ? "✓ URL'ler kaydedildi, kart listesi güncellendi" : "✗ Hata (Zapret?): " + (r.hata || ""), r.ok ? "ok" : "hata");
    if (r.ok) { urlYukle(); kartPaneliDoldur(); }
  };
  document.getElementById("libArama").addEventListener("keydown", (e) => {
    if (e.key === "Enter") libAramaYap(e.target.value.trim());
  });
  document.getElementById("coreArama").addEventListener("keydown", (e) => {
    if (e.key === "Enter") coreAramaYap(e.target.value.trim());
  });

  // --- seri monitör (sekmeye basınca otomatik başlar) ---
  document.querySelectorAll(".ksekme").forEach((s) => {
    s.onclick = () => seriSekmeGec(s.dataset.sekme);
  });
  document.getElementById("btnSeri").onclick = () => seriSekmeGec("seri");
  document.getElementById("btnSeriTemizle").onclick = () => {
    document.getElementById("seriMonitor").textContent = "";
  };
  window.seri.onVeri((d) => {
    const sm = document.getElementById("seriMonitor");
    const dipte = sm.scrollTop + sm.clientHeight >= sm.scrollHeight - 24;
    sm.textContent += d;
    if (dipte) sm.scrollTop = sm.scrollHeight;
  });
  window.seri.onKapandi(() => { const sd = document.getElementById("seriDurum"); if (sd) sd.textContent = "kapandı"; });

  // canlı yükleme çıktısı (alt konsol anlık anlık dolar)
  window.yukleme.onVeri((s) => konsolEkle(s));

  // çekirdek indirme ilerlemesi (modal progress bar + yüzde + hız)
  window.kurulum.onVeri(kurulumIlerleme);

  splitterKur();

  // kart takılınca/çıkınca otomatik algıla (2.5 sn'de bir port kontrolü)
  setInterval(portKontrol, 2500);
  portKontrol();

  // board seçimi
  const kartSec = document.getElementById("kartSec");
  kartSec.onchange = () => durum("Kart seçildi: " + kartSec.value, "ok");

  // port seçimi (2+ kart bağlıysa kullanıcı seçer)
  const portSec = document.getElementById("portSec");
  if (portSec) portSec.onchange = () => { if (portSec.value) durum("Port seçildi: " + portSec.value, "ok"); };
  portSecDoldur();

  // .ino kaydet
  document.getElementById("btnIno").onclick = async () => {
    // sağ paneldeki Arduino kodunu kaydet (elle düzenlenmiş olabilir); boşsa önce üret
    let kod = arduinoEditor.getValue();
    if (!kod.includes("void setup")) { kod = cevirCalistir(); if (!kod) return; }
    const yol = await window.robotr.kaydet({
      icerik: kod, varsayilanAd: "robot.ino",
      uzanti: "ino", baslik: "Arduino kodunu kaydet",
    });
    if (yol) durum("Arduino kodu kaydedildi: " + yol.split("/").pop(), "ok");
  };

  // aç
  document.getElementById("btnAc").onclick = async () => {
    const sonuc = await window.robotr.ac();
    if (!sonuc) return;
    editor.setValue(sonuc.icerik);
    aktifDosya = sonuc.yol;
    const ad = sonuc.yol.split("/").pop();
    document.querySelector(".sekme").textContent = ad;
    durum("Açıldı: " + ad);
  };

  // Ctrl+S -> .tr kaydet (yeni dosyalarda Çalışmalarım klasörünü öner)
  window.addEventListener("keydown", async (e) => {
    if (e.ctrlKey && e.key === "s") {
      e.preventDefault();
      const vad = aktifDosya || ((await window.robotr.sketchbookYol()) + "/robot.tr");
      const yol = await window.robotr.kaydet({
        icerik: editor.getValue(), varsayilanAd: vad,
        uzanti: "tr", baslik: "Türkçe kodu kaydet",
      });
      if (yol) {
        aktifDosya = yol;
        document.querySelector(".sekme").textContent = yol.split("/").pop();
        durum("Kaydedildi: " + yol.split("/").pop(), "ok");
        const ep = document.querySelector(".panel-ic[data-panel='eskiz']");
        if (ep && !ep.classList.contains("gizli")) eskizDoldur();
      }
    }
  });
}

// ---- arduino-cli panelleri ----
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

const CLI_YOK = "<div class='yan-bos'>arduino-cli bulunamadı.<br>Terminalde kur:<br><code>sudo pacman -S arduino-cli</code></div>";

async function kartPaneliDoldur() {
  const el = document.getElementById("kartListe");
  el.innerHTML = "<div class='yan-bos'>yükleniyor…</div>";
  const v = await window.arduino.version();
  if (!v.ok) { el.innerHTML = CLI_YOK; return; }

  let html = "<div class='yan-grup'>BAĞLI KARTLAR</div>";
  const b = await window.arduino.bagliKartlar();
  try {
    const j = JSON.parse(b.stdout || "{}");
    const portlar = j.detected_ports || [];
    if (!portlar.length) html += "<div class='yan-bos'>takılı kart yok</div>";
    else portlar.forEach((p) => {
      const mb = p.matching_boards && p.matching_boards[0];
      if (mb)
        html += `<div class='yan-oge'><b>${esc(mb.name)}</b><div class='kucuk'>${esc(p.port.address)} · ${esc(mb.fqbn)}</div></div>`;
      else
        html += `<div class='yan-oge'><b>Tanınmayan kart</b><div class='kucuk'>${esc(p.port.address)} — kart tipini üstteki menüden seç</div></div>`;
    });
  } catch { html += "<div class='yan-bos'>kart bilgisi okunamadı</div>"; }

  // kurulu çekirdek id'leri
  const kurulu = new Set();
  const c = await window.arduino.coreList();
  try {
    const cj = JSON.parse(c.stdout || "[]");
    const arr = Array.isArray(cj) ? cj : (cj.platforms || []);
    arr.forEach((co) => kurulu.add(co.id || co.ID));
  } catch {}

  // Yalnızca KURULU çekirdekleri göster (kurulmamışların uzun "Kur" listesi kafa karıştırıyordu).
  // Yeni kart kurmak isteyen üstteki "çekirdek ara" kutusundan ekleyebilir.
  html += "<div class='yan-grup'>ÇEKİRDEKLER</div>";
  const kurulular = KURULABILIR.filter(([, id]) => kurulu.has(id));
  if (!kurulular.length) html += "<div class='yan-bos'>kurulu çekirdek yok.<br>Yukarıdan arayıp kurabilirsin.</div>";
  else kurulular.forEach(([ad, id]) => {
    html += `<div class='yan-oge'><b>${esc(ad)}</b><div class='kucuk'>${id}</div>` +
      "<span class='kucuk' style='color:var(--yesil)'>✓ kurulu</span></div>";
  });
  html += "<button class='yan-btn tam' id='coreGuncelleBtn'>↻ Çekirdek listesini güncelle</button>";

  el.innerHTML = html;

  document.getElementById("coreGuncelleBtn").onclick = async () => {
    durum("Çekirdek listesi güncelleniyor…");
    const r = await window.arduino.coreGuncelle();
    durum(r.ok ? "✓ Liste güncellendi" : "✗ Güncelleme hatası (Zapret?)", r.ok ? "ok" : "hata");
    kartPaneliDoldur();
  };
  el.querySelectorAll(".corekur").forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      btn.textContent = "kuruluyor…"; btn.disabled = true;
      durum("Çekirdek kuruluyor: " + id + " (büyük indirme, Zapret açık olsun)…");
      const r = await window.arduino.coreKur(id);
      durum(r.ok ? "✓ Kuruldu: " + id : "✗ Hata: " + (r.hata || ""), r.ok ? "ok" : "hata");
      kartPaneliDoldur();
    };
  });
}

async function libKuruluDoldur() {
  const el = document.getElementById("libListe");
  el.innerHTML = "<div class='yan-bos'>yükleniyor…</div>";
  const v = await window.arduino.version();
  if (!v.ok) { el.innerHTML = CLI_YOK; return; }
  const r = await window.arduino.libList();
  try {
    const j = JSON.parse(r.stdout || "{}");
    const libs = j.installed_libraries || [];
    if (!libs.length) { el.innerHTML = "<div class='yan-bos'>kurulu kütüphane yok.<br>Yukarıdan arayıp kurabilirsin.</div>"; return; }
    el.innerHTML = "<div class='yan-grup'>KURULU</div>" + libs.map((l) => {
      const lib = l.library || l;
      return `<div class='yan-oge'><b>${esc(lib.name)}</b> <span class='kucuk'>${esc(lib.version || "")}</span>` +
        `<button class='yan-btn libkaldir' data-isim="${esc(lib.name)}" title="Kaldır">✕ Kaldır</button></div>`;
    }).join("");
    el.querySelectorAll(".libkaldir").forEach((btn) => {
      btn.onclick = async () => {
        const isim = btn.dataset.isim;
        btn.textContent = "kaldırılıyor…"; btn.disabled = true;
        durum("Kütüphane kaldırılıyor: " + isim + " …");
        const r = await window.arduino.libKaldir(isim);
        durum(r.ok ? "✓ Kaldırıldı: " + isim : "✗ Kaldırılamadı: " + (r.hata || ""), r.ok ? "ok" : "hata");
        libKuruluDoldur();
      };
    });
  } catch { el.innerHTML = "<div class='yan-bos'>okunamadı</div>"; }
}

// Ek kart URL'lerini textarea'ya yükle (config'te kayıtlı kullanıcı URL'leri)
async function urlYukle() {
  const ta = document.getElementById("urlAlan");
  if (!ta) return;
  try { const urls = await window.arduino.urlGet(); ta.value = (urls || []).join("\n"); } catch {}
}

// ---- Çalışmalarım (sketchbook) ----
function eskizTarih(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  const saat = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return "bugün " + saat;
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" }) + " " + saat;
}

async function eskizDoldur() {
  const el = document.getElementById("eskizListe");
  el.innerHTML = "<div class='yan-bos'>yükleniyor…</div>";
  let liste = [];
  try { liste = await window.robotr.sketchbookListe(); } catch {}
  if (!liste.length) {
    el.innerHTML = "<div class='yan-bos'>henüz çalışma yok.<br>+ Yeni çalışma ile başla,<br>Ctrl+S ile kaydet.</div>";
    return;
  }
  el.innerHTML = liste.map((s) =>
    `<div class='yan-oge eskiz-oge' data-yol="${esc(s.yol)}" title="${esc(s.yol)}">` +
    `<b>${esc(s.ad.replace(/\.tr$/i, ""))}</b><div class='kucuk'>${eskizTarih(s.tarih)}</div></div>`).join("");
  el.querySelectorAll(".eskiz-oge").forEach((o) => {
    o.onclick = async () => {
      const r = await window.robotr.sketchbookOku(o.dataset.yol);
      if (!r.ok) { durum("✗ Açılamadı: " + (r.hata || ""), "hata"); return; }
      editor.setValue(r.icerik);
      aktifDosya = o.dataset.yol;
      document.querySelector(".sekme").textContent = o.dataset.yol.split("/").pop();
      durum("Açıldı: " + o.dataset.yol.split("/").pop(), "ok");
    };
  });
}

// ---- ilk açılış kurulum sihirbazı ----
function modalGoster(baslik, icerikHtml) {
  document.getElementById("modalBaslik").textContent = baslik;
  document.getElementById("modalIcerik").innerHTML = icerikHtml;
  document.getElementById("modalButonlar").innerHTML = "";
  document.getElementById("modalArka").classList.remove("gizli");
}
function modalIcerikYaz(html) { document.getElementById("modalIcerik").innerHTML = html; }
function modalButonlar(liste) {
  const c = document.getElementById("modalButonlar");
  c.innerHTML = "";
  liste.forEach(([metin, sinif, fn]) => {
    const b = document.createElement("button");
    b.className = "modal-btn " + (sinif || "");
    b.textContent = metin;
    b.onclick = fn;
    c.appendChild(b);
  });
}
function modalKapat() { document.getElementById("modalArka").classList.add("gizli"); }

async function kurulumSihirbazi() {
  const d = await window.arduino.durum();

  if (!d.cliVar) {
    modalGoster("arduino-cli gerekli",
      "Kart yükleme ve kütüphane özellikleri için <b>arduino-cli</b> kurulu olmalı.<br><br>" +
      "Terminalde:<br><code>sudo pacman -S arduino-cli</code><br><br>" +
      "Kurduktan sonra uygulamayı yeniden başlat.");
    modalButonlar([["Tamam", "ikincil", modalKapat]]);
    return;
  }

  const kartlar = d.kartlar || [];

  // 1) DENEYAP otomatik kurulur (eksikse, sormadan — ana hedef kart)
  const deneyap = kartlar.find((k) => k.id === "deneyap:esp32");
  if (deneyap && !deneyap.kurulu) {
    modalGoster("Deneyap çekirdeği kuruluyor",
      "Deneyap kartları için gerekli çekirdek indiriliyor.<br>" +
      "<b>Bu yalnızca ilk açılışta bir kez olur.</b> İnternet hızına göre birkaç dakika sürebilir — " +
      "pencereyi kapatma, donmuş değil." +
      "<div id='kurulumBar'><div id='kurulumBarDolu'></div></div><div id='kurulumBilgi'>başlıyor…</div>" +
      "<span class='kucuk'>GitHub'dan iniyor. Lütfen Bekle!</span>");
    kurulumHizReset();
    await window.arduino.coreGuncelle();
    const r = await window.arduino.coreKur("deneyap:esp32");
    if (!r.ok) {
      modalIcerikYaz("Deneyap kurulamadı:<br><span class='kucuk'>" + esc(r.hata || "") +
        "</span><br><br>Zapret açıkken yeniden başlatınca tekrar denenir.");
      modalButonlar([["Kapat", "ikincil", modalKapat]]);
      return;
    }
    boardSelectorDoldur(); // Deneyap kartları dropdown'a düşsün
  }

  // Diğer kartlar (ESP32/ESP8266/Arduino) artık SORULMAZ — gerekirse kullanıcı
  // Kart Yöneticisi'nden ekler. Deneyap zaten otomatik kuruldu, gerisi gereksiz soru.
  modalKapat();
  durum("Hazır ✓", "ok");
}

// Sistem izinleri (seri port + pyserial) eksikse bir kez pkexec ile kalıcı çözer.
// Sihirbazın sonunda çağrılır; gerek yoksa sadece modalı kapatır.
async function sistemHazirlikKontrol() {
  let d;
  try { d = await window.arduino.sistemDurum(); } catch { modalKapat(); return; }
  if (!d || !d.gerekli) { modalKapat(); return; }

  modalGoster("Son adım: kart erişim izni",
    "Kartlara yükleme yapabilmek için <b>bir kez</b> sistem izni gerekiyor:" +
    "<br>• USB port erişimi" + (d.pyserial ? "" : "<br>• Deneyap için gerekli <code>pyserial</code>") +
    "<br><br>Onaylayınca sistem şifren sorulacak. Bu yalnızca ilk kurulumda gerekir, " +
    "bir daha sorulmaz.");
  modalButonlar([
    ["İzin ver ve hazırla", "", async () => {
      modalIcerikYaz("İzin uygulanıyor… birazdan şifre kutusu açılır." +
        "<div id='kurulumBar'><div id='kurulumBarDolu' style='width:60%'></div></div>" +
        "<div id='kurulumBilgi'>bekleniyor…</div>");
      const r = await window.arduino.sistemHazirla();
      if (r.ok) {
        modalIcerikYaz("✓ Hazır! Artık kartlara yükleme yapabilirsin.");
        modalButonlar([["Tamam", "", modalKapat]]);
        durum("Sistem hazır ✓", "ok");
      } else {
        modalIcerikYaz((r.iptal ? "İzin verilmedi." : "İzin tamamlanamadı:") +
          "<br><span class='kucuk'>" + esc(r.hata || "") + "</span><br><br>" +
          "İzin vermeden de kullanabilirsin ama Deneyap'a yükleme çalışmayabilir. " +
          "Sonra tekrar denemek için uygulamayı yeniden başlat.");
        modalButonlar([["Kapat", "ikincil", modalKapat]]);
        durum("Sistem izni atlandı", "");
      }
    }],
    ["Şimdi değil", "ikincil", modalKapat],
  ]);
}

// --- çekirdek indirme ilerlemesi ---
// arduino-cli "<paket> 5.2 MiB / 50 MiB  10%" satırlarını (\r) parse eder
let _kByte = 0, _kZaman = 0;
function kurulumHizReset() { _kByte = 0; _kZaman = 0; }
function kurulumIlerleme(s) {
  const son = s.split(/[\r\n]/).filter(Boolean).pop() || "";
  const m = son.match(/([\d.]+\s*[KMGT]?i?B)\s*\/\s*([\d.]+\s*[KMGT]?i?B)\s+([\d.]+)\s*%/);
  if (!m) return;
  const indirilen = m[1].trim(), toplam = m[2].trim(), yuzde = parseFloat(m[3]);
  const bar = document.getElementById("kurulumBarDolu");
  const bilgi = document.getElementById("kurulumBilgi");
  if (bar) bar.style.width = yuzde + "%";
  const simdi = Date.now(), byte = byteCevir(indirilen);
  let hiz = "";
  if (_kZaman && simdi > _kZaman && byte >= _kByte) {
    const bps = (byte - _kByte) / ((simdi - _kZaman) / 1000);
    if (bps > 0) hiz = "  •  " + hizFormat(bps);
  }
  _kByte = byte; _kZaman = simdi;
  if (bilgi) bilgi.textContent = `${indirilen} / ${toplam}  •  %${yuzde.toFixed(0)}${hiz}`;
}
function byteCevir(str) {
  const m = str.match(/([\d.]+)\s*([KMGT]?)i?B/);
  if (!m) return 0;
  const c = { "": 1, K: 1024, M: 1048576, G: 1073741824 }[m[2]] || 1;
  return parseFloat(m[1]) * c;
}
function hizFormat(bps) {
  if (bps > 1048576) return (bps / 1048576).toFixed(1) + " MB/s";
  if (bps > 1024) return (bps / 1024).toFixed(0) + " KB/s";
  return Math.round(bps) + " B/s";
}

// --- sürüklenebilir panel ayraçları ---
function splitterKur() {
  // yatay ayraç: sol/sağ editör genişliği
  const gy = document.getElementById("gutterY");
  const sol = document.getElementById("solEditor");
  const bolme = document.getElementById("editorBolme");
  gy.addEventListener("mousedown", (e) => {
    e.preventDefault();
    const baslaX = e.clientX, solGen = sol.getBoundingClientRect().width, toplam = bolme.getBoundingClientRect().width;
    document.body.style.cursor = "col-resize";
    const hareket = (ev) => {
      const yeni = Math.max(180, Math.min(toplam - 180, solGen + (ev.clientX - baslaX)));
      sol.style.flex = "0 0 " + yeni + "px";
    };
    const birak = () => {
      document.removeEventListener("mousemove", hareket);
      document.removeEventListener("mouseup", birak);
      document.body.style.cursor = "";
    };
    document.addEventListener("mousemove", hareket);
    document.addEventListener("mouseup", birak);
  });

  // dikey ayraç: alt konsol yüksekliği
  const gd = document.getElementById("gutterD");
  const konsol = document.getElementById("konsolBolum");
  gd.addEventListener("mousedown", (e) => {
    e.preventDefault();
    const baslaY = e.clientY, konYuk = konsol.getBoundingClientRect().height;
    document.body.style.cursor = "row-resize";
    const hareket = (ev) => {
      konsol.style.height = Math.max(80, Math.min(640, konYuk - (ev.clientY - baslaY))) + "px";
    };
    const birak = () => {
      document.removeEventListener("mousemove", hareket);
      document.removeEventListener("mouseup", birak);
      document.body.style.cursor = "";
    };
    document.addEventListener("mousemove", hareket);
    document.addEventListener("mouseup", birak);
  });
}

// --- seri monitör yardımcıları ---
// Seri sekmesine geçince otomatik başlar; Çıktı'ya geçince durur (port serbest kalır).
function seriSekmeGec(hangi) {
  document.querySelectorAll(".ksekme").forEach((s) => s.classList.toggle("aktif", s.dataset.sekme === hangi));
  document.getElementById("konsol").classList.toggle("gizli", hangi !== "cikti");
  document.getElementById("seriMonitor").classList.toggle("gizli", hangi !== "seri");
  document.getElementById("seriKontrol").classList.toggle("acik", hangi === "seri");
  if (hangi === "seri") seriBaslat();
  else seriDurdur();
}

// Toolbar'daki port seçicide kullanıcının seçtiği port (boşsa null)
function aktifPort() {
  const sel = document.getElementById("portSec");
  return sel && sel.value ? sel.value : null;
}

async function bagliPortBul() {
  // 1) Kullanıcı port seçtiyse ona saygı duy (2+ kart senaryosu)
  const secili = aktifPort();
  if (secili) return secili;
  // 2) Seçim yoksa otomatik bul (tek kart senaryosu)
  try {
    const b = await window.arduino.bagliKartlar();
    const j = JSON.parse(b.stdout || "{}");
    const portlar = j.detected_ports || [];
    const eslesen = portlar.find((x) => x.matching_boards && x.matching_boards.length);
    const seri = portlar.find((x) => x.port && x.port.protocol === "serial");
    const sec = eslesen || seri;
    return sec ? sec.port.address : null;
  } catch { return null; }
}

// Toolbar port seçiciyi bağlı seri portlarla doldur (mevcut seçimi korur)
async function portSecDoldur() {
  const sel = document.getElementById("portSec");
  if (!sel) return;
  const onceki = sel.value;
  let portlar = [];
  try {
    const b = await window.arduino.bagliKartlar();
    const j = JSON.parse(b.stdout || "{}");
    portlar = (j.detected_ports || []).filter((p) => p.port && p.port.protocol === "serial");
  } catch {}
  if (!portlar.length) { sel.innerHTML = "<option value=''>port yok</option>"; return; }
  sel.innerHTML = portlar.map((p) => {
    const adr = p.port.address;
    const mb = p.matching_boards && p.matching_boards[0];
    const etiket = mb ? `${mb.name} · ${adr}` : adr;
    return `<option value="${esc(adr)}">${esc(etiket)}</option>`;
  }).join("");
  // önceki seçim hâlâ takılıysa koru; değilse ilk port otomatik seçili kalır
  if (portlar.some((p) => p.port.address === onceki)) sel.value = onceki;
}

async function seriBaslat() {
  const sd = document.getElementById("seriDurum");
  const port = await bagliPortBul();
  if (!port) { if (sd) sd.textContent = "kart yok — USB'yi kontrol et"; return; }
  // baud'u koddan otomatik al ("seri başlat [baud]") — çöp karakteri önler
  const m = editor.getValue().match(/seri başlat\s*\(?\s*(\d+)/);
  const baud = m ? m[1] : "9600";
  document.getElementById("seriMonitor").textContent += `\n--- ${port} @ ${baud} baud ---\n`;
  const r = await window.seri.baslat({ port, baud });
  if (sd) sd.textContent = r.ok ? "🟢 " + port + " @ " + baud : "başlatılamadı: " + (r.hata || "");
}

async function seriDurdur() {
  await window.seri.durdur();
  const sd = document.getElementById("seriDurum");
  if (sd) sd.textContent = "durduruldu";
}

// Kart takılma/çıkma otomatik algılama
let _sonPortImza = null;
async function portKontrol() {
  let imza = "";
  try {
    const b = await window.arduino.bagliKartlar();
    if (!b.ok) return;
    const j = JSON.parse(b.stdout || "{}");
    imza = (j.detected_ports || []).map((p) => p.port.address).join(",");
  } catch { return; }
  if (imza === _sonPortImza) return;
  const ilkTarama = _sonPortImza === null;
  _sonPortImza = imza;
  // kart paneli açıksa listeyi tazele
  const kartPanel = document.querySelector(".panel-ic[data-panel='kart']");
  if (kartPanel && !kartPanel.classList.contains("gizli")) kartPaneliDoldur();
  portSecDoldur(); // toolbar port seçiciyi güncel tut
  if (!ilkTarama) durum(imza ? "🔌 Kart algılandı: " + imza : "Kart çıkarıldı", imza ? "ok" : "");
}

// Kart Yöneticisi'nde çekirdek arama (arduino-cli core search)
async function coreAramaYap(q) {
  const el = document.getElementById("kartListe");
  if (!q) return kartPaneliDoldur();
  el.innerHTML = "<div class='yan-bos'>aranıyor…</div>";
  const r = await window.arduino.coreAra(q);
  if (!r.ok) { el.innerHTML = CLI_YOK; return; }
  try {
    const j = JSON.parse(r.stdout || "{}");
    const plats = (j.platforms || []).slice(0, 30);
    if (!plats.length) { el.innerHTML = "<div class='yan-bos'>sonuç yok.<br>Kart listesi güncel değilse ↻ Yenile'ye bas;<br>özel kart için aşağıdan URL ekle.</div>"; return; }
    el.innerHTML = "<div class='yan-grup'>SONUÇLAR (" + plats.length + ")</div>" + plats.map((p) => {
      const id = p.id || p.ID || "";
      const ver = p.latest_version || (typeof p.latest === "string" ? p.latest : "");
      let ad = id;
      if (p.releases && ver && p.releases[ver] && p.releases[ver].name) ad = p.releases[ver].name;
      else if (p.name) ad = p.name;
      return `<div class='yan-oge'><b>${esc(ad)}</b><div class='kucuk'>${esc(id)} ${esc(ver)}</div>` +
        `<button class='yan-btn corekur' data-id="${esc(id)}">Kur</button></div>`;
    }).join("");
    el.querySelectorAll(".corekur").forEach((btn) => {
      btn.onclick = async () => {
        const id = btn.dataset.id;
        btn.textContent = "kuruluyor…"; btn.disabled = true;
        durum("Çekirdek kuruluyor: " + id + " (büyük indirme, Zapret açık olsun)…");
        const res = await window.arduino.coreKur(id);
        btn.textContent = res.ok ? "✓ kuruldu" : "✗ hata";
        durum(res.ok ? "✓ Kuruldu: " + id : "✗ Hata: " + (res.hata || ""), res.ok ? "ok" : "hata");
      };
    });
  } catch { el.innerHTML = "<div class='yan-bos'>okunamadı</div>"; }
}

async function libAramaYap(q) {
  const el = document.getElementById("libListe");
  if (!q) return libKuruluDoldur();
  el.innerHTML = "<div class='yan-bos'>aranıyor…</div>";
  const r = await window.arduino.libAra(q);
  if (!r.ok) { el.innerHTML = CLI_YOK; return; }
  try {
    const j = JSON.parse(r.stdout || "{}");
    const libs = (j.libraries || []).slice(0, 30);
    if (!libs.length) { el.innerHTML = "<div class='yan-bos'>sonuç yok</div>"; return; }
    el.innerHTML = "<div class='yan-grup'>SONUÇLAR (" + libs.length + ")</div>" + libs.map((l) => {
      const ver = l.latest ? l.latest.version : "";
      const cumle = l.latest && l.latest.sentence ? l.latest.sentence : "";
      return `<div class='yan-oge'>
        <b>${esc(l.name)}</b> <span class='kucuk'>${esc(ver)}</span>
        <div class='kucuk'>${esc(cumle)}</div>
        <button class='yan-btn libkur' data-isim="${esc(l.name)}">Kur</button>
      </div>`;
    }).join("");
    el.querySelectorAll(".libkur").forEach((btn) => {
      btn.onclick = async () => {
        const isim = btn.dataset.isim;
        btn.textContent = "kuruluyor…"; btn.disabled = true;
        durum("Kütüphane kuruluyor: " + isim);
        const res = await window.arduino.libKur(isim);
        btn.textContent = res.ok ? "✓ kuruldu" : "✗ hata";
        durum(res.ok ? "Kuruldu: " + isim : "Kurulum hatası: " + (res.hata || ""), res.ok ? "ok" : "hata");
      };
    });
  } catch { el.innerHTML = "<div class='yan-bos'>okunamadı</div>"; }
}
