
const express = require("express");
const Stripe = require("stripe");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { verifyToken, verifyCustomer } = require("../middleware/authMiddleware");

const router = express.Router();

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("Stripe secret key is not configured");
  }

  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

// Save a successful payment only once
const savePaidSession = async (session) => {
  if (
    session.payment_status !== "paid" ||
    !session.metadata?.bookingId ||
    !session.metadata?.customerEmail
  ) {
    throw new Error("Invalid or unpaid Stripe session");
  }

  const db = getDB();
  const bookingId = session.metadata.bookingId;

  if (!ObjectId.isValid(bookingId)) {
    throw new Error("Invalid booking ID");
  }

  const booking = await db.collection("bookings").findOne({
    _id: new ObjectId(bookingId),
    customerEmail: session.metadata.customerEmail,
    status: "completed",
  });

  if (!booking) {
    throw new Error("Completed booking not found");
  }

  if (
    session.currency !== "usd" ||
    session.amount_total !== Math.round(booking.finalAmount * 100)
  ) {
    throw new Error("Payment amount does not match booking");
  }

  const transactionId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id || "";

  const payment = {
    bookingId,
    serviceTitle: booking.serviceTitle,
    customerName: booking.customerName,
    customerEmail: booking.customerEmail,
    technicianName: booking.technicianName,
    technicianEmail: booking.technicianEmail,
    amount: booking.finalAmount,
    currency: "usd",
    transactionId,
    stripeSessionId: session.id,
    paymentStatus: "paid",
    paidAt: new Date(),
  };

  const payments = db.collection("payments");

  await payments.createIndex({ bookingId: 1 }, { unique: true });
  await payments.createIndex({ stripeSessionId: 1 }, { unique: true });

  await payments.updateOne(
    { bookingId },
    { $setOnInsert: payment },
    { upsert: true }
  );

  await db.collection("bookings").updateOne(
    {
      _id: new ObjectId(bookingId),
      customerEmail: session.metadata.customerEmail,
      status: "completed",
      paymentStatus: "unpaid",
    },
    {
      $set: {
        paymentStatus: "paid",
        updatedAt: new Date(),
      },
    }
  );

  return await payments.findOne({ bookingId });
};

// Customer: Create Stripe Checkout Session
router.post(
  "/create-checkout-session",
  verifyToken,
  verifyCustomer,
  async (req, res) => {
    try {
      const { bookingId } = req.body;

      if (!ObjectId.isValid(bookingId)) {
        return res.status(400).json({
          message: "Invalid booking ID",
        });
      }

      const db = getDB();

      const booking = await db.collection("bookings").findOne({
        _id: new ObjectId(bookingId),
        customerEmail: req.user.email,
        status: "completed",
        paymentStatus: "unpaid",
      });

      if (!booking) {
        return res.status(400).json({
          message: "Only your completed and unpaid bookings can be paid",
        });
      }

      const existingPayment = await db.collection("payments").findOne({
        bookingId,
      });

      if (existingPayment) {
        return res.status(409).json({
          message: "This booking has already been paid",
        });
      }

      const stripe = getStripe();
      const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";

      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: booking.customerEmail,

        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: booking.serviceTitle,
              },
              unit_amount: Math.round(booking.finalAmount * 100),
            },
            quantity: 1,
          },
        ],

        metadata: {
          bookingId: booking._id.toString(),
          customerEmail: booking.customerEmail,
        },

        success_url:
          `${frontendUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,

        cancel_url: `${frontendUrl}/payment/cancel`,
      });

      res.status(200).json({
        checkoutUrl: session.url,
      });
    } catch (error) {
      console.error("Create checkout error:", error);

      res.status(500).json({
        message: "Failed to create payment session",
      });
    }
  }
);

// Customer: Verify payment after Stripe Checkout
router.get("/verify", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const { session_id } = req.query;

    if (!session_id) {
      return res.status(400).json({
        message: "Stripe session ID is required",
      });
    }

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(session_id);

    if (session.metadata?.customerEmail !== req.user.email) {
      return res.status(403).json({
        message: "You cannot verify another customer's payment",
      });
    }

    if (session.payment_status !== "paid") {
      return res.status(400).json({
        message: "Payment has not been completed",
      });
    }

    const payment = await savePaidSession(session);

    res.status(200).json({
      message: "Payment verified successfully",
      payment,
    });
  } catch (error) {
    console.error("Payment verification error:", error);

    res.status(500).json({
      message: "Payment verification failed",
    });
  }
});

// Stripe Webhook: Process successful Checkout payments
const handleStripeWebhook = async (req, res) => {
  let event;

  try {
    const stripe = getStripe();

    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  try {
    if (event.type === "checkout.session.completed") {
      await savePaidSession(event.data.object);
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);

    res.status(500).json({
      message: "Webhook processing failed",
    });
  }
};

module.exports = {
  router,
  handleStripeWebhook,
};
