// main.js - Electron ana süreç
const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const fs = require("fs");
const path = require("path");
const { execFile, spawn } = require("child_process");
const os = require("os");

// Paketlenmiş .deb'de arduino-cli gömülü gelir (resources/); geliştirmede PATH'ten
const ARDUINO_CLI = app.isPackaged
  ? path.join(process.resourcesPath, "arduino-cli")
  : "arduino-cli";

let monitorProc = null; // canlı seri monitör süreci

function monitorDurdur() {
  if (monitorProc) { try { monitorProc.kill(); } catch {} monitorProc = null; }
}

// arduino-cli'yi çalıştıran ortak sarmalayıcı
function arduinoCli(args) {
  return new Promise((resolve) => {
    execFile(ARDUINO_CLI, args, { maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err && err.code === "ENOENT") {
        resolve({ ok: false, bulunamadi: true, hata: "arduino-cli kurulu değil" });
      } else if (err) {
        resolve({ ok: false, hata: (stderr || err.message), stdout });
      } else {
        resolve({ ok: true, stdout });
      }
    });
  });
}

// Kurulabilir tüm çekirdekler — kullanıcı açılışta seçer
const TUM_CORE = [
  ["Arduino (Uno / Nano / Mega)", "arduino:avr"],
  ["Deneyap (Kart 1A / Mini)", "deneyap:esp32"],
  ["ESP32", "esp32:esp32"],
  ["ESP8266 (NodeMCU)", "esp8266:esp8266"],
];
const BOARD_URLS = [
  "https://raw.githubusercontent.com/deneyapkart/deneyapkart-arduino-core/master/package_deneyapkart_index.json",
  "https://espressif.github.io/arduino-esp32/package_esp32_index.json",
  "https://arduino.esp8266.com/stable/package_esp8266com_index.json",
];

// arduino-cli config'e board manager URL'lerini ekle (idempotent)
async function cliSetup() {
  const v = await arduinoCli(["version"]);
  if (!v.ok) return;
  await arduinoCli(["config", "init"]); // zaten varsa hata verir, önemsiz
  await arduinoCli(["config", "set", "board_manager.additional_urls", ...BOARD_URLS]);
}

async function kuruluCoreIdler() {
  const r = await arduinoCli(["core", "list", "--format", "json"]);
  if (!r.ok) return [];
  try {
    const cj = JSON.parse(r.stdout || "[]");
    const arr = Array.isArray(cj) ? cj : (cj.platforms || []);
    return arr.map((c) => c.id || c.ID).filter(Boolean);
  } catch { return []; }
}

function pencereOlustur() {
  const win = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#1e1e1e",
    icon: path.join(__dirname, "docs", "logo.png"),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // preload'un transpiler.js'i require edebilmesi için
    },
  });
  win.setMenuBarVisibility(false);
  win.loadFile("index.html");
}

app.whenReady().then(() => {
  pencereOlustur();
  cliSetup();
});

app.on("window-all-closed", () => {
  monitorDurdur();
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) pencereOlustur();
});

// --- dosya kaydet ---
ipcMain.handle("kaydet", async (_e, { icerik, varsayilanAd, uzanti, baslik }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: baslik,
    defaultPath: varsayilanAd,
    filters: [{ name: uzanti.toUpperCase(), extensions: [uzanti] }],
  });
  if (canceled || !filePath) return null;
  fs.writeFileSync(filePath, icerik, "utf-8");
  return filePath;
});

// --- dosya aç ---
ipcMain.handle("ac", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Türkçe kod aç",
    filters: [{ name: "RoboTR", extensions: ["tr"] }, { name: "Tümü", extensions: ["*"] }],
    properties: ["openFile"],
  });
  if (canceled || !filePaths.length) return null;
  return { yol: filePaths[0], icerik: fs.readFileSync(filePaths[0], "utf-8") };
});

