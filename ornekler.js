// Hazır örnek kodlar (Arduino IDE "Examples" karşılığı).
// Kategori -> [ [ad, RoboTR kodu], ... ]. Hepsi çalışan, derlenebilir örneklerdir.
const ORNEKLER = {
  "Başlangıç": [
    ["LED Yak-Söndür (Blink)", `# LED'i yak, 1 saniye bekle, söndür — sürekli tekrarlar
led tanımla led1 = 13

led1 yan
bekle 1000
led1 sön
bekle 1000
`],
    ["Butonla LED", `# Butona basılıyken LED yanar
led tanımla led1 = 13
buton tanımla buton1 = 2

eğer buton1 == 1
    led1 yan
değilse
    led1 sön
bitir
`],
    ["Buzzer Bip", `# Buzzer kısa bir bip çalar
buzzer tanımla zil = 8

zil öt 1000
bekle 200
zil sus
bekle 800
`],
  ],
  "Işık & Ekran": [
    ["Potansiyometre ile Parlaklık", `# Potansiyometre çevirerek LED parlaklığını ayarla
sayı deger
pot tanımla pot1 = A0
led tanımla led1 = 9

deger = oku pot1
deger = ölçekle deger 0 1023 0 255
led1 parlak deger
`],
    ["LCD'ye Yazı", `# LCD ekrana iki satır yazı yaz
lcd tanımla ekran = 12,11,5,4,3,2

ekran yaz "Merhaba RoboTR"
ekran imleç 0 1
ekran yaz "Selam Dunya"
`],
    ["Trafik Işığı", `# Kırmızı - sarı - yeşil sırayla yanar
led tanımla kirmizi = 11
led tanımla sari = 12
led tanımla yesil = 13

kirmizi yan
bekle 3000
kirmizi sön
sari yan
bekle 1000
sari sön
yesil yan
bekle 3000
yesil sön
`],
    ["RGB Renk Geçişi", `# RGB LED kırmızı, yeşil, mavi olur
rgb tanımla led = 9, 10, 11

led renk 255 0 0
bekle 500
led renk 0 255 0
bekle 500
led renk 0 0 255
bekle 500
`],
  ],
  "Sensörler": [
    ["Mesafe Ölç (Seri Monitör)", `# Mesafeyi ölç ve seri monitöre yaz
sayı uzaklik
mesafe tanımla sensor = 9, 8
seri başlat

uzaklik = oku sensor
seri yazdır "Mesafe: "
seri yaz uzaklik
bekle 500
`],
    ["Park Sensörü", `# Engel yakınsa buzzer öter
sayı uzaklik
mesafe tanımla sensor = 9, 8
buzzer tanımla zil = 8

uzaklik = oku sensor
eğer uzaklik < 20
    zil öt 1000
değilse
    zil sus
bitir
`],
    ["Gece Lambası", `# Ortam karanlıksa (pot değeri düşük) lamba yanar
sayı isik
pot tanımla sensor = A0
led tanımla lamba = 13

isik = oku sensor
eğer isik < 300
    lamba yan
değilse
    lamba sön
bitir
`],
    ["Potansiyometre Grafiği (Seri Çizici)", `# Pot değerini Seri Çizici'ye gönder.
# Yükledikten sonra alt paneldeki "Seri Çizici" sekmesine geç,
# potu çevirince grafiğin oynadığını gör.
sayı deger
pot tanımla pot1 = A0
seri başlat

deger = oku pot1
seri yaz deger
bekle 50
`],
  ],
  "Motorlar": [
    ["Servo Süpürme", `# Servo 0 - 90 - 180 derece arası gider gelir
servo tanımla kol = 9

kol dön 0
bekle 500
kol dön 90
bekle 500
kol dön 180
bekle 500
`],
    ["DC Motor İleri-Geri", `# Motor ileri gider, durur, geri gider
motor tanımla motor1 = 5, 6, 9

motor1 ilerle 200
bekle 1000
motor1 dur
bekle 500
motor1 geri 200
bekle 1000
motor1 dur
`],
  ],
};

// Ana süreç (main.js) menüyü kurarken kullanır
if (typeof module !== "undefined" && module.exports) module.exports = ORNEKLER;
