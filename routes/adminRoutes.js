
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const {
  verifyToken,
  verifyAdmin,
} = require("../middleware/authMiddleware");

const router = express.Router();

// Admin: Get dashboard statistics
router.get("/stats", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const db = getDB();

    const [totalUsers, totalTechnicians, pendingServices] =
      await Promise.all([
        db.collection("user").countDocuments(),
        db.collection("user").countDocuments({
          role: "technician",
        }),
        db.collection("services").countDocuments({
          approvalStatus: "pending",
        }),
      ]);

    res.status(200).json({
      totalUsers,
      totalTechnicians,
      pendingServices,
    });
  } catch (error) {
    console.error("Admin statistics error:", error);
    res.status(500).json({
      message: "Failed to fetch dashboard statistics",
    });
  }
});

// Admin: Get all users
router.get("/users", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const db = getDB();

    const users = await db
      .collection("user")
      .find(
        {},
        {
          projection: {
            name: 1,
            email: 1,
            image: 1,
            role: 1,
            createdAt: 1,
          },
        }
      )
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json(users);
  } catch (error) {
    console.error("Fetch users error:", error);
    res.status(500).json({
      message: "Failed to fetch users",
    });
  }
});

// Admin: Change a user's role
router.patch(
  "/users/:id/role",
  verifyToken,
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          message: "Invalid user ID",
        });
      }

      if (!["customer", "technician", "admin"].includes(role)) {
        return res.status(400).json({
          message: "Invalid role",
        });
      }

      const db = getDB();
      const userId = new ObjectId(id);

      const targetUser = await db.collection("user").findOne({
        _id: userId,
      });

      if (!targetUser) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      if (String(targetUser._id) === String(req.user.id)) {
        return res.status(403).json({
          message: "You cannot change your own role",
        });
      }

      await db.collection("user").updateOne(
        { _id: userId },
        {
          $set: {
            role,
            updatedAt: new Date(),
          },
        }
      );

      res.status(200).json({
        message: "User role updated successfully",
      });
    } catch (error) {
      console.error("Update user role error:", error);
      res.status(500).json({
        message: "Failed to update user role",
      });
    }
  }
);
// Admin: Get all transactions
router.get("/transactions", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const db = getDB();

    const transactions = await db
      .collection("payments")
      .find({ paymentStatus: "paid" })
      .sort({ paidAt: -1 })
      .toArray();

    const totalRevenue = transactions.reduce(
      (total, transaction) => total + Number(transaction.amount || 0),
      0
    );

    res.status(200).json({
      transactions,
      totalRevenue,
      totalTransactions: transactions.length,
    });
  } catch (error) {
    console.error("Fetch transactions error:", error);

    res.status(500).json({
      message: "Failed to fetch transactions",
    });
  }
});
module.exports = router;
