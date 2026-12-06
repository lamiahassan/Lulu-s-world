
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { config, supabase } = require('./_supabase');
const { requireAdmin } = require('./_admin-auth');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!config(res)) return;
  if (!requireAdmin(req, res)) return;

  try {
    const { orderId } = req.body || {};

    if (
      typeof orderId !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(orderId)
    ) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const orders = await supabase(
      `/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}&select=*`
    );

    const order = orders?.[0];

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    if (String(order.payment_status).toLowerCase() !== 'paid') {
      return res.status(400).json({
        error: 'Payment must be confirmed first.'
      });
    }

    if (!order.original_image_path) {
      return res.status(400).json({
        error: 'Customer photo is missing.'
      });
    }

    // Download the customer's original photo
    const photoPath = order.original_image_path
      .split('/')
      .map(encodeURIComponent)
      .join('/');

    const photoResponse = await fetch(
      `${process.env.SUPABASE_URL}/storage/v1/object/customer-uploads/${photoPath}`,
      {
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY
        }
      }
    );

    if (!photoResponse.ok) {
      throw new Error('Could not download customer photo.');
    }

    const photoBytes = await photoResponse.arrayBuffer();

    // Create an A4 PDF with a cover and 20 coloring pages.
    const pdf = await PDFDocument.create();

    const pageWidth = 595.28;
    const pageHeight = 841.89;

    const font = await pdf.embedFont(StandardFonts.HelveticaBold);
    const regularFont = await pdf.embedFont(StandardFonts.Helvetica);

    // Cover
    const cover = pdf.addPage([pageWidth, pageHeight]);

    cover.drawText("LULU'S WORLD", {
      x: 125,
      y: 560,
      size: 32,
      font,
      color: rgb(0.08, 0.18, 0.28)
    });

    cover.drawText('My Personal Coloring Book', {
      x: 145,
      y: 515,
      size: 18,
      font: regularFont,
      color: rgb(0.1, 0.55, 0.58)
    });

    cover.drawText(order.customer_name || 'Special Edition', {
      x: 170,
      y: 440,
      size: 20,
      font,
      color: rgb(0.08, 0.18, 0.28)
    });

    let image;

    const type = photoResponse.headers.get('content-type') || '';

    if (type.includes('png')) {
      image = await pdf.embedPng(photoBytes);
    } else if (type.includes('jpeg') || type.includes('jpg')) {
      image = await pdf.embedJpg(photoBytes);
    } else {
      throw new Error('Photo must be JPG or PNG for PDF creation.');
    }

    const imageDims = image.scale(0.45);

    // Temporary preview pages:
    // The original photo is repeated until the free
    // coloring-line conversion is added in the next step.
    for (let i = 1; i <= 20; i++) {
      const page = pdf.addPage([pageWidth, pageHeight]);

      page.drawText(`Lulu's World - Page ${i}`, {
        x: 40,
        y: 800,
        size: 12,
        font: regularFont,
        color: rgb(0, 0, 0)
      });

      const maxWidth = 480;
      const maxHeight = 650;
      const scale = Math.min(
        maxWidth / image.width,
        maxHeight / image.height
      );

      const width = image.width * scale;
      const height = image.height * scale;

      page.drawImage(image, {
        x: (pageWidth - width) / 2,
        y: (pageHeight - height) / 2,
        width,
        height
      });
    }

    const pdfBytes = await pdf.save();

    const pdfPath = `${orderId}/coloring-book-${Date.now()}.pdf`;

    const uploadResponse = await fetch(
      `${process.env.SUPABASE_URL}/storage/v1/object/finished-books/${pdfPath}`,
      {
        method: 'POST',
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
          'Content-Type': 'application/pdf',
          'x-upsert': 'true'
        },
        body: Buffer.from(pdfBytes)
      }
    );

    if (!uploadResponse.ok) {
      throw new Error('Could not save the PDF.');
    }

    await supabase(
      `/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          finished_pdf_path: pdfPath
        })
      }
    );

    return res.status(200).json({
      ok: true,
      message: 'PDF created successfully.'
    });

  } catch (error) {
    console.error('generate-pdf:', error);

    return res.status(error.status || 500).json({
      error: error.message || 'Could not generate PDF.'
    });
  }
};