// --- arduino-cli köprüleri ---
ipcMain.handle("ar-version",     ()        => arduinoCli(["version"]));
ipcMain.handle("ar-bagli",       ()        => arduinoCli(["board", "list", "--format", "json"]));
ipcMain.handle("ar-board-listall", ()      => arduinoCli(["board", "listall", "--format", "json"]));
ipcMain.handle("ar-core-list",   ()        => arduinoCli(["core", "list", "--format", "json"]));
ipcMain.handle("ar-lib-list",    ()        => arduinoCli(["lib", "list", "--format", "json"]));
ipcMain.handle("ar-lib-search",  (_e, q)   => arduinoCli(["lib", "search", q, "--format", "json"]));
ipcMain.handle("ar-lib-install", (_e, isim) => arduinoCli(["lib", "install", isim]));
ipcMain.handle("ar-core-update",  ()       => arduinoCli(["core", "update-index"]));
ipcMain.handle("ar-core-install", async (_e, id) => {
  const win = BrowserWindow.getAllWindows()[0];
  const yaz = (s) => { if (win && !win.isDestroyed()) win.webContents.send("kurulum-veri", s); };
  return arduinoCliStream(["core", "install", id], yaz); // \r progress canlı akar
});
ipcMain.handle("ar-core-search",  (_e, q)  => arduinoCli(["core", "search", q, "--format", "json"]));

// Türkçe koddan üretilen Arduino kodunu geçici sketch klasörüne yaz
function geciciSketch(kod) {
  const dir = path.join(os.tmpdir(), "robotr_sketch");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "robotr_sketch.ino"), kod, "utf-8");
  return dir;
}
// üretilen koddaki #include'lara göre gereken Arduino kütüphanesi
const LIB_ESLEME = { "LiquidCrystal.h": "LiquidCrystal", "Servo.h": "Servo" };

async function kuruluLibAdlari() {
  const r = await arduinoCli(["lib", "list", "--format", "json"]);
  if (!r.ok) return new Set();
  try {
    const j = JSON.parse(r.stdout || "{}");
    return new Set((j.installed_libraries || []).map((l) => (l.library || l).name));
  } catch { return new Set(); }
}

// kuruluysa atla, değilse kurmayı dene; kurulamayan kütüphane adlarını döndür
async function eksikKutuphaneler(kod) {
  const kurulu = await kuruluLibAdlari();
  const eksik = [];
  for (const [header, lib] of Object.entries(LIB_ESLEME)) {
    if (kod.includes("<" + header + ">") && !kurulu.has(lib)) {
      const r = await arduinoCli(["lib", "install", lib]);
      if (!r.ok) eksik.push(lib);
    }
  }
  return eksik;
}

function kutuphaneHatasi(eksik) {
  return {
    ok: false,
    hata: `Gerekli kütüphane kurulu değil ve indirilemedi: ${eksik.join(", ")}.\n` +
      `İnternet/Zapret'i kontrol et ya da sol menüden Kütüphane Yöneticisi'nde bu kütüphaneyi arayıp kur.`,
  };
}

ipcMain.handle("ar-compile", async (_e, { fqbn, kod }) => {
  const eksik = await eksikKutuphaneler(kod);
  if (eksik.length) return kutuphaneHatasi(eksik);
  return arduinoCli(["compile", "--fqbn", fqbn, geciciSketch(kod)]);
});
// esptool compression bazı ESP flash çiplerinde yüklemeyi yarıda kesiyor.
// Çözüm: upload pattern'ini platform.txt'ten okuyup sıkıştırmayı kapat.
//  - ESP8266 (upload.py): write_flash -> write_flash --no-compress
//  - ESP32 / Deneyap (esptool): -z (compress) -> -u (no-compress)
function noCompressProps(fqbn) {
  let coreDir, prop, donustur;
  if (fqbn.startsWith("esp8266:")) {
    coreDir = "esp8266/hardware/esp8266";
    prop = "tools.esptool.upload.pattern";
    donustur = (p) => (p.includes("--no-compress") ? null : p.replace("write_flash", "write_flash --no-compress"));
  } else if (fqbn.startsWith("esp32:")) {
    coreDir = "esp32/hardware/esp32";
    prop = "tools.esptool_py.upload.pattern_args";
    donustur = (p) => (p.includes(" -u ") ? null : p.replace(" -z ", " -u "));
  } else if (fqbn.startsWith("deneyap:")) {
    coreDir = "deneyap/hardware/esp32";
    prop = "tools.esptool_py.upload.pattern_args";
    donustur = (p) => (p.includes(" -u ") ? null : p.replace(" -z ", " -u "));
  } else {
    return [];
  }
  try {
    const base = path.join(os.homedir(), ".arduino15/packages", coreDir);
    const surum = fs.readdirSync(base).filter((d) => /^\d/.test(d)).sort().pop();
    const pt = fs.readFileSync(path.join(base, surum, "platform.txt"), "utf8");
    const satir = pt.split(/\r?\n/).find((l) => l.startsWith(prop + "="));
    if (!satir) return [];
    const deger = donustur(satir.slice(prop.length + 1));
    if (!deger) return [];
    return ["--upload-property", prop + "=" + deger];
  } catch { return []; }
}

