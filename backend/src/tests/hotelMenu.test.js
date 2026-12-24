
import { jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../app.js';

import { User } from '../models/User.js';
import { Hotel } from '../models/Hotel.js';
import { Menu } from '../models/Menu.js';

import { signToken } from '../services/tokenService.js';
import {
  connectTestDB,
  closeTestDB
} from './setup.js';

const describeDb =
  process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;

describeDb('Hotel and Menu CRUD API', () => {
  jest.setTimeout(120000);

  let organizer;
  let hotelAdmin;
  let organizerToken;
  let hotelAdminToken;
  let hotel;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  beforeEach(async () => {
    await User.deleteMany({});
    await Hotel.deleteMany({});
    await Menu.deleteMany({});

    organizer = await User.create({
      name: 'Test Organizer',
      email: 'organizer@test.com',
      password: 'password123',
      role: 'organizer'
    });

    hotelAdmin = await User.create({
      name: 'Test Hotel Admin',
      email: 'hoteladmin@test.com',
      password: 'password123',
      role: 'hotel_admin'
    });

    hotel = await Hotel.create({
      name: 'Test Hotel',
      location: 'Colombo',
      contact: '0771234567',
      description: 'Test hotel',
      createdBy: organizer._id,
      ownerId: null
    });

    // Assign the hotel to the Hotel Admin
    await User.updateOne(
      { _id: hotelAdmin._id },
      { $set: { hotelId: hotel._id } }
    );

    organizerToken = signToken(organizer);
    hotelAdminToken = signToken(hotelAdmin);
  });

  describe('Hotel CRUD', () => {
    it('should create a hotel', async () => {
      const response = await request(app)
        .post('/api/hotels')
        .set('Authorization', `Bearer ${organizerToken}`)
        .send({
          name: 'New Hotel',
          location: 'Negombo',
          contact: '0771234567'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('New Hotel');
    });

    it('should reject invalid hotel ID', async () => {
      const response = await request(app)
        .get('/api/hotels/invalid-id')
        .set('Authorization', `Bearer ${organizerToken}`);

      expect(response.status).toBe(400);
    });

    it('should reject organizer from assigning a Hotel Admin', async () => {
      const response = await request(app)
        .patch(`/api/hotels/${hotel._id}/assign-admin/${hotelAdmin._id}`)
        .set('Authorization', `Bearer ${organizerToken}`);

      expect(response.status).toBe(403);
    });

    it('should allow a platform admin to assign a Hotel Admin', async () => {
      const platformAdmin = await User.create({
        name: 'Platform Admin',
        email: 'platform@test.com',
        password: 'password123',
        role: 'platform_admin'
      });

      const response = await request(app)
        .patch(`/api/hotels/${hotel._id}/assign-admin/${hotelAdmin._id}`)
        .set('Authorization', `Bearer ${signToken(platformAdmin)}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const updatedHotel = await Hotel.findById(hotel._id);
      const updatedUser = await User.findById(hotelAdmin._id);

      expect(updatedHotel.ownerId.toString()).toBe(hotelAdmin._id.toString());
      expect(updatedUser.hotelId.toString()).toBe(hotel._id.toString());
    });

    it('should delete a hotel and its menus', async () => {
      await Menu.create({
        hotelId: hotel._id,
        name: 'Lunch Menu',
        description: 'Test menu',
        options: ['Rice', 'Chicken'],
        pricePerPerson: 1500,
        type: 'Lunch'
      });

      const response = await request(app)
        .delete(`/api/hotels/${hotel._id}`)
        .set('Authorization', `Bearer ${organizerToken}`);

      expect(response.status).toBe(200);
      expect(await Hotel.findById(hotel._id)).toBeNull();
      expect(await Menu.countDocuments({ hotelId: hotel._id })).toBe(0);

      const updatedUser = await User.findById(hotelAdmin._id);
      expect(updatedUser.hotelId).toBeNull();
    });
  });

  describe('Menu CRUD', () => {
    it('should create a menu for the assigned hotel admin', async () => {
      const response = await request(app)
        .post(`/api/hotels/${hotel._id}/menus`)
        .set('Authorization', `Bearer ${hotelAdminToken}`)
        .send({
          name: 'Lunch Menu',
          description: 'Rice and curry',
          options: ['Rice', 'Chicken'],
          pricePerPerson: 1500,
          type: 'Lunch'
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Lunch Menu');
    });

    it('should reject a menu request for a non-existent hotel', async () => {
      const fakeHotelId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .get(`/api/hotels/${fakeHotelId}/menus`)
        .set('Authorization', `Bearer ${hotelAdminToken}`);

      expect(response.status).toBe(404);
    });

    it('should reject access to another hotel', async () => {
      const anotherHotel = await Hotel.create({
        name: 'Another Hotel',
        location: 'Kandy',
        contact: '0711234567',
        createdBy: organizer._id
      });

      const response = await request(app)
        .get(`/api/hotels/${anotherHotel._id}/menus`)
        .set('Authorization', `Bearer ${hotelAdminToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('Hotel Dashboard API', () => {
    it('should retrieve dashboard for the assigned hotel admin', async () => {
      await Menu.create({
        hotelId: hotel._id,
        name: 'Lunch Menu',
        description: 'Rice and curry',
        options: ['Rice', 'Chicken'],
        pricePerPerson: 1500,
        type: 'Lunch'
      });

      const response = await request(app)
        .get('/api/hotel/dashboard')
        .set('Authorization', `Bearer ${hotelAdminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      expect(response.body.data.hotel.name).toBe('Test Hotel');
      expect(response.body.data.hallSummary.totalHalls).toBe(0);
      expect(response.body.data.menuSummary.totalMenus).toBe(1);
      expect(response.body.data.menuSummary.averagePricePerPerson).toBe(1500);
    });

    it('should reject organizer access to hotel dashboard', async () => {
      const response = await request(app)
        .get('/api/hotel/dashboard')
        .set('Authorization', `Bearer ${organizerToken}`);

      expect(response.status).toBe(403);
    });
  });
});
