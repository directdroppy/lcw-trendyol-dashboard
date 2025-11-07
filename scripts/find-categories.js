const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

(async () => {
  // Trendyol credentials
  const { data: cred } = await supabase
    .from('trendyol_credentials')
    .select('*')
    .eq('store_id', '679f7cc6-7ee8-4d07-a471-d3d1b40f93a5')
    .eq('is_active', true)
    .single();

  if (!cred) {
    console.log('Credentials bulunamadı');
    return;
  }

  const auth = Buffer.from(`${cred.api_key}:${cred.api_secret}`).toString('base64');

  // Trendyol'dan kategorileri çek
  const response = await fetch('https://api.trendyol.com/integration/product/product-categories', {
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json'
    }
  });

  const result = await response.json();

  console.log('API Response type:', typeof result);
  console.log('Is Array:', Array.isArray(result));

  // Trendyol API response.categories içinde kategorileri döndürür
  const categoriesData = result.categories || result;

  console.log('Categories type:', typeof categoriesData);
  console.log('Categories keys:', Object.keys(categoriesData).slice(0, 5));
  console.log('First category sample:', categoriesData[Object.keys(categoriesData)[0]]);

  // Object to array çevirme ve flatten
  const flattenCategories = (cats, result = []) => {
    cats.forEach(cat => {
      result.push({ id: cat.id, name: cat.name });
      if (cat.subCategories && cat.subCategories.length > 0) {
        flattenCategories(cat.subCategories, result);
      }
    });
    return result;
  };

  const categories = flattenCategories(Object.values(categoriesData));

  console.log('Total flattened categories:', categories.length);

  // Kadın ve Erkek ile ilgili kategorileri bul
  const kadinKategoriler = categories.filter(c => c.name.toLowerCase().includes('kadın'));
  const erkekKategoriler = categories.filter(c => c.name.toLowerCase().includes('erkek') && !c.name.toLowerCase().includes('çocuk'));

  console.log('=== KADIN KATEGORİLERİ (İlk 30) ===');
  kadinKategoriler.slice(0, 30).forEach(k => {
    console.log(`  ID: ${k.id}, Name: ${k.name}`);
  });

  console.log('\n=== ERKEK KATEGORİLERİ (İlk 30) ===');
  erkekKategoriler.slice(0, 30).forEach(k => {
    console.log(`  ID: ${k.id}, Name: ${k.name}`);
  });

  // "Giyim" içeren tüm kategorileri bul
  const giyimKategoriler = categories.filter(c => c.name.toLowerCase().includes('giyim'));
  console.log('\n=== GİYİM İÇEREN KATEGORİLER (İlk 20) ===');
  giyimKategoriler.slice(0, 20).forEach(k => {
    console.log(`  ID: ${k.id}, Name: ${k.name}`);
  });

  // Trendyol'da "Kadın" ve "Erkek" diye ayrı ana kategoriler yok
  // Bunların yerine genel "Giyim" kategorisi kullanılacak
  const giyimCategory = categories.find(k => k.name === 'Giyim');

  console.log('\n=== ÖNERİLEN EŞLEŞTİRMELER ===');
  if (giyimCategory) {
    console.log('Giyim Kategorisi Bulundu!');
    console.log('  ID:', giyimCategory.id);
    console.log('  Name:', giyimCategory.name);
    console.log('\nÇözüm:');
    console.log('  Kadın → Giyim (ID:', giyimCategory.id, ')');
    console.log('  Erkek → Giyim (ID:', giyimCategory.id, ')');
  }

  // Eşleştirmeleri veritabanına kaydet
  if (giyimCategory) {
    console.log('\n=== VERİTABANINA KAYDET ===');

    // Kadın kategorisini eşleştir
    const { error: err1 } = await supabase
      .from('trendyol_category_mapping')
      .upsert({
        lcw_kategori: 'Kadın',
        trendyol_category_id: giyimCategory.id,
        trendyol_category_name: giyimCategory.name,
        confidence_score: 0.85,
        store_id: '679f7cc6-7ee8-4d07-a471-d3d1b40f93a5',
        aktif: true
      }, {
        onConflict: 'lcw_kategori,store_id'
      });

    if (err1) console.log('❌ Kadın eşleştirme hatası:', err1.message);
    else console.log('✅ Kadın kategorisi eşleştirildi! (Kadın → Giyim ID:', giyimCategory.id, ')');

    // Erkek kategorisini eşleştir
    const { error: err2 } = await supabase
      .from('trendyol_category_mapping')
      .upsert({
        lcw_kategori: 'Erkek',
        trendyol_category_id: giyimCategory.id,
        trendyol_category_name: giyimCategory.name,
        confidence_score: 0.85,
        store_id: '679f7cc6-7ee8-4d07-a471-d3d1b40f93a5',
        aktif: true
      }, {
        onConflict: 'lcw_kategori,store_id'
      });

    if (err2) console.log('❌ Erkek eşleştirme hatası:', err2.message);
    else console.log('✅ Erkek kategorisi eşleştirildi! (Erkek → Giyim ID:', giyimCategory.id, ')');
  } else {
    console.log('❌ Giyim kategorisi Trendyol\'da bulunamadı!');
  }
})();