// arduino-cli'yi canlı (stream) çalıştır; her çıktı parçası onVeri ile gönderilir
function arduinoCliStream(args, onVeri) {
  return new Promise((resolve) => {
    let p;
    try { p = spawn(ARDUINO_CLI, args); }
    catch (e) { return resolve({ ok: false, hata: e.message }); }
    let buf = "";
    const gonder = (d) => { const s = d.toString(); buf += s; onVeri(s); };
    p.stdout.on("data", gonder);
    p.stderr.on("data", gonder);
    p.on("error", (e) => resolve({ ok: false, hata: e.message, stdout: buf }));
    p.on("close", (code) =>
      resolve({ ok: code === 0, stdout: buf, hata: code === 0 ? "" : "Yükleme başarısız (çıkış kodu " + code + ")" }));
  });
}

ipcMain.handle("ar-upload", async (_e, { fqbn, port, kod }) => {
  monitorDurdur(); // seri monitör açıksa portu serbest bırak (yoksa upload çakışır)
  const win = BrowserWindow.getAllWindows()[0];
  const yaz = (s) => { if (win && !win.isDestroyed()) win.webContents.send("upload-veri", s); };
  const eksik = await eksikKutuphaneler(kod);
  if (eksik.length) return kutuphaneHatasi(eksik);
  const sketchDir = geciciSketch(kod);
  const ekstra = noCompressProps(fqbn);
  if (ekstra.length) {
    // compile --upload, --upload-property kabul etmiyor → derle + ayrı yükle (no-compress)
    const buildDir = path.join(os.tmpdir(), "robotr_build");
    yaz("⚙ Derleniyor…\n");
    const c = await arduinoCli(["compile", "--fqbn", fqbn, "--output-dir", buildDir, sketchDir]);
    if (!c.ok) { yaz("✗ Derleme hatası:\n" + (c.hata || "")); return c; }
    yaz("⬇ Karta yükleniyor (" + port + ")…\n");
    return arduinoCliStream(["upload", "--fqbn", fqbn, "-p", port, "--input-dir", buildDir, ...ekstra, sketchDir], yaz);
  }
  yaz("⚙ Derleniyor ve karta yükleniyor (" + port + ")…\n");
  return arduinoCliStream(["compile", "--fqbn", fqbn, "--upload", "-p", port, sketchDir], yaz);
});

// --- canlı seri monitör (arduino-cli monitor) ---
ipcMain.handle("monitor-baslat", (_e, { port, baud }) => {
  monitorDurdur();
  try {
    monitorProc = spawn(ARDUINO_CLI, ["monitor", "-p", port, "--config", "baudrate=" + (baud || 9600)]);
  } catch (err) {
    return { ok: false, hata: err.message };
  }
  const win = BrowserWindow.getAllWindows()[0];
  const gonder = (d) => { if (win && !win.isDestroyed()) win.webContents.send("monitor-veri", d.toString()); };
  monitorProc.stdout.on("data", gonder);
  monitorProc.stderr.on("data", gonder);
  monitorProc.on("error", (e) => gonder("[hata] " + e.message + "\n"));
  monitorProc.on("close", () => {
    if (win && !win.isDestroyed()) win.webContents.send("monitor-kapandi");
    monitorProc = null;
  });
  return { ok: true };
});
ipcMain.handle("monitor-durdur", () => { monitorDurdur(); return { ok: true }; });

// ilk açılış durumu: cli var mı, zorunlu eksikler, opsiyonel durumu
ipcMain.handle("ar-durum", async () => {
  const v = await arduinoCli(["version"]);
  if (!v.ok) return { cliVar: false };
  await cliSetup();
  const idler = await kuruluCoreIdler();
  return {
    cliVar: true,
    kartlar: TUM_CORE.map(([ad, id]) => ({ ad, id, kurulu: idler.includes(id) })),
  };
});
