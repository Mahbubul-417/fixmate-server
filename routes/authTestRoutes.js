const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const {
  verifyToken,
  verifyTechnician,
} = require("../middleware/authMiddleware");

const router = express.Router();

// Create a service (Technician only)
router.post("/", verifyToken, verifyTechnician, async (req, res) => {
  try {
    const {
      title,
      category,
      description,
      image,
      basePrice,
      estimatedDuration,
      serviceMode,
      serviceArea,
    } = req.body;

    if (
      !title?.trim() ||
      !category?.trim() ||
      !description?.trim() ||
      !image?.trim() ||
      typeof basePrice !== "number" ||
      basePrice <= 0 ||
      typeof estimatedDuration !== "number" ||
      estimatedDuration <= 0 ||
      !serviceMode?.trim() ||
      !serviceArea?.trim()
    ) {
      return res.status(400).json({
        message: "Please provide all required service information",
      });
    }

    if (!req.user.name || !req.user.email) {
      return res.status(401).json({
        message: "Technician information is missing from the token",
      });
    }

    const db = getDB();

    const newService = {
      title: title.trim(),
      category: category.trim(),
      description: description.trim(),
      image: image.trim(),
      basePrice,
      estimatedDuration,
      serviceMode: serviceMode.trim(),
      serviceArea: serviceArea.trim(),
      technicianId: req.user.id,
      technicianName: req.user.name,
      technicianEmail: req.user.email,
      approvalStatus: "pending",
      isAvailable: true,
      createdAt: new Date(),
    };

    const result = await db.collection("services").insertOne(newService);

    res.status(201).json({
      message: "Service submitted for admin approval",
      serviceId: result.insertedId,
    });
  } catch (error) {
    console.error("Create service error:", error);

    res.status(500).json({
      message: "Failed to create service",
    });
  }
});

// Get technician's own services
router.get("/my-services", verifyToken, verifyTechnician, async (req, res) => {
  try {
    const db = getDB();

    const services = await db
      .collection("services")
      .find({
        technicianId: req.user.id,
      })
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json(services);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch your services",
    });
  }
});

// Get all approved and available services
router.get("/", async (req, res) => {
  try {
    const db = getDB();

    const { search, category, serviceMode, sort } = req.query;

    const query = {
      approvalStatus: "approved",
      isAvailable: true,
    };

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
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
    res.status(500).json({
      message: "Failed to fetch services",
    });
  }
});

// Get a single approved and available service
router.get("/:id", async (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(404).json({
        message: "Service not found",
      });
    }

    const service = await db.collection("services").findOne({
      _id: new ObjectId(id),
      approvalStatus: "approved",
      isAvailable: true,
    });

    if (!service) {
      return res.status(404).json({
        message: "Service not found",
      });
    }

    res.status(200).json(service);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch service",
    });
  }
});

module.exports = router;