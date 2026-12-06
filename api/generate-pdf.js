
const sharp = require('sharp');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { config, supabase, SUPABASE_URL } = require('./_supabase');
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

    const photoPath = order.original_image_path
      .split('/')
      .map(encodeURIComponent)
      .join('/');

    const photoResponse = await fetch(
      `${SUPABASE_URL}/storage/v1/object/customer-uploads/${photoPath}`,
      {
        headers: {
          apikey: process.env.SUPABASE_SERVICE_ROLE_KEY
        }
      }
    );

    if (!photoResponse.ok) {
      throw new Error('Could not download customer photo.');
    }

    const photoBytes = Buffer.from(
      await photoResponse.arrayBuffer()
    );

    // Correct orientation and create a black-and-white line-art preview.
    const lineArt = await sharp(photoBytes)
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true
      })
      .grayscale()
      .normalise()
      .blur(0.8)
      .convolve({
        width: 3,
        height: 3,
        kernel: [
          -1, -1, -1,
          -1,  8, -1,
          -1, -1, -1
        ]
      })
      .negate()
      .linear(2, -80)
      .threshold(210)
      .png()
      .toBuffer();

    const pdf = await PDFDocument.create();

    const pageWidth = 595.28;
    const pageHeight = 841.89;

    const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);
    const regularFont = await pdf.embedFont(StandardFonts.Helvetica);

    // Cover
    const cover = pdf.addPage([pageWidth, pageHeight]);

    cover.drawText("LULU'S WORLD", {
      x: 145,
      y: 570,
      size: 32,
      font: boldFont,
      color: rgb(0.08, 0.18, 0.28)
    });

    cover.drawText('My Personal Coloring Book', {
      x: 150,
      y: 525,
      size: 18,
      font: regularFont,
      color: rgb(0.1, 0.55, 0.58)
    });

    cover.drawText('Preview Edition', {
      x: 220,
      y: 470,
      size: 16,
      font: regularFont,
      color: rgb(0.08, 0.18, 0.28)
    });

    // One coloring page for quality testing
    const page = pdf.addPage([pageWidth, pageHeight]);

    page.drawText('Lulu’s World', {
      x: 40,
      y: 800,
      size: 12,
      font: regularFont,
      color: rgb(0, 0, 0)
    });

    const image = await pdf.embedPng(lineArt);

    const maxWidth = 500;
    const maxHeight = 700;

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

    const pdfBytes = await pdf.save();

    const pdfPath = `${orderId}/preview-${Date.now()}.pdf`;

    const uploadResponse = await fetch(
      `${SUPABASE_URL}/storage/v1/object/finished-books/${pdfPath}`,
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
      message: 'Preview PDF created successfully.'
    });

  } catch (error) {
    console.error('generate-pdf:', error);

    return res.status(error.status || 500).json({
      error: 'Could not generate PDF. Please try again.'
    });
  }
};
