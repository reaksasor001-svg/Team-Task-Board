const taskRoutes = require("./routes/taskRoutes");
const express = require("express");
const userRoutes = require("./routes/userRoutes");
const cors = require("cors");
const profileRoutes = require("./routes/profileRoutes");
const teamRoutes = require("./routes/teamRoutes");
const invitationRoutes = require("./routes/invitationRoutes");
require("dotenv").config();

const connectDB = require("./config/db");

const app = express();
app.use("/uploads", express.static("uploads"));
app.use("/api/profile", require("./profileUpload"));

app.use(cors());
app.use(express.json());
app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/users", profileRoutes);
app.use("/api/invitations", invitationRoutes);
app.get("/", (req, res) => {
  res.json({
    message: "Team Task Dashboard API is running!",
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
};

startServer();
