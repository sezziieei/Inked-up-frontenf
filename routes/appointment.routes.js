const express = require("express");
const router = express.Router();
const db = require("../models");
const {
  verifyToken,
  authorizeRoles,
} = require("../middleware/auth.middleware");
const User = db.user;
const Appointment = db.appointment;
const axios = require("axios"); // For ImgBB upload
const FormData = require("form-data");
const nodemailer = require("nodemailer");

// Configure transporter once at top
const transporter = nodemailer.createTransport({
  host: process.env.MAILTRAP_HOST,
  port: Number(process.env.MAILTRAP_PORT),
  secure: false, // use TLS but not SSL
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// Get artists (role: artist)
router.get("/artists", async (req, res) => {
  try {
    const artists = await User.findAll({
      where: { role: "artist" },
      attributes: ["id", "name", "email"],
    });
    res.json(artists);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Book appointment
router.post("/book", verifyToken, async (req, res) => {
  try {
    const { artistId, timeSlot, imageBase64, description } = req.body;

    if (!artistId || !timeSlot) {
      return res
        .status(400)
        .json({ message: "artistId and timeSlot are required" });
    }

    const artist = await User.findOne({
      where: { id: artistId, role: "artist" },
    });
    if (!artist) {
      return res.status(400).json({ message: "Invalid artistId" });
    }

    let imageUrl = null;
    if (imageBase64) {
      try {
        const imgbbApiKey = process.env.IMGBB_API_KEY;
        const form = new FormData();
        form.append("image", imageBase64.split(",")[1]);
        const response = await axios.post(
          `https://api.imgbb.com/1/upload?key=${imgbbApiKey}`,
          form,
          { headers: form.getHeaders() }
        );
        imageUrl = response.data.data.url;
      } catch (uploadErr) {
        return res
          .status(500)
          .json({ message: "Image upload failed", error: uploadErr.message });
      }
    }

    const appointment = await Appointment.create({
      userId: req.user.id,
      artistId,
      timeSlot,
      imageUrl,
      description,
    });

    res.status(201).json({ message: "Appointment booked", appointment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update appointment status (admin only)
router.put(
  "/update-status/:id",
  verifyToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const appointmentId = req.params.id;
      const { status } = req.body;

      const allowedStatuses = ["pending", "confirmed", "cancelled"];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid status value" });
      }

      const appointment = await Appointment.findByPk(appointmentId, {
        include: [
          { model: User, as: "user" },
          { model: User, as: "artist" },
        ],
      });

      if (!appointment) {
        return res.status(404).json({ message: "Appointment not found" });
      }

      // ✅ Allow status change only if current status is "pending"
      if (appointment.status !== "pending") {
        return res.status(403).json({
          message: "Status already updated. Further changes are not allowed.",
        });
      }

      appointment.status = status;
      await appointment.save();

      // Send email notification
      const mailOptions = {
        from: '"InkedUp Appointments" <no-reply@inkedup.com>',
        to: appointment.user.email,
        subject: `Your appointment status updated to ${status}`,
        text: `Hello ${appointment.user.name},\n\nYour appointment scheduled on ${appointment.timeSlot} with artist ${appointment.artist.name} has been updated to status: ${status}.\n\nThank you,\nInkedUp Team`,
      };

      try {
        await transporter.sendMail(mailOptions);
        console.log("Status update email sent");
      } catch (emailErr) {
        console.error("Failed to send email:", emailErr);
      }

      res.json({ message: "Appointment status updated", appointment });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// Get all appointments (admin only)
router.get(
  "/all-appointments",
  verifyToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const appointments = await Appointment.findAll({
        include: [
          { model: User, as: "user", attributes: ["id", "name", "email"] },
          { model: User, as: "artist", attributes: ["id", "name", "email"] },
        ],
        order: [["timeSlot", "DESC"]],
      });
      res.json(appointments);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);
// Get user appointments
router.get("/my", verifyToken, async (req, res) => {
  try {
    const appointments = await Appointment.findAll({
      where: { userId: req.user.id },
      include: [
        { model: User, as: "artist", attributes: ["id", "name", "email"] },
      ],
      order: [["timeSlot", "DESC"]],
    });
    res.json(appointments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
