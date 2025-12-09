import nodemailer from 'nodemailer';
import { generatePDF } from './pdfGenerator.js';

// Create transporter (configure with your email service)
const createTransporter = () => {
  // For Gmail, you need to use an App Password
  // For other services, adjust accordingly
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

export const sendInvoiceEmail = async (invoice) => {
  try {
    // Check if email is configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      throw new Error(
        'Email service not configured. Please set EMAIL_USER and EMAIL_PASS in .env file'
      );
    }

    const transporter = createTransporter();

    // Generate PDF
    const pdfBuffer = await generatePDF(invoice);

    // Email content
    const customerEmail = invoice.customerId?.email || 'customer@example.com';
    const customerName = invoice.customerId?.name || 'Customer';

    const mailOptions = {
      from: `"Invoice Tracker" <${process.env.EMAIL_USER}>`,
      to: customerEmail,
      subject: `Invoice ${invoice.invoiceNumber} - Payment Due`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Invoice ${invoice.invoiceNumber}</h2>
          <p>Dear ${customerName},</p>
          <p>Please find attached your invoice for the amount of <strong>${invoice.currency} ${invoice.totalAmount.toFixed(2)}</strong>.</p>
          <p><strong>Invoice Date:</strong> ${new Date(invoice.invoiceDate).toLocaleDateString()}</p>
          <p><strong>Due Date:</strong> ${new Date(invoice.dueDate).toLocaleDateString()}</p>
          <p><strong>Status:</strong> ${invoice.status}</p>
          ${invoice.notes ? `<p><strong>Notes:</strong> ${invoice.notes}</p>` : ''}
          <p>Thank you for your business!</p>
          <br>
          <p>Best regards,<br>Invoice Tracker System</p>
        </div>
      `,
      attachments: [
        {
          filename: `invoice-${invoice.invoiceNumber}.pdf`,
          content: pdfBuffer,
        },
      ],
    };

    const info = await transporter.sendMail(mailOptions);
    return info;
  } catch (error) {
    console.error('Email sending error:', error);
    throw error;
  }
};

