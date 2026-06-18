![RoboTR](docs/banner.png)

> Türkçe robotik kodlama dili ve masaüstü IDE'si

![RoboTR arayüzü](docs/screenshot.png)

RoboTR, Türkçe yazılan kodu otomatik olarak **Arduino C++'a çevirir, derler ve karta yükler**. Robotik kodlama derslerinde öğrencilerin İngilizce söz dizimiyle boğuşmadan, kendi dillerinde donanım programlamayı öğrenmesi için tasarlandı.

Öğrenci `if (digitalRead(buton1) == 1)` yerine `eğer buton1 == 1` yazar; RoboTR gerisini halleder — kütüphaneyi ekler, derler, ESP8266/ESP32/Deneyap/Arduino kartına yükler.

## ✨ Özellikler

**Dil**
- Bileşenler: LED, buton, potansiyometre, motor, servo, buzzer, LCD, ultrasonik mesafe sensörü (HC-SR04), RGB LED
- Kontrol akışı: `eğer / değilse eğer / değilse`, `tekrarla`, değişken (`sayı`), atama
- Analog G/Ç: `oku` (giriş tipine göre otomatik `analogRead`/`digitalRead`), `ölçekle` (map), PWM (`parlak`)
- Seri monitör: `seri başlat`, `seri yaz`, `seri yazdır`
- Akıllı yardımlar: gerekli `#include` otomatik eklenir, koşulda tek `=` otomatik `==` olur, girişler otomatik okunur, ESP8266 pin isimleri (`D1`, `D2`, `A0`) desteklenir

**IDE**
- Çift panel: solda Türkçe kod (Monaco editör), sağda otomatik üretilen — ve düzenlenebilir — Arduino kodu
- Otomatik tamamlama (Tab), söz dizimi renklendirme, anlaşılır **Türkçe hata mesajları**
- Sürüklenebilir paneller, komut paleti (kategorili)
- **Kart Yöneticisi** ve **Kütüphane Yöneticisi** (arduino-cli üzerinden)
- Derle + karta yükle (canlı çıktı), otomatik kart algılama
- **Canlı seri monitör** (sekmeye basınca otomatik başlar)

## 🔌 Desteklenen Kartlar

| Aile | Kartlar |
|------|---------|
| Arduino AVR | Uno, Nano, Mega 2560 |
| ESP32 | ESP32 Dev Module |
| ESP8266 | NodeMCU |
| Deneyap | Kart 1A, Kart 1A v2, Mini |

ESP yüklemelerinde sıkıştırma otomatik kapatılır (`--no-compress`) — yarım kalan flash sorununa karşı.

## 📝 Örnek

```
# Potansiyometreyle LED kontrolü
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
```

RoboTR bunu otomatik şu Arduino koduna çevirir, derler ve karta yükler:

```cpp
const int pot1 = A0;
const int led1 = 13;
int deger;

void setup() {
  pinMode(led1, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  deger = analogRead(pot1);
  deger = map(deger, 0, 1023, 0, 255);
  Serial.println(deger);
  if (deger > 200) {
    digitalWrite(led1, HIGH);
  } else {
    digitalWrite(led1, LOW);
  }
}
```

## 📖 Komut Referansı

**Tanımlar**
| Türkçe | Açıklama |
|--------|----------|
| `led tanımla led1 = 13` | LED pini |
| `buton tanımla buton1 = 2` | Buton (giriş) |
| `pot tanımla pot1 = A0` | Potansiyometre |
| `motor tanımla m = 5, 6, 9` | DC motor (yön1, yön2, hız) |
| `servo tanımla kol = 9` | Servo motor |
| `buzzer tanımla zil = 8` | Buzzer |
| `lcd tanımla ekran = 12,11,5,4,3,2` | LCD (rs,en,d4,d5,d6,d7) |
| `mesafe tanımla m = 9, 8` | HC-SR04 (trig, echo) |
| `rgb tanımla r = 9, 10, 11` | RGB LED (R, G, B) |
| `sayı deger = 0` | Değişken |

**Eylemler**
| Türkçe | Karşılığı |
|--------|-----------|
| `led1 yan` / `led1 sön` | LED aç / kapat |
| `led1 parlak 128` | PWM parlaklık |
| `m ilerle 255` / `m geri 255` / `m dur` | Motor |
| `kol dön 90` | Servo açı |
| `zil öt 1000` / `zil sus` | Buzzer |
| `ekran yaz "Merhaba"` / `ekran imleç 0 1` / `ekran temizle` | LCD |
| `r renk 255 0 0` | RGB renk |

**Kontrol & Değer**
| Türkçe | Karşılığı |
|--------|-----------|
| `eğer X > Y` … `değilse eğer …` … `değilse` … `bitir` | Koşul |
| `tekrarla 3` … `bitir` | Döngü |
| `deger = oku pot1` | Değer oku |
| `deger = ölçekle deger 0 1023 0 255` | map |
| `deger = rastgele 2 7` | random |
| `bekle 1000` | delay (ms) |
| `seri yaz X` / `seri yazdır X` | println / print |

## 🚀 Kurulum

### Hazır paket (Pardus / Debian / Ubuntu) — önerilen

[Releases](../../releases) sayfasından `.deb` dosyasını indir ve kur:

```bash
sudo apt install ./robotr-ide_*.deb
```

**arduino-cli pakete gömülüdür** — ayrıca kurmana gerek yok, internet bile gerekmez. Kurulum sonrası uygulamayı menüden **RoboTR** ile aç. İlk açılışta gerekli çekirdekleri (Arduino AVR, Deneyap) kurmayı önerir; ESP32/ESP8266 isteğe bağlıdır.

### Kaynaktan (geliştirici)

**Gereksinimler:** Node.js 18+, [arduino-cli](https://arduino.github.io/arduino-cli/)

```bash
git clone https://github.com/selmancuzdan42/roboTR.git
cd roboTR
npm install
npm start
```

`.deb` paketi üretmek için (arduino-cli kurulu olmalı, otomatik gömülür):
```bash
npm run dist     # dist/robotr-ide_*.deb
```

## 🛠 Teknoloji

Electron · Monaco Editor · arduino-cli · Node.js

## 📄 Lisans

[MIT](LICENSE) © Selman Cüzdan
