require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const https = require('https');
const { parseStringPromise } = require('xml2js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ HATA: Supabase bilgileri bulunamadı!');
  console.error('   .env.local dosyasını kontrol edin.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// HTTP GET fonksiyonu
function fetchXML(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function main() {
  console.log('\n🚀 LC Waikiki Sitemap URL Toplama Başlıyor...\n');
  console.log('='.repeat(60));

  const allUrls = [];
  const totalFiles = 20;

  // 20 sitemap dosyasını çek
  for (let i = 1; i <= totalFiles; i++) {
    try {
      const url = `https://api.lcwaikiki.com/feed/service/api/TR/TR/Products-${i}/xml?regionId=1`;
      console.log(`\n📄 [${i}/${totalFiles}] İndiriliyor: Products-${i}.xml`);

      const xmlData = await fetchXML(url);
      const parsed = await parseStringPromise(xmlData);

      const urls = parsed.urlset.url || [];
      console.log(`   ✅ ${urls.length} ürün bulundu`);

      // URL'leri çıkar
      urls.forEach(item => {
        if (item.loc && item.loc[0]) {
          allUrls.push({
            lcw_url: item.loc[0],
            aktif: true,
            ilk_tarama_tarihi: new Date().toISOString()
          });
        }
      });

      console.log(`   📊 Toplam: ${allUrls.length} URL`);

      // Her 5 dosyada bir kısa bekleme (rate limiting)
      if (i % 5 === 0) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

    } catch (error) {
      console.error(`   ❌ Hata: ${error.message}`);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log(`\n💾 Toplam ${allUrls.length} URL veritabanına kaydediliyor...`);

  // Batch olarak kaydet (1000'erli gruplar)
  const batchSize = 1000;
  let saved = 0;
  let errors = 0;

  for (let i = 0; i < allUrls.length; i += batchSize) {
    const batch = allUrls.slice(i, i + batchSize);
    const batchNum = Math.floor(i/batchSize) + 1;

    try {
      const { data, error } = await supabase
        .from('urunler')
        .upsert(batch, {
          onConflict: 'lcw_url',
          ignoreDuplicates: false
        });

      if (error) {
        console.error(`   ❌ Batch ${batchNum} hatası:`, error.message);
        errors++;
      } else {
        saved += batch.length;
        console.log(`   ✅ Batch ${batchNum}: ${batch.length} URL kaydedildi (Toplam: ${saved})`);
      }
    } catch (err) {
      console.error(`   ❌ Batch ${batchNum} exception:`, err.message);
      errors++;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log(`\n🎉 İşlem Tamamlandı!`);
  console.log(`📊 Toplam: ${saved} ürün URL'i veritabanına kaydedildi`);
  if (errors > 0) {
    console.log(`⚠️  Hata sayısı: ${errors} batch`);
  }

  // Doğrulama
  const { count } = await supabase
    .from('urunler')
    .select('*', { count: 'exact', head: true });

  console.log(`\n✅ Veritabanında toplam: ${count} ürün kaydı\n`);
}

main().catch(console.error);
