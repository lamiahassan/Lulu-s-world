const { config, supabase } = require('./_supabase');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!config(res)) return;
  try {
    const { orderId, path } = req.body || {};
    if (typeof orderId !== 'string' || typeof path !== 'string' || !path.startsWith(`${orderId}/`)) {
      return res.status(400).json({ error: 'Invalid order upload.' });
    }
    await supabase(`/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ original_image_path: path })
    });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('complete-order:', error);
    return res.status(500).json({ error: 'The photo could not be attached to the order.' });
  }
};
