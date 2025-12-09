import express from 'express';
import Invoice from '../models/Invoice.js';
import Customer from '../models/Customer.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes are protected
router.use(protect);

// @route   GET /api/dashboard/summary
// @desc    Get dashboard summary statistics
// @access  Private
router.get('/summary', async (req, res) => {
  try {
    const userId = req.user._id;

    // Get all invoices for the user
    const invoices = await Invoice.find({ userId });

    // Calculate totals
    const totalInvoices = invoices.length;
    const totalPaid = invoices
      .filter((inv) => inv.status === 'Paid')
      .reduce((sum, inv) => sum + inv.totalAmount, 0);
    const totalPending = invoices
      .filter((inv) => inv.status === 'Pending')
      .reduce((sum, inv) => sum + inv.totalAmount, 0);
    const totalOverdue = invoices
      .filter((inv) => inv.status === 'Overdue')
      .reduce((sum, inv) => sum + inv.totalAmount, 0);

    // Status counts
    const statusCounts = {
      Draft: invoices.filter((inv) => inv.status === 'Draft').length,
      Sent: invoices.filter((inv) => inv.status === 'Sent').length,
      Paid: invoices.filter((inv) => inv.status === 'Paid').length,
      Pending: invoices.filter((inv) => inv.status === 'Pending').length,
      Overdue: invoices.filter((inv) => inv.status === 'Overdue').length,
      Cancelled: invoices.filter((inv) => inv.status === 'Cancelled').length,
    };

    // Get recent invoices (last 10)
    const recentInvoices = await Invoice.find({ userId })
      .populate('customerId', 'name email')
      .sort({ createdAt: -1 })
      .limit(10);

    // Get total customers
    const totalCustomers = await Customer.countDocuments({
      userId,
      isActive: true,
    });

    res.json({
      success: true,
      data: {
        totalInvoices,
        totalCustomers,
        totalPaid,
        totalPending,
        totalOverdue,
        statusCounts,
        recentInvoices,
      },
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

