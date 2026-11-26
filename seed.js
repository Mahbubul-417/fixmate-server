
require("dotenv").config();

const { connectDB, getDB } = require("./config/db");

const technicians = [
  {
    name: "Alex Morgan",
    email: "alex@fixmate.demo",
    image: "https://i.pravatar.cc/300?img=12",
    role: "technician",
    phone: "01700000001",
    area: "Dhanmondi, Dhaka",
    bio: "Experienced smartphone and laptop repair technician.",
  },
  {
    name: "Daniel Smith",
    email: "daniel@fixmate.demo",
    image: "https://i.pravatar.cc/300?img=13",
    role: "technician",
    phone: "01700000002",
    area: "Mirpur, Dhaka",
    bio: "Specialist in home appliance and electrical repairs.",
  },
];

const services = [
  {
    title: "iPhone Screen Replacement",
    category: "Smartphone",
    description: "Professional replacement of damaged iPhone screens.",
    image: "https://images.unsplash.com/photo-1592750475338-74b7b21085ab",
    basePrice: 80,
    estimatedDuration: "2-3 hours",
    serviceMode: "Shop Drop-off",
    serviceArea: "Dhanmondi, Dhaka",
    technicianName: "Alex Morgan",
    technicianEmail: "alex@fixmate.demo",
  },
  {
    title: "Android Phone Repair",
    category: "Smartphone",
    description: "Repair services for common Android phone problems.",
    image: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9",
    basePrice: 40,
    estimatedDuration: "2 hours",
    serviceMode: "Home Visit",
    serviceArea: "Dhanmondi, Dhaka",
    technicianName: "Alex Morgan",
    technicianEmail: "alex@fixmate.demo",
  },
  {
    title: "Laptop Hardware Repair",
    category: "Laptop & PC",
    description: "Diagnosis and repair of laptop hardware issues.",
    image: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853",
    basePrice: 60,
    estimatedDuration: "1 day",
    serviceMode: "Shop Drop-off",
    serviceArea: "Mirpur, Dhaka",
    technicianName: "Alex Morgan",
    technicianEmail: "alex@fixmate.demo",
  },
  {
    title: "Laptop Software Installation",
    category: "Laptop & PC",
    description: "Operating system installation and software troubleshooting.",
    image: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3",
    basePrice: 25,
    estimatedDuration: "2 hours",
    serviceMode: "Home Visit",
    serviceArea: "Dhanmondi, Dhaka",
    technicianName: "Alex Morgan",
    technicianEmail: "alex@fixmate.demo",
  },
  {
    title: "Air Conditioner Repair",
    category: "AC",
    description: "Inspection and repair of common air conditioner problems.",
    image: "https://images.unsplash.com/photo-1631545806609-7d2e6c6c7f3a",
    basePrice: 50,
    estimatedDuration: "2-3 hours",
    serviceMode: "Home Visit",
    serviceArea: "Mirpur, Dhaka",
    technicianName: "Daniel Smith",
    technicianEmail: "daniel@fixmate.demo",
  },
  {
    title: "AC Installation",
    category: "AC",
    description: "Professional installation of residential air conditioners.",
    image: "https://images.unsplash.com/photo-1631545806609-7d2e6c6c7f3a",
    basePrice: 70,
    estimatedDuration: "3 hours",
    serviceMode: "Home Visit",
    serviceArea: "Mirpur, Dhaka",
    technicianName: "Daniel Smith",
    technicianEmail: "daniel@fixmate.demo",
  },
  {
    title: "Refrigerator Repair",
    category: "Refrigerator",
    description: "Repair of cooling, compressor and other refrigerator issues.",
    image: "https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5",
    basePrice: 45,
    estimatedDuration: "3 hours",
    serviceMode: "Home Visit",
    serviceArea: "Mirpur, Dhaka",
    technicianName: "Daniel Smith",
    technicianEmail: "daniel@fixmate.demo",
  },
  {
    title: "Refrigerator Maintenance",
    category: "Refrigerator",
    description: "Routine refrigerator inspection and maintenance.",
    image: "https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5",
    basePrice: 30,
    estimatedDuration: "2 hours",
    serviceMode: "Home Visit",
    serviceArea: "Mirpur, Dhaka",
    technicianName: "Daniel Smith",
    technicianEmail: "daniel@fixmate.demo",
  },
  {
    title: "LED TV Repair",
    category: "TV",
    description: "Diagnosis and repair of LED television display and power issues.",
    image: "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1",
    basePrice: 55,
    estimatedDuration: "1 day",
    serviceMode: "Shop Drop-off",
    serviceArea: "Dhanmondi, Dhaka",
    technicianName: "Alex Morgan",
    technicianEmail: "alex@fixmate.demo",
  },
  {
    title: "Washing Machine Repair",
    category: "Washing Machine",
    description: "Repair of washing machine drainage, motor and spinning problems.",
    image: "https://images.unsplash.com/photo-1626806787461-102c1bfaaea1",
    basePrice: 50,
    estimatedDuration: "3 hours",
    serviceMode: "Home Visit",
    serviceArea: "Mirpur, Dhaka",
    technicianName: "Daniel Smith",
    technicianEmail: "daniel@fixmate.demo",
  },
  {
    title: "Electrical Wiring Repair",
    category: "Electrical",
    description: "Safe inspection and repair of household electrical wiring.",
    image: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e",
    basePrice: 35,
    estimatedDuration: "2 hours",
    serviceMode: "Home Visit",
    serviceArea: "Mirpur, Dhaka",
    technicianName: "Daniel Smith",
    technicianEmail: "daniel@fixmate.demo",
  },
  {
    title: "Desktop Computer Repair",
    category: "Laptop & PC",
    description: "Desktop computer hardware diagnosis and repair.",
    image: "https://images.unsplash.com/photo-1587202372775-e229f172b9d7",
    basePrice: 65,
    estimatedDuration: "1 day",
    serviceMode: "Shop Drop-off",
    serviceArea: "Dhanmondi, Dhaka",
    technicianName: "Alex Morgan",
    technicianEmail: "alex@fixmate.demo",
  },
];

async function seedDatabase() {
  try {
    await connectDB();

    const db = getDB();

    await db.collection("users").deleteMany({
      email: { $in: technicians.map((technician) => technician.email) },
    });

    await db.collection("users").insertMany(
      technicians.map((technician) => ({
        ...technician,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }))
    );

    await db.collection("services").deleteMany({ seeded: true });

    const serviceDocuments = services.map((service, index) => ({
      ...service,
      approvalStatus: "approved",
      isAvailable: true,
      seeded: true,
      createdAt: new Date(Date.now() - index * 86400000),
    }));

    await db.collection("services").insertMany(serviceDocuments);

    console.log("Seed data inserted successfully!");
    console.log("2 technicians added.");
    console.log("12 services added.");
  } catch (error) {
    console.error("Seeding failed:", error);
  } finally {
    process.exit();
  }
}

seedDatabase();
