const langButton = document.getElementById('lang');
let language = 'ar';
langButton.addEventListener('click', () => {
  language = language === 'ar' ? 'en' : 'ar';
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-ar]').forEach(el => { el.textContent = el.dataset[language]; });
  langButton.textContent = language === 'ar' ? 'EN' : 'عربي';
});

const form = document.getElementById('orderForm');
const notice = document.getElementById('notice');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const file = data.get('photo');
  const isArabic = language === 'ar';
  const say = (ar, en) => { notice.textContent = isArabic ? ar : en; };
  if (!file || !file.size) return say('من فضلك اختاري صورة أولًا.', 'Please choose a photo first.');
  if (file.size > 12 * 1024 * 1024) return say('حجم الصورة لازم يكون أقل من 12 ميجابايت.', 'Photo must be smaller than 12 MB.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return say('الصورة لازم تكون JPG أو PNG أو WebP.', 'Photo must be JPG, PNG or WebP.');

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  say('جاري إرسال طلبك ورفع الصورة بأمان…', 'Submitting your order and securely uploading the photo…');
  try {
    const createdResponse = await fetch('/api/create-order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: data.get('name'), email: data.get('email'), phone: data.get('phone'),
        address: data.get('address'), style: data.get('style'),
        fileName: file.name, contentType: file.type
      })
    });
    const created = await createdResponse.json();
    if (!createdResponse.ok) throw new Error(created.error || 'Could not create order');

    const uploadResponse = await fetch(created.uploadUrl, {
      method: 'PUT', headers: { 'Content-Type': file.type, 'x-upsert': 'false' }, body: file
    });
    if (!uploadResponse.ok) throw new Error('Photo upload failed');

    const completedResponse = await fetch('/api/complete-order', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: created.orderId, path: created.path })
    });
    const completed = await completedResponse.json();
    if (!completedResponse.ok) throw new Error(completed.error || 'Could not finish order');

    say(`تم استلام طلبك المبدئي بنجاح! رقم الطلب: ${created.orderNumber}. الإجمالي 385 جنيه. هنتواصل معاكي لتأكيد التفاصيل والدفع.`, `Your preliminary order was received! Order number: ${created.orderNumber}. Total: EGP 385. We will contact you to confirm details and payment.`);
    form.reset();
  } catch (error) {
    console.error(error);
    say('حصلت مشكلة أثناء إرسال الطلب. لم نتمكن من تأكيد استلامه. جربي مرة أخرى أو تواصلي معنا.', 'There was a problem submitting your order. We could not confirm receipt. Please try again or contact us.');
  } finally {
    submit.disabled = false;
  }
});
