import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import { User } from "../models/User.js";

export async function socketAuth(socket, next) {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(token, config.jwtSecret);

    const user = await User.findById(decoded.id).select("-password");

    if (!user || !user.isActive) {
      return next(new Error("User not found or inactive"));
    }

    socket.data.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      hotelId: user.hotelId?.toString() || null,
    };

    next();
  } catch (error) {
    next(new Error("Invalid or expired token"));
  }
}
