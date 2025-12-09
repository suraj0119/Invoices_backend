import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema({
  description: {
    type: String,
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: [0, 'Quantity cannot be negative'],
  },
  price: {
    type: Number,
    required: true,
    min: [0, 'Price cannot be negative'],
  },
  tax: {
    type: Number,
    default: 0,
    min: 0,
  },
});

const invoiceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
    },
    invoiceDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    items: [invoiceItemSchema],
    subtotal: {
      type: Number,
      required: true,
      default: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    status: {
      type: String,
      enum: ['Draft', 'Sent', 'Paid', 'Pending', 'Overdue', 'Cancelled'],
      default: 'Draft',
    },
    notes: {
      type: String,
      trim: true,
    },
    paymentDate: {
      type: Date,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Bank Transfer', 'Cash', 'Card', 'Other'],
    },
    transactionId: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-calculate totals before saving
invoiceSchema.pre('save', function (next) {
  let subtotal = 0;
  let totalTax = 0;

  this.items.forEach((item) => {
    const itemTotal = item.quantity * item.price;
    subtotal += itemTotal;
    totalTax += item.tax || 0;
  });

  this.subtotal = subtotal;
  this.taxAmount = totalTax;
  this.totalAmount = subtotal + totalTax;

  // Check if overdue
  if (
    this.status !== 'Paid' &&
    this.status !== 'Cancelled' &&
    new Date() > this.dueDate
  ) {
    this.status = 'Overdue';
  }

  next();
});

const Invoice = mongoose.model('Invoice', invoiceSchema);

export default Invoice;

