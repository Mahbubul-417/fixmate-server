
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const {
  verifyToken,
  verifyTechnician,
  verifyAdmin,
} = require("../middleware/authMiddleware");

const router = express.Router();

const serviceFields = [
  "title",
  "category",
  "description",
  "image",
  "basePrice",
  "estimatedDuration",
  "serviceMode",
  "serviceArea",
];

const validateService = (data) => {
  return (
    typeof data.title === "string" &&
    data.title.trim() &&
    typeof data.category === "string" &&
    data.category.trim() &&
    typeof data.description === "string" &&
    data.description.trim() &&
    typeof data.image === "string" &&
    data.image.trim() &&
    typeof data.basePrice === "number" &&
    data.basePrice > 0 &&
    typeof data.estimatedDuration === "number" &&
    data.estimatedDuration > 0 &&
    ["Home Visit", "Shop Drop-off"].includes(data.serviceMode) &&
    typeof data.serviceArea === "string" &&
    data.serviceArea.trim()
  );
};

const technicianFilter = (user) => ({
  $or: [
    { technicianEmail: user.email },
    { technicianId: user.id },
  ],
});

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Technician: Create a service
router.post("/", verifyToken, verifyTechnician, async (req, res) => {
  try {
    if (!validateService(req.body)) {
      return res.status(400).json({
        message: "Please provide valid service information",
      });
    }

    const db = getDB();

    const newService = {};

    serviceFields.forEach((field) => {
      newService[field] =
        typeof req.body[field] === "string"
          ? req.body[field].trim()
          : req.body[field];
    });

    Object.assign(newService, {
      technicianId: req.user.id,
      technicianName: req.user.name,
      technicianEmail: req.user.email,
      approvalStatus: "pending",
      isAvailable: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await db.collection("services").insertOne(newService);

    res.status(201).json({
      message: "Service submitted for admin approval",
      serviceId: result.insertedId,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to create service" });
  }
});

// Technician: Get own services
router.get("/my-services", verifyToken, verifyTechnician, async (req, res) => {
  try {
    const db = getDB();

    const services = await db
      .collection("services")
      .find(technicianFilter(req.user))
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json(services);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch your services" });
  }
});

// Admin: Get all services, optionally filtered by approval status
router.get("/admin/all", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const db = getDB();
    const { approvalStatus } = req.query;

    const filter = {};

    if (approvalStatus) {
      if (!["pending", "approved", "rejected"].includes(approvalStatus)) {
        return res.status(400).json({
          message: "Invalid approval status",
        });
      }

      filter.approvalStatus = approvalStatus;
    }

    const services = await db
      .collection("services")
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json(services);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch services" });
  }
});

// Admin: Approve or reject a service
router.patch(
  "/admin/:id/approval",
  verifyToken,
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { approvalStatus } = req.body;

      if (!ObjectId.isValid(id)) {
        return res.status(404).json({ message: "Service not found" });
      }

      if (!["approved", "rejected"].includes(approvalStatus)) {
        return res.status(400).json({
          message: "Approval status must be approved or rejected",
        });
      }

      const db = getDB();

      const result = await db.collection("services").updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            approvalStatus,
            updatedAt: new Date(),
          },
        }
      );

      if (!result.matchedCount) {
        return res.status(404).json({ message: "Service not found" });
      }

      res.status(200).json({
        message: `Service ${approvalStatus} successfully`,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to update approval status" });
    }
  }
);

// Technician: Update own service
router.patch("/:id", verifyToken, verifyTechnician, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(404).json({ message: "Service not found" });
    }

    if (!validateService(req.body)) {
      return res.status(400).json({
        message: "Please provide valid service information",
      });
    }

    const db = getDB();

    const updates = {};

    serviceFields.forEach((field) => {
      updates[field] =
        typeof req.body[field] === "string"
          ? req.body[field].trim()
          : req.body[field];
    });

    updates.approvalStatus = "pending";
    updates.updatedAt = new Date();

    const result = await db.collection("services").updateOne(
      {
        _id: new ObjectId(id),
        ...technicianFilter(req.user),
      },
      { $set: updates }
    );

    if (!result.matchedCount) {
      return res.status(404).json({
        message: "Service not found or you do not own this service",
      });
    }

    res.status(200).json({
      message: "Service updated and submitted for approval again",
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to update service" });
  }
});

// Technician: Toggle service availability
router.patch(
  "/:id/availability",
  verifyToken,
  verifyTechnician,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { isAvailable } = req.body;

      if (!ObjectId.isValid(id)) {
        return res.status(404).json({ message: "Service not found" });
      }

      if (typeof isAvailable !== "boolean") {
        return res.status(400).json({
          message: "isAvailable must be true or false",
        });
      }

      const db = getDB();

      const result = await db.collection("services").updateOne(
        {
          _id: new ObjectId(id),
          ...technicianFilter(req.user),
        },
        {
          $set: {
            isAvailable,
            updatedAt: new Date(),
          },
        }
      );

      if (!result.matchedCount) {
        return res.status(404).json({
          message: "Service not found or you do not own this service",
        });
      }

      res.status(200).json({
        message: "Service availability updated",
      });
    } catch (error) {
      res.status(500).json({
        message: "Failed to update availability",
      });
    }
  }
);

// Technician: Delete own service
router.delete("/:id", verifyToken, verifyTechnician, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(404).json({ message: "Service not found" });
    }

    const db = getDB();

    const result = await db.collection("services").deleteOne({
      _id: new ObjectId(id),
      ...technicianFilter(req.user),
    });

    if (!result.deletedCount) {
      return res.status(404).json({
        message: "Service not found or you do not own this service",
      });
    }

    res.status(200).json({
      message: "Service deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete service" });
  }
});

// Public: Get approved and available services with search, filter and sort
router.get("/", async (req, res) => {
  try {
    const db = getDB();
    const { search, category, serviceMode, sort } = req.query;

    const query = {
      approvalStatus: "approved",
      isAvailable: true,
    };

    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), "i");

      query.$or = [
        { title: searchRegex },
        { category: searchRegex },
      ];
    }

    if (category) {
      query.category = category;
    }

    if (serviceMode) {
      query.serviceMode = serviceMode;
    }

    let sortOption = { createdAt: -1 };

    if (sort === "price-low") {
      sortOption = { basePrice: 1 };
    } else if (sort === "price-high") {
      sortOption = { basePrice: -1 };
    }

    const services = await db
      .collection("services")
      .find(query)
      .sort(sortOption)
      .toArray();

    res.status(200).json(services);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch services" });
  }
});

// Public: Get one approved and available service
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(404).json({ message: "Service not found" });
    }

    const db = getDB();

    const service = await db.collection("services").findOne({
      _id: new ObjectId(id),
      approvalStatus: "approved",
      isAvailable: true,
    });

    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }

    res.status(200).json(service);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch service" });
  }
});

module.exports = router;
