const express = require("express");
const {
  verifyToken,
  verifyCustomer,
  verifyTechnician,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/protected", verifyToken, (req, res) => {
  res.status(200).json({
    message: "JWT verification successful!",
    user: req.user,
  });
});

router.get("/customer", verifyToken, verifyCustomer, (req, res) => {
  res.status(200).json({
    message: "Customer access successful!",
    user: req.user,
  });
});

router.get("/technician", verifyToken, verifyTechnician, (req, res) => {
  res.status(200).json({
    message: "Technician access successful!",
    user: req.user,
  });
});

module.exports = router;