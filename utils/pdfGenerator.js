import PDFDocument from 'pdfkit';

export const generatePDF = async (invoice) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header
      doc
        .fontSize(20)
        .text('INVOICE', { align: 'center' })
        .moveDown();

      // Invoice details
      doc
        .fontSize(12)
        .text(`Invoice Number: ${invoice.invoiceNumber}`, { align: 'left' })
        .text(`Invoice Date: ${new Date(invoice.invoiceDate).toLocaleDateString()}`, {
          align: 'left',
        })
        .text(`Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}`, {
          align: 'left',
        })
        .text(`Status: ${invoice.status}`, { align: 'left' })
        .moveDown();

      // Customer details
      if (invoice.customerId) {
        doc
          .fontSize(14)
          .text('Bill To:', { underline: true })
          .fontSize(12)
          .text(invoice.customerId.name || 'N/A')
          .text(invoice.customerId.email || '')
          .text(invoice.customerId.phone || '')
          .text(invoice.customerId.companyName || '')
          .text(invoice.customerId.billingAddress || '')
          .moveDown();
      }

      // Items table
      doc.fontSize(14).text('Items:', { underline: true }).moveDown(0.5);

      // Table header
      doc
        .fontSize(10)
        .text('Description', 50, doc.y)
        .text('Qty', 300, doc.y)
        .text('Price', 350, doc.y)
        .text('Tax', 400, doc.y)
        .text('Total', 450, doc.y)
        .moveDown(0.3);

      // Draw line
      doc
        .moveTo(50, doc.y)
        .lineTo(550, doc.y)
        .stroke()
        .moveDown(0.5);

      // Items
      invoice.items.forEach((item) => {
        const itemTotal = item.quantity * item.price + (item.tax || 0);
        doc
          .fontSize(10)
          .text(item.description || 'N/A', 50, doc.y, { width: 240 })
          .text(item.quantity.toString(), 300, doc.y)
          .text(`${invoice.currency} ${item.price.toFixed(2)}`, 350, doc.y)
          .text(`${invoice.currency} ${(item.tax || 0).toFixed(2)}`, 400, doc.y)
          .text(`${invoice.currency} ${itemTotal.toFixed(2)}`, 450, doc.y)
          .moveDown(0.5);
      });

      doc.moveDown();

      // Totals
      doc
        .fontSize(12)
        .text(`Subtotal: ${invoice.currency} ${invoice.subtotal.toFixed(2)}`, {
          align: 'right',
        })
        .text(`Tax: ${invoice.currency} ${invoice.taxAmount.toFixed(2)}`, {
          align: 'right',
        })
        .fontSize(14)
        .text(
          `Total: ${invoice.currency} ${invoice.totalAmount.toFixed(2)}`,
          { align: 'right', underline: true }
        )
        .moveDown();

      // Notes
      if (invoice.notes) {
        doc
          .fontSize(12)
          .text('Notes:', { underline: true })
          .fontSize(10)
          .text(invoice.notes)
          .moveDown();
      }

      // Payment info
      if (invoice.paymentDate) {
        doc
          .fontSize(12)
          .text('Payment Information:', { underline: true })
          .fontSize(10)
          .text(`Payment Date: ${new Date(invoice.paymentDate).toLocaleDateString()}`)
          .text(`Payment Method: ${invoice.paymentMethod || 'N/A'}`)
          .text(`Transaction ID: ${invoice.transactionId || 'N/A'}`);
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};

