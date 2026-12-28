/**
 * Shared Event access rules used by REST controllers and Socket.IO room
 * authorization. Keeps both layers aligned with the Event model's permissions.
 */

// MongoDB ObjectId format used by the Event model and event routes.
export const isValidEventId = (id) =>
  typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);

const noAccessFilter = () => ({ _id: { $in: [] } });

/**
 * Build the Mongo query restricting events to those the user may read.
 * Accepts both a Mongoose User document (REST) and socket.data.user (Socket.IO).
 */
export function eventAccessFilter(user) {
  if (!user) return noAccessFilter();

  const userId = user.id || user._id?.toString?.() || null;
  const role = user.role;
  const hotelId = user.hotelId?.toString?.() || null;

  const normRole = (role === 'organizer' || role === 'attendee') ? 'member' : role;

  if (normRole === 'platform_admin') {
    return {};
  }

  if (normRole === 'member' && userId) {
    return { organizerId: userId };
  }

  if (role === 'hotel_admin' && hotelId) {
    return {
      venueId: hotelId,
      status: 'published',
      moderationStatus: { $nin: ['rejected', 'suspended'] },
    };
  }

  return noAccessFilter();
}
