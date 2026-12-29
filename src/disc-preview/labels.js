// Only the reader interface lives here. Page text comes from the localized report fragments.
const labels = {
  ru: ['Страницы вашего отчёта','Выберите страницу, чтобы прочитать её бесплатно.','Что означают ваши {n}% по шкале {k}','Стр. {n}','Читать {n} страницы','Текст','Вид PDF','В готовом PDF вёрстка и номера страниц могут отличаться.','Не удалось открыть страницы. Попробовать ещё раз','Выбрать','Как действовать под давлением'],
  en: ['Pages from your report','Choose a page to read it for free.','What your {n}% on {k} means','Page {n}','Read {n} pages','Text','PDF view','Layout and page numbers may differ in the final PDF.','Couldn’t load the pages. Try again','Select','How to respond under pressure'],
  es: ['Páginas de tu informe','Elige una página para leerla gratis.','Qué significa tu {n} % en {k}','Pág. {n}','Leer {n} páginas','Texto','Vista PDF','La composición y la numeración pueden variar en el PDF final.','No se pudieron cargar las páginas. Reintentar','Elegir','Cómo actuar bajo presión'],
  fr: ['Pages de votre rapport','Choisissez une page pour la lire gratuitement.','Que signifie votre score de {n} % en {k} ?','Page {n}','Lire {n} pages','Texte','Vue PDF','La mise en page et la numérotation peuvent varier dans le PDF final.','Chargement impossible. Réessayer','Choisir','Comment réagir sous pression'],
  de: ['Seiten aus Ihrem Bericht','Wählen Sie eine Seite, um sie kostenlos zu lesen.','Was Ihre {n} % bei {k} bedeuten','Seite {n}','{n} Seiten lesen','Text','PDF-Ansicht','Layout und Seitenzahlen können im fertigen PDF abweichen.','Laden fehlgeschlagen. Erneut versuchen','Auswählen','Unter Druck handeln'],
  pt: ['Páginas do seu relatório','Escolha uma página para ler gratuitamente.','O que significam seus {n}% em {k}','Pág. {n}','Ler {n} páginas','Texto','Ver PDF','A diagramação e a numeração podem variar no PDF final.','Falha ao carregar as páginas. Tentar de novo','Escolher','Como agir sob pressão'],
  pl: ['Strony Twojego raportu','Wybierz stronę i przeczytaj ją bezpłatnie.','Co oznacza Twój wynik {n}% w skali {k}','Str. {n}','Czytaj {n} strony','Tekst','Widok PDF','Układ i numeracja stron w gotowym pliku PDF mogą się różnić.','Nie udało się wczytać stron. Spróbuj ponownie','Wybierz','Jak działać pod presją'],
  tr: ['Raporunuzdan sayfalar','Ücretsiz okumak için bir sayfa seçin.','{k} ölçeğindeki %{n} ne anlama geliyor?','Sayfa {n}','{n} sayfa oku','Metin','PDF görünümü','Son PDF dosyasında düzen ve sayfa numaraları değişebilir.','Sayfalar yüklenemedi. Tekrar deneyin','Seç','Baskı altında nasıl davranılır?'],
  id: ['Halaman dari laporan Anda','Pilih halaman untuk dibaca gratis.','Arti skor {n}% Anda pada skala {k}','Hal. {n}','Baca {n} halaman','Teks','Tampilan PDF','Tata letak dan nomor halaman dalam PDF akhir bisa berbeda.','Halaman gagal dimuat. Coba lagi','Pilih','Cara bertindak di bawah tekanan'],
  ar: ['صفحات من تقريرك','اختر صفحة لقراءتها مجانًا.','ماذا تعني نتيجتك البالغة {n}٪ على مقياس {k}؟','صفحة {n}','اقرأ {n} صفحات','نص','عرض PDF','قد يختلف التنسيق وترقيم الصفحات في ملف PDF النهائي.','تعذّر تحميل الصفحات. أعد المحاولة','اختيار','كيف تتصرف تحت الضغط'],
  ja: ['あなたのレポートの一部','ページを選ぶと無料で読めます。','{k}のスコア{n}%が意味すること','{n}ページ','{n}ページを読む','テキスト','PDF表示','最終版のPDFではレイアウトやページ番号が異なる場合があります。','読み込めませんでした。再試行','選択する','プレッシャーへの対処法'],
  zh: ['你的报告节选','选择一页，免费阅读。','你在 {k} 维度的 {n}% 代表什么','第 {n} 页','阅读 {n} 页','文字','PDF 视图','最终 PDF 的排版和页码可能有所不同。','页面加载失败，点击重试','选择','如何应对压力'],
  'zh-hant': ['你的報告節選','選擇一頁，免費閱讀。','你在 {k} 向度的 {n}% 代表什麼','第 {n} 頁','閱讀 {n} 頁','文字','PDF 檢視','最終 PDF 的排版和頁碼可能有所不同。','頁面載入失敗，點擊重試','選擇','如何應對壓力']
};
module.exports = lang => Object.fromEntries(
  ['title','hint','meaning','page','read','text','pdf','note','retry','choose','stress'].map((key,i)=>[key,labels[lang][i]])
);
