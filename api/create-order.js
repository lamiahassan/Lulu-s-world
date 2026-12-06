
const { config, supabase, SUPABASE_URL } = require('./_supabase');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!config(res)) return;

  try {
    const {
      name, email, phone, address, style,
      fileName, contentType
    } = req.body || {};

    if (![name, email, phone, address, fileName, contentType]
      .every(v => typeof v === 'string' && v.trim())) {
      return res.status(400).json({
        error: 'Please complete all fields and choose a photo.'
      });
    }

    if (!/^image\/(jpeg|png|webp)$/.test(contentType)) {
      return res.status(400).json({
        error: 'Unsupported image type.'
      });
    }

    const safeExt = contentType === 'image/jpeg'
      ? 'jpg'
      : contentType.split('/')[1];

    const orderNumber = `LW-${Date.now().toString().slice(-9)}`;

    const row = await supabase('/rest/v1/orders', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        order_number: orderNumber,
        customer_name: name.trim().slice(0, 120),
        email: email.trim().slice(0, 254),
        phone: phone.trim().slice(0, 30),
        address: address.trim().slice(0, 1000),
        illustration_style: ['cute', 'classic', 'storybook'].includes(style)
          ? style
          : 'cute'
      })
    });

    const order = Array.isArray(row) ? row[0] : row;
    const path = `${order.id}/${Date.now()}.${safeExt}`;

    const signed = await supabase(
      `/storage/v1/object/upload/sign/customer-uploads/${path}`,
      {
        method: 'POST',
        body: JSON.stringify({})
      }
    );

    const signedPath = signed.url || signed.signedURL || signed.signedUrl;

    if (!signedPath) {
      throw new Error('Could not create secure upload link.');
    }

    const uploadUrl = signedPath.startsWith('http')
      ? signedPath
      : `${SUPABASE_URL}/storage/v1${signedPath}`;

    return res.status(200).json({
      orderId: order.id,
      orderNumber,
      path,
      uploadUrl
    });

  } catch (error) {
    console.error('create-order:', error);

    return res.status(error.status || 500).json({
      error: 'Could not create the order. Please try again.'
    });
  }
};
