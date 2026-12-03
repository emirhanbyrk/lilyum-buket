# Lilyum Buketleri

Kodla çizilen, animasyonlu lilyum buketleri. Saf HTML + CSS + JavaScript; build adımı veya bağımlılık yok.

| Dosya | İçerik |
|---|---|
| `index.html` | **Zarif Lilyum** (açılış sayfası): SVG, çoğunluğu pembe (Stargazer) lilyumlar, çizim/açılma animasyonu. Sol üstteki buton harf sayfasına geçer |
| `harf.html` | **Harf Lilyumları**: Canvas, harflerden oluşan karışık lilyum buketi; dokununca dağılır |
| `lily.js` | Ortak çiçek geometrisi: `drawLily` (lilyum), `drawLilyLeaf`, `drawDaisy`, `drawRose`, `drawGyp` |

## Yerelde açma

```bash
python -m http.server 8080
```
Tarayıcıda `http://localhost:8080` adresini açın. Telefondan açmak için bilgisayarla aynı Wi-Fi'ye bağlanıp
`http://BILGISAYARIN-IP-ADRESI:8080` adresine girin (IP: Windows'ta `ipconfig`).

## Ayarlar (her sayfanın en üstündeki `CONFIG`)

- **Lilyum türü/rengi**: `index.html` ve `harf.html` → `mix: [...]` listesi (türler sırayla dağıtılır).
  Türler: `stargazer`, `casablanca`, `asya`, `kirmizi`, `bordo` (renkleri `lily.js` içindeki `PALETTES`'te).
- **Sayılar**: `lilyCount`, `budCount`, `daisyCount`, `roseCount`, `gypCount`.
- **Yeni buket**: `seed` değerini değiştirin (aynı seed hep aynı buketi üretir).
- **Hız**: `speed` (2 = iki kat hızlı).
- **Harfler ve isim**: `harf.html` → `word` (buketi oluşturan harfler), `name` (buketin altındaki yazı, boş bırakılırsa yazılmaz).

## Yeni buket sayfası eklemek

1. `index.html` ya da `harf.html` dosyasını kopyalayıp yeniden adlandırın (ör. `pembe.html`).
2. `CONFIG`'i değiştirin (ör. `mix: ['asya']`, başka bir `seed`).
3. Sol üstteki butona benzer bir bağlantı ekleyin: `<a class="back" href="pembe.html">Pembe</a>`.

Yeni bir lilyum rengi için `lily.js` → `PALETTES` içine bir satır ekleyin.

## Siteyi güncellemek (GitHub Pages)

```bash
git add .
git commit -m "Buketi güncelle"
git push
```
Bir iki dakika içinde `https://KULLANICI.github.io/lilyum-buket/` güncellenir.
