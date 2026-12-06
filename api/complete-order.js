
const { config, supabase } = require('./_supabase');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!config(res)) return;

  try {
    const { orderId, path } = req.body || {};

    if (
      typeof orderId !== 'string' ||
      typeof path !== 'string' ||
      !path.startsWith(`${orderId}/`)
    ) {
      return res.status(400).json({
        error: 'Invalid order upload.'
      });
    }

    await supabase(
      `/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          original_image_path: path
        })
      }
    );

    // Send admin notification email
    let emailSent = false;

    if (process.env.RESEND_API_KEY) {
      try {
        const orders = await supabase(
          `/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=order_number,customer_name,email,phone,address`
        );

        const order = orders?.[0];

        if (order) {
          const emailResponse = await fetch(
            'https://api.resend.com/emails',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                from: "Lulu's World <onboarding@resend.dev>",
                to: ['lamia.hassan34@gmail.com'],
                subject: `New Lulu's World order: ${order.order_number}`,
                html: `
                  <h2>New order received!</h2>
                  <p><strong>Order:</strong> ${order.order_number || orderId}</p>
                  <p><strong>Customer:</strong> ${order.customer_name || ''}</p>
                  <p><strong>Email:</strong> ${order.email || ''}</p>
                  <p><strong>Phone:</strong> ${order.phone || ''}</p>
                  <p><strong>Address:</strong> ${order.address || ''}</p>
                  <hr>
                  <p><strong>Book price:</strong> EGP 300</p>
                  <p><strong>Shipping:</strong> EGP 85</p>
                  <p><strong>Total:</strong> EGP 385</p>
                  <p><strong>Payment status:</strong> Pending manual verification</p>
                `
              })
            }
          );

          if (!emailResponse.ok) {
            const errorText = await emailResponse.text();
            console.error('Resend error:', errorText);
          } else {
            emailSent = true;
          }
        }
      } catch (emailError) {
        console.error('Admin email failed:', emailError);
      }
    }

    return res.status(200).json({
      ok: true,
      emailSent
    });

  } catch (error) {
    console.error('complete-order:', error);

    return res.status(error.status || 500).json({
      error: 'The photo could not be attached to the order.'
    });
  }
};
