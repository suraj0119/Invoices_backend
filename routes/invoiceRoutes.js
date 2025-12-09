import express from 'express';
import Invoice from '../models/Invoice.js';
import Customer from '../models/Customer.js';
import { protect } from '../middleware/authMiddleware.js';
import { generatePDF } from '../utils/pdfGenerator.js';
import { sendInvoiceEmail } from '../utils/emailService.js';

const router = express.Router();

// All routes are protected
router.use(protect);

// Helper function to generate invoice number
const generateInvoiceNumber = async () => {
  const count = await Invoice.countDocuments();
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const number = String(count + 1).padStart(4, '0');
  return `INV-${year}${month}-${number}`;
};

// @route   POST /api/invoices
// @desc    Create a new invoice
// @access  Private
router.post('/', async (req, res) => {
  try {
    const {
      customerId,
      invoiceDate,
      dueDate,
      items,
      currency,
      notes,
      status,
    } = req.body;

    if (!customerId || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide customer and at least one item',
      });
    }

    // Check if customer exists and belongs to user
    const customer = await Customer.findOne({
      _id: customerId,
      userId: req.user._id,
      isActive: true,
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found',
      });
    }

    const invoiceNumber = await generateInvoiceNumber();

    const invoice = await Invoice.create({
      userId: req.user._id,
      customerId,
      invoiceNumber,
      invoiceDate: invoiceDate || new Date(),
      dueDate,
      items,
      currency: currency || 'INR',
      notes,
      status: status || 'Draft',
    });

    // Populate customer details
    await invoice.populate('customerId', 'name email phone companyName billingAddress');

    res.status(201).json({
      success: true,
      data: invoice,
      message: 'Invoice created successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @route   GET /api/invoices
// @desc    Get all invoices for the logged-in user
// @access  Private
router.get('/', async (req, res) => {
  try {
    const { status, customerId, search, startDate, endDate } = req.query;
    let query = { userId: req.user._id };

    if (status) {
      query.status = status;
    }

    if (customerId) {
      query.customerId = customerId;
    }

    if (startDate || endDate) {
      query.invoiceDate = {};
      if (startDate) query.invoiceDate.$gte = new Date(startDate);
      if (endDate) query.invoiceDate.$lte = new Date(endDate);
    }

    let invoices = await Invoice.find(query)
      .populate('customerId', 'name email phone companyName')
      .sort({ createdAt: -1 });

    // Search by invoice number or customer name
    if (search) {
      const searchLower = search.toLowerCase();
      invoices = invoices.filter(
        (invoice) =>
          invoice.invoiceNumber.toLowerCase().includes(searchLower) ||
          invoice.customerId?.name?.toLowerCase().includes(searchLower)
      );
    }

    res.json({
      success: true,
      count: invoices.length,
      data: invoices,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @route   GET /api/invoices/:id
// @desc    Get a single invoice
// @access  Private
router.get('/:id', async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).populate('customerId', 'name email phone companyName billingAddress');

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    res.json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @route   PUT /api/invoices/:id
// @desc    Update an invoice
// @access  Private
router.put('/:id', async (req, res) => {
  try {
    let invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    // Don't allow editing paid or cancelled invoices
    if (invoice.status === 'Paid' || invoice.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit paid or cancelled invoices',
      });
    }

    invoice = await Invoice.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate('customerId', 'name email phone companyName billingAddress');

    res.json({
      success: true,
      data: invoice,
      message: 'Invoice updated successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @route   PATCH /api/invoices/:id/status
// @desc    Update invoice status
// @access  Private
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, paymentDate, paymentMethod, transactionId } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Please provide status',
      });
    }

    let invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    invoice.status = status;
    if (paymentDate) invoice.paymentDate = paymentDate;
    if (paymentMethod) invoice.paymentMethod = paymentMethod;
    if (transactionId) invoice.transactionId = transactionId;

    await invoice.save();
    await invoice.populate('customerId', 'name email phone companyName billingAddress');

    res.json({
      success: true,
      data: invoice,
      message: 'Invoice status updated successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @route   GET /api/invoices/customer/:customerId
// @desc    Get all invoices for a specific customer
// @access  Private
router.get('/customer/:customerId', async (req, res) => {
  try {
    const invoices = await Invoice.find({
      userId: req.user._id,
      customerId: req.params.customerId,
    })
      .populate('customerId', 'name email phone companyName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: invoices.length,
      data: invoices,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @route   GET /api/invoices/:id/pdf
// @desc    Generate PDF for an invoice
// @access  Private
router.get('/:id/pdf', async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).populate('customerId', 'name email phone companyName billingAddress');

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    const pdfBuffer = await generatePDF(invoice);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=invoice-${invoice.invoiceNumber}.pdf`
    );
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

// @route   POST /api/invoices/:id/send-email
// @desc    Send invoice via email
// @access  Private
router.post('/:id/send-email', async (req, res) => {
  try {
    const invoice = await Invoice.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).populate('customerId', 'name email phone companyName billingAddress');

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    await sendInvoiceEmail(invoice);

    res.json({
      success: true,
      message: 'Invoice sent via email successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message,
    });
  }
});

export default router;

