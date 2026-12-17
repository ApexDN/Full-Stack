import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpires });
