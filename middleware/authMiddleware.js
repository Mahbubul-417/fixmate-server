let JWKS;

const verifyToken = async (req, res, next) => {
  try {
    const authUrl = process.env.BETTER_AUTH_URL;

    if (!authUrl) {
      return res.status(500).json({
        message: "Authentication URL is not configured",
      });
    }

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication token is required",
      });
    }

    const token = authHeader.split(" ")[1];

    const { createRemoteJWKSet, jwtVerify } = await import("jose");

    if (!JWKS) {
      JWKS = createRemoteJWKSet(
        new URL(`${authUrl}/api/auth/jwks`)
      );
    }

    const { payload } = await jwtVerify(token, JWKS, {
      issuer: authUrl,
      audience: authUrl,
    });

    const userId = payload.id || payload.sub;

    if (!userId || !payload.role) {
      return res.status(401).json({
        message: "Invalid authentication token",
      });
    }

    req.user = {
      id: userId,
      name: payload.name,
      email: payload.email,
      role: payload.role,
    };

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
};

const verifyRole = (role) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    if (req.user.role !== role) {
      return res.status(403).json({
        message: "Access denied",
      });
    }

    next();
  };
};

const verifyCustomer = verifyRole("customer");
const verifyTechnician = verifyRole("technician");
const verifyAdmin = verifyRole("admin");

module.exports = {
  verifyToken,
  verifyCustomer,
  verifyTechnician,
  verifyAdmin,
};