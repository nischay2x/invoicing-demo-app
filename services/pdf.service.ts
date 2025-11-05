import PDFDocument from 'pdfkit';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { formatCurrency, formatDate } from '@/lib/utils';
import fs from 'fs';
import path from 'path';

/**
 * Generate PDF for an invoice
 */
export async function generateInvoicePDF(invoiceId: string): Promise<string> {
  try {
    // Fetch invoice with all details
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        client: true,
        items: true,
        user: true,
      },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    // Create PDF directory if it doesn't exist
    const pdfDir = path.join(process.cwd(), 'public', 'downloads');
    if (!fs.existsSync(pdfDir)) {
      fs.mkdirSync(pdfDir, { recursive: true });
    }

    const pdfPath = path.join(pdfDir, `${invoice.invoiceNumber}.pdf`);
    const pdfUrl = `/downloads/${invoice.invoiceNumber}.pdf`;

    // Create PDF document
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(pdfPath);

    doc.pipe(stream);

    // Header
    doc
      .fontSize(20)
      .text('INVOICE', 50, 50, { align: 'right' })
      .fontSize(10)
      .text(`Invoice #: ${invoice.invoiceNumber}`, { align: 'right' })
      .text(`Date: ${formatDate(invoice.issueDate)}`, { align: 'right' })
      .text(`Due Date: ${formatDate(invoice.dueDate)}`, { align: 'right' })
      .moveDown();

    // From (User/Company)
    doc
      .fontSize(12)
      .text('From:', 50, 150)
      .fontSize(10)
      .text(invoice.user.name || invoice.user.email, 50, 170)
      .text(invoice.user.email)
      .moveDown();

    // To (Client)
    doc
      .fontSize(12)
      .text('Bill To:', 50, 230)
      .fontSize(10)
      .text(invoice.client.name, 50, 250)
      .text(invoice.client.email);

    if (invoice.client.address) {
      doc.text(invoice.client.address);
    }

    if (invoice.client.phone) {
      doc.text(`Phone: ${invoice.client.phone}`);
    }

    doc.moveDown(2);

    // Items table
    const tableTop = 350;
    const itemX = 50;
    const descriptionX = 50;
    const quantityX = 300;
    const priceX = 370;
    const amountX = 450;

    // Table header
    doc
      .fontSize(10)
      .font('Helvetica-Bold')
      .text('Description', descriptionX, tableTop)
      .text('Qty', quantityX, tableTop)
      .text('Price', priceX, tableTop)
      .text('Amount', amountX, tableTop);

    // Line under header
    doc
      .strokeColor('#aaaaaa')
      .lineWidth(1)
      .moveTo(50, tableTop + 15)
      .lineTo(550, tableTop + 15)
      .stroke();

    // Items
    doc.font('Helvetica');
    let y = tableTop + 30;

    invoice.items.forEach((item) => {
      doc
        .fontSize(9)
        .text(item.description, descriptionX, y, { width: 200 })
        .text(item.quantity.toString(), quantityX, y)
        .text(formatCurrency(Number(item.unitPrice)), priceX, y)
        .text(formatCurrency(Number(item.amount)), amountX, y);

      y += 25;
    });

    // Line above totals
    doc
      .strokeColor('#aaaaaa')
      .lineWidth(1)
      .moveTo(50, y + 10)
      .lineTo(550, y + 10)
      .stroke();

    // Totals
    y += 30;

    doc
      .fontSize(10)
      .text('Subtotal:', 370, y)
      .text(formatCurrency(Number(invoice.subtotal)), amountX, y);

    y += 20;

    if (Number(invoice.tax) > 0) {
      doc
        .text('Tax:', 370, y)
        .text(formatCurrency(Number(invoice.tax)), amountX, y);
      y += 20;
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .text('Total:', 370, y)
      .text(formatCurrency(Number(invoice.total)), amountX, y);

    // Notes
    if (invoice.notes) {
      doc
        .font('Helvetica')
        .fontSize(10)
        .moveDown(2)
        .text('Notes:', 50)
        .fontSize(9)
        .text(invoice.notes, 50, doc.y, { width: 500 });
    }

    // Status badge
    const statusY = 50;
    const statusX = 50;
    const statusColors: Record<string, string> = {
      DRAFT: '#9CA3AF',
      SENT: '#3B82F6',
      PAID: '#10B981',
      OVERDUE: '#EF4444',
      CANCELLED: '#6B7280',
    };

    doc
      .rect(statusX, statusY, 60, 20)
      .fillAndStroke(statusColors[invoice.status] || '#9CA3AF', '#000000')
      .fill('#FFFFFF')
      .fontSize(10)
      .text(invoice.status, statusX + 10, statusY + 5);

    // Footer
    doc
      .fontSize(8)
      .fillColor('#666666')
      .text(
        'Thank you for your business!',
        50,
        700,
        { align: 'center', width: 500 }
      );

    // Finalize PDF
    doc.end();

    // Wait for stream to finish
    await new Promise<void>((resolve, reject) => {
      stream.on('finish', () => resolve());
      stream.on('error', () => reject());
    });

    logger.info(`PDF generated for invoice: ${invoiceId}`);

    return pdfUrl;
  } catch (error) {
    logger.error(`Error generating PDF for invoice ${invoiceId}:`, error);
    throw error;
  }
}