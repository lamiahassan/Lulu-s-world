
const { config, supabase } = require('./_supabase');
const { requireAdmin } = require('./_admin-auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed'
    });
  }

  if (!config(res)) return;
  if (!requireAdmin(req, res)) return;

  try {
    const { orderId, action } = req.body || {};

    if (
      typeof orderId !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(orderId)
    ) {
      return res.status(400).json({
        error: 'Invalid order ID.'
      });
    }

    if (action !== 'confirm-payment') {
      return res.status(400).json({
        error: 'Invalid action.'
      });
    }

    const updated = await supabase(
      `/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=id,payment_status`,
      {
        method: 'PATCH',
        headers: {
          Prefer: 'return=representation'
        },
        body: JSON.stringify({
          payment_status: 'paid'
        })
      }
    );

    if (!Array.isArray(updated) || updated.length === 0) {
      return res.status(404).json({
        error: 'Order not found.'
      });
    }

    return res.status(200).json({
      ok: true,
      order: updated[0]
    });

  } catch (error) {
    console.error('admin-update-order:', error);

    return res.status(error.status || 500).json({
      error: 'Could not update the order.'
    });
  }
};
