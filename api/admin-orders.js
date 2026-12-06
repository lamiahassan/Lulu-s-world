
const {
  config,
  supabase,
  SUPABASE_URL
} = require('./_supabase');

const { requireAdmin } = require('./_admin-auth');

async function signedUrl(bucket, path) {
  if (!path) return null;

  const safePath = path
    .split('/')
    .map(encodeURIComponent)
    .join('/');

  const result = await supabase(
    `/storage/v1/object/sign/${bucket}/${safePath}`,
    {
      method: 'POST',
      body: JSON.stringify({
        expiresIn: 3600
      })
    }
  );

  const url = result.signedURL || result.signedUrl;

  if (!url) return null;

  if (url.startsWith('http')) return url;

  if (url.startsWith('/storage/v1/')) {
    return `${SUPABASE_URL}${url}`;
  }

  return `${SUPABASE_URL}/storage/v1${url}`;
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  if (!config(res)) return;
  if (!requireAdmin(req, res)) return;

  try {
    const orders = await supabase(
      '/rest/v1/orders?select=*&order=created_at.desc'
    );

    const results = await Promise.all(
      orders.map(async (order) => ({
        ...order,
        photo_url: await signedUrl(
          'customer-uploads',
          order.original_image_path
        ),
        book_url: await signedUrl(
          'finished-books',
          order.finished_pdf_path
        )
      }))
    );

    return res.status(200).json({
      ok: true,
      orders: results
    });

  } catch (error) {
    console.error('admin-orders:', error);

    return res.status(error.status || 500).json({
      error: 'Could not load orders.'
    });
  }
};
