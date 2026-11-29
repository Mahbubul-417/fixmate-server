
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const {
  verifyToken,
  verifyCustomer,
  verifyTechnician,
  verifyAdmin,
} = require("../middleware/authMiddleware");

const router = express.Router();

const activeStatuses = ["requested", "accepted", "in-progress"];

const getBangladeshDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

// Customer: Create a repair request
router.post("/", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const {
      serviceId,
      customerPhone,
      address,
      preferredDate,
      problemDescription,
    } = req.body;

    if (
      !ObjectId.isValid(serviceId) ||
      !customerPhone?.trim() ||
      !address?.trim() ||
      !preferredDate ||
      !problemDescription?.trim() ||
      problemDescription.trim().length < 20
    ) {
      return res.status(400).json({
        message: "Please provide valid booking information",
      });
    }

    const dateParts = preferredDate.split("-").map(Number);
    const [year, month, day] = dateParts;

    const requestedDate = new Date(Date.UTC(year, month - 1, day));
    const today = getBangladeshDate();

    const validDate =
      /^\d{4}-\d{2}-\d{2}$/.test(preferredDate) &&
      requestedDate.getUTCFullYear() === year &&
      requestedDate.getUTCMonth() === month - 1 &&
      requestedDate.getUTCDate() === day;

    if (!validDate || preferredDate < today) {
      return res.status(400).json({
        message: "Preferred date must be today or a future date",
      });
    }

    if (!req.user.name || !req.user.email) {
      return res.status(401).json({
        message: "Customer information is missing. Please sign in again.",
      });
    }

    const db = getDB();

    const service = await db.collection("services").findOne({
      _id: new ObjectId(serviceId),
      approvalStatus: "approved",
      isAvailable: true,
    });

    if (!service) {
      return res.status(404).json({
        message: "Service not found or unavailable",
      });
    }

    const existingBooking = await db.collection("bookings").findOne({
      serviceId,
      customerEmail: req.user.email,
      status: { $in: activeStatuses },
    });

    if (existingBooking) {
      return res.status(409).json({
        message: "You already have an active request for this service",
      });
    }

    const booking = {
      serviceId,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,

      technicianId: service.technicianId || "",
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,

      customerId: req.user.id,
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerPhone: customerPhone.trim(),

      address: address.trim(),
      preferredDate: requestedDate,
      problemDescription: problemDescription.trim(),

      status: "requested",
      finalAmount: service.basePrice,
      paymentStatus: "unpaid",

      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection("bookings").insertOne(booking);
    console.log("BOOKING SAVED FOR:", booking.technicianEmail);
    console.log("SERVICE TECHNICIAN:", service.technicianEmail);
    console.log("LOGGED-IN CUSTOMER:", req.user.email);

    res.status(201).json({
      message: "Repair request submitted successfully",
      bookingId: result.insertedId,
    });
  } catch (error) {
    console.error("Create booking error:", error);
    res.status(500).json({
      message: "Failed to create repair request",
    });
  }
});

// Customer: Get own bookings
router.get("/my-bookings", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const db = getDB();

    const bookings = await db
      .collection("bookings")
      .find({ customerEmail: req.user.email })
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json(bookings);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch your bookings",
    });
  }
});

// Technician: Get assigned repair requests
router.get(
  "/technician/requests",
  verifyToken,
  verifyTechnician,
  async (req, res) => {
    try {
      const db = getDB();

      const bookings = await db
        .collection("bookings")
        .find({ technicianEmail: req.user.email })
        .sort({ createdAt: -1 })
        .toArray();

      res.status(200).json(bookings);
      console.log("LOGGED-IN TECHNICIAN:", req.user.email);
      console.log("BOOKINGS FOUND:", bookings.length);

    } catch (error) {
      res.status(500).json({
        message: "Failed to fetch repair requests",
      });
    }
  }
);

// Admin: Get all bookings
router.get("/admin/all", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const db = getDB();
    const { status } = req.query;

    const filter = {};

    if (status) {
      const allowedStatuses = [
        "requested",
        "accepted",
        "rejected",
        "in-progress",
        "completed",
        "cancelled",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Invalid booking status",
        });
      }

      filter.status = status;
    }

    const bookings = await db
      .collection("bookings")
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json(bookings);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch bookings",
    });
  }
});

// Customer: Cancel a requested booking
router.patch("/:id/cancel", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const db = getDB();

    const result = await db.collection("bookings").updateOne(
      {
        _id: new ObjectId(id),
        customerEmail: req.user.email,
        status: "requested",
      },
      {
        $set: {
          status: "cancelled",
          updatedAt: new Date(),
        },
      }
    );

    if (!result.matchedCount) {
      return res.status(400).json({
        message: "Booking not found or can no longer be cancelled",
      });
    }

    res.status(200).json({
      message: "Booking cancelled successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to cancel booking",
    });
  }
});

// Technician: Update booking status
router.patch("/:id/status", verifyToken, verifyTechnician, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, finalAmount } = req.body;

    if (!ObjectId.isValid(id)) {
      return res.status(404).json({ message: "Booking not found" });
    }

    const db = getDB();

    const booking = await db.collection("bookings").findOne({
      _id: new ObjectId(id),
      technicianEmail: req.user.email,
    });

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found or you are not assigned to it",
      });
    }

    if (booking.paymentStatus === "paid") {
      return res.status(400).json({
        message: "A paid booking cannot be changed",
      });
    }

    const validTransitions = {
      requested: ["accepted", "rejected"],
      accepted: ["in-progress"],
      "in-progress": ["completed"],
    };

    if (!validTransitions[booking.status]?.includes(status)) {
      return res.status(400).json({
        message: "Invalid booking status transition",
      });
    }

    const updates = {
      status,
      updatedAt: new Date(),
    };

    if (status === "completed") {
      if (
        typeof finalAmount !== "number" ||
        !Number.isFinite(finalAmount) ||
        finalAmount <= 0
      ) {
        return res.status(400).json({
          message: "A positive final amount is required to complete a job",
        });
      }

      updates.finalAmount = finalAmount;
    }

    const result = await db.collection("bookings").updateOne(
      {
        _id: new ObjectId(id),
        technicianEmail: req.user.email,
        status: booking.status,
        paymentStatus: "unpaid",
      },
      { $set: updates }
    );

    if (!result.modifiedCount) {
      return res.status(409).json({
        message: "Booking changed. Please refresh and try again.",
      });
    }

    res.status(200).json({
      message: `Booking ${status} successfully`,
    });
  } catch (error) {
    console.error("Update booking error:", error);
    res.status(500).json({
      message: "Failed to update booking",
    });
  }
});

module.exports = router;
