
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AvailabilityCalendar from "./AvailabilityCalendar";
import { API_URL, authHeaders, getUser } from "../auth.js";


const apiRequest = async (endpoint, options = {}) => {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: authHeaders({ "Content-Type": "application/json" }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "API request failed");
  }

  return result.data;
};

// Format dates using the user's local timezone (avoids the one-day UTC shift).
const getLocalDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const emptyHotel = {
  name: "",
  location: "",
  contact: "",
  email: "",
  description: "",
  halls: [],
};

const toHotel = (data) => ({
  ...emptyHotel,
  ...data,
  halls: (data.halls || []).map((hall) => ({
    ...hall,
    id: hall._id,
    facilities: hall.facilities || [],
    status: hall.status || "Available",
  })),
});

const inputClass =
  "w-full bg-[#100D16] border border-[#4A4455] rounded-lg p-3 text-white outline-none focus:border-[#C5FE32]";

export default function HotelManagement() {
  const [hotel, setHotel] = useState(emptyHotel);
  const [manualBookings, setManualBookings] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingHotel, setEditingHotel] = useState(false);
  const [hotelForm, setHotelForm] = useState(emptyHotel);

  const [showHallForm, setShowHallForm] = useState(false);
  const [editingHallId, setEditingHallId] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const [showBookingForm, setShowBookingForm] = useState(false);
  const [bookingFilter, setBookingFilter] = useState("All");
  const [bookingSearch, setBookingSearch] = useState("");

  const [message, setMessage] = useState("");
  const [bookingMessage, setBookingMessage] = useState("");

  const emptyHall = {
    name: "",
    capacity: "",
    width: "",
    height: "",
    facilities: "",
    status: "Available",
  };

  const emptyBooking = {
    eventName: "",
    hallId: "",
    date: "",
    guestCount: "",
    contactPerson: "",
    contactNumber: "",
    status: "Pending",
  };

  const [hallForm, setHallForm] = useState(emptyHall);
  const [bookingForm, setBookingForm] = useState(emptyBooking);

  const notify = (text) => setMessage(text);

  useEffect(() => {
    const load = async () => {
      try {
        if (getUser()?.role !== "hotel_admin") {
          throw new Error("Please log in with a hotel admin account.");
        }
        const [selected] = await apiRequest("/hotels");
        if (!selected) throw new Error("No hotel is assigned to this account.");

        const [bookings, hotelEvents] = await Promise.all([
          apiRequest(`/hotels/${selected._id}/hall-bookings`),
          apiRequest("/events"),
        ]);
        setHotel(toHotel(selected));
        setManualBookings(bookings);
        setEvents(hotelEvents);
      } catch (error) {
        notify(error.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  // Manual bookings plus published EventFlow events at this hotel
  const bookings = [
    ...manualBookings.map((booking) => ({ ...booking, id: booking._id })),
    ...events.map((item) => ({
      id: item._id,
      hallId: item.hallId,
      eventName: item.title,
      date: item.date ? item.date.slice(0, 10) : "",
      guestCount: item.guestCount || 0,
      contactPerson: "EventFlow organizer event",
      status: "Confirmed",
      fromEvent: true,
    })),
  ].map((booking) => ({
    ...booking,
    hallName:
      hotel.halls.find((hall) => String(hall.id) === String(booking.hallId))?.name ??
      "Not selected",
  }));

  const saveToServer = async (changes, success) => {
    try {
      const updated = await apiRequest(`/hotels/${hotel._id}`, {
        method: "PUT",
        body: JSON.stringify(changes),
      });
      setHotel(toHotel(updated));
      notify(success);
      return true;
    } catch (error) {
      notify(error.message);
      return false;
    }
  };

  // Existing halls keep their _id so events and floor plans stay linked
  const toPayload = (halls) =>
    halls.map(({ id, _id, name, capacity, width, height, facilities, status }) => ({
      ...(_id ? { _id } : {}),
      name,
      capacity,
      width,
      height,
      facilities,
      status,
    }));

  // HOTEL INFORMATION

  const saveHotel = async (event) => {
    event.preventDefault();

    const { name, location, contact, email, description } = hotelForm;
    if (!name.trim() || !location.trim()) {
      notify("Please enter the hotel name and location.");
      return;
    }

    const saved = await saveToServer(
      { name, location, contact, email, description },
      "Hotel information saved successfully."
    );
    if (saved) setEditingHotel(false);
  };

  const cancelHotelEdit = () => {
    setHotelForm(hotel);
    setEditingHotel(false);
  };

  // BALLROOM MANAGEMENT

  const openAddHall = () => {
    setHallForm(emptyHall);
    setEditingHallId(null);
    setShowHallForm(true);
  };

  const openEditHall = (hall) => {
    setHallForm({
      name: hall.name,
      capacity: String(hall.capacity),
      width: String(hall.width || ""),
      height: String(hall.height || ""),
      facilities: hall.facilities.join(", "),
      status: hall.status,
    });

    setEditingHallId(hall.id);
    setShowHallForm(true);
  };

  const saveHall = (event) => {
    event.preventDefault();

    if (!hallForm.name.trim() || Number(hallForm.capacity) < 1) {
      notify("Please enter a valid ballroom name and capacity.");
      return;
    }

    const hallData = {
      _id: editingHallId || undefined,
      name: hallForm.name.trim(),
      capacity: Number(hallForm.capacity),
      width: Number(hallForm.width) || 0,
      height: Number(hallForm.height) || 0,
      facilities: hallForm.facilities
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      status: hallForm.status,
    };

    const halls = editingHallId
      ? hotel.halls.map((hall) => (hall.id === editingHallId ? hallData : hall))
      : [...hotel.halls, hallData];

    saveToServer({ halls: toPayload(halls) }, "Ballroom saved successfully.").then(
      (saved) => {
        if (!saved) return;
        setShowHallForm(false);
        setEditingHallId(null);
        setHallForm(emptyHall);
      }
    );
  };

  const deleteHall = (id) => {
    if (!window.confirm("Delete this ballroom?")) return;

    // The server refuses if bookings or events still use this ballroom
    saveToServer(
      { halls: toPayload(hotel.halls.filter((hall) => hall.id !== id)) },
      "Ballroom deleted successfully."
    );
  };

  const filteredHalls = hotel.halls.filter((hall) => {
    const matchesSearch = hall.name
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || hall.status === filter;

    return matchesSearch && matchesFilter;
  });

  // BOOKING MANAGEMENT

  const openBookingForm = () => {
    setBookingMessage("");
    setBookingForm({
      ...emptyBooking,
      hallId: hotel.halls[0] ? String(hotel.halls[0].id) : "",
      date: getLocalDateString(),
    });

    setShowBookingForm(true);
  };

  const bookingUrl = `/hotels/${hotel._id}/hall-bookings`;

  const reloadBookings = async () => setManualBookings(await apiRequest(bookingUrl));

  const saveBooking = async (event) => {
    event.preventDefault();

    try {
      await apiRequest(bookingUrl, {
        method: "POST",
        body: JSON.stringify(bookingForm),
      });
      await reloadBookings();
      setShowBookingForm(false);
      setBookingForm(emptyBooking);
      setBookingMessage("");
      notify("Booking added successfully.");
    } catch (error) {
      setBookingMessage(error.message);
    }
  };

  const updateBookingStatus = async (id, status) => {
    try {
      await apiRequest(`${bookingUrl}/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await reloadBookings();
      notify(`Booking status changed to ${status}.`);
    } catch (error) {
      notify(error.message);
    }
  };

  const deleteBooking = async (id) => {
    if (!window.confirm("Delete this booking?")) return;

    try {
      await apiRequest(`${bookingUrl}/${id}`, { method: "DELETE" });
      await reloadBookings();
      notify("Booking deleted successfully.");
    } catch (error) {
      notify(error.message);
    }
  };

  const filteredBookings = bookings
    .filter((booking) => {
      const matchesSearch =
        booking.eventName
          .toLowerCase()
          .includes(bookingSearch.toLowerCase()) ||
        booking.hallName
          .toLowerCase()
          .includes(bookingSearch.toLowerCase());

      const matchesStatus =
        bookingFilter === "All" ||
        booking.status === bookingFilter;

      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalCapacity = hotel.halls.reduce(
    (total, hall) => total + Number(hall.capacity),
    0
  );

  const availableHalls = hotel.halls.filter(
    (hall) => hall.status === "Available"
  ).length;

  const pendingBookings = bookings.filter(
    (booking) => booking.status === "Pending"
  ).length;

  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "Confirmed"
  ).length;

  const statusClass = (status) => {
    if (status === "Confirmed") {
      return "bg-[#24301B] text-[#C5FE32]";
    }

    if (status === "Cancelled") {
      return "bg-[#3A2025] text-red-400";
    }

    return "bg-[#342D40] text-[#D3BBFF]";
  };

  if (loading || !hotel._id) {
    return (
      <div className="min-h-screen bg-[#100D16] text-[#E8DFEE] p-8">
        <p role="status">{loading ? "Loading Hotel Management..." : message}</p>
        {!loading && <a className="underline" href="/login">Go to login</a>}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#100D16] text-[#E8DFEE]">
      <main className="max-w-7xl mx-auto p-5 md:p-8 space-y-8">

        {/* PAGE HEADER */}

        <header className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <p className="text-sm text-[#968DA1]">
              Hotel Admin / Hotel Management
            </p>

            <h1 className="text-3xl font-bold mt-2">
              Hotel Management
            </h1>

            <p className="text-sm text-[#968DA1] mt-2">
              Manage hotel information, ballrooms and event bookings.
            </p>
          </div>

          <span className="bg-[#2C2833] text-[#C5FE32] px-4 py-2 rounded-full text-xs">
            MongoDB Connected
          </span>
        </header>

        {message && (
          <div className="bg-[#24301B] border border-[#526B35] text-[#C5FE32] rounded-lg p-4 flex justify-between gap-3">
            <span>{message}</span>
            <button onClick={() => setMessage("")}>✕</button>
          </div>
        )}

        {/* SUMMARY CARDS */}

        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            ["Total Ballrooms", hotel.halls.length],
            ["Total Guest Capacity", totalCapacity.toLocaleString()],
            ["Pending Bookings", pendingBookings],
            ["Confirmed Bookings", confirmedBookings],
          ].map(([label, value]) => (
            <div
              key={label}
              className="bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5"
            >
              <p className="text-sm text-[#968DA1]">{label}</p>
              <h2 className="text-3xl font-bold mt-3">{value}</h2>
            </div>
          ))}
        </section>

        {/* HOTEL INFORMATION */}

        <section className="bg-[#1E1A24] border border-[#4A4455] rounded-xl p-6">
          <div className="flex justify-between items-center gap-4 mb-6">
            <div>
              <h2 className="text-xl font-semibold">
                Hotel Information
              </h2>
              <p className="text-sm text-[#968DA1] mt-1">
                Manage your hotel profile details.
              </p>
            </div>

            {!editingHotel && (
              <button
                onClick={() => {
                  setHotelForm(hotel);
                  setEditingHotel(true);
                }}
                className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-2 rounded-lg"
              >
                Edit Information
              </button>
            )}
          </div>

          <form onSubmit={saveHotel}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                ["Hotel Name", "name"],
                ["Location", "location"],
                ["Contact Number", "contact"],
                ["Email Address", "email"],
              ].map(([label, field]) => (
                <div key={field}>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    {label}
                  </label>

                  <input
                    value={editingHotel ? hotelForm[field] : hotel[field]}
                    readOnly={!editingHotel}
                    onChange={(e) =>
                      setHotelForm({
                        ...hotelForm,
                        [field]: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              ))}

              <div className="md:col-span-2">
                <label className="block text-sm text-[#968DA1] mb-2">
                  Description
                </label>

                <textarea
                  rows="3"
                  value={
                    editingHotel
                      ? hotelForm.description
                      : hotel.description
                  }
                  readOnly={!editingHotel}
                  onChange={(e) =>
                    setHotelForm({
                      ...hotelForm,
                      description: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            {editingHotel && (
              <div className="flex gap-3 mt-6">
                <button
                  type="submit"
                  className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-2 rounded-lg"
                >
                  Save Changes
                </button>

                <button
                  type="button"
                  onClick={cancelHotelEdit}
                  className="border border-[#4A4455] px-5 py-2 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            )}
          </form>
        </section>

        {/* BALLROOM MANAGEMENT */}

        <section className="space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <div>
              <h2 className="text-xl font-semibold">
                Ballroom Management
              </h2>
              <p className="text-sm text-[#968DA1] mt-1">
                Total ballrooms: {hotel.halls.length}
              </p>
            </div>

            <button
              onClick={openAddHall}
              className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-3 rounded-lg"
            >
              + Add Ballroom
            </button>
          </div>

          {showHallForm && (
            <form
              onSubmit={saveHall}
              className="bg-[#1E1A24] border border-[#4A4455] rounded-xl p-6 space-y-5"
            >
              <h3 className="text-lg font-semibold">
                {editingHallId ? "Edit Ballroom" : "Add New Ballroom"}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  required
                  placeholder="Ballroom Name"
                  value={hallForm.name}
                  onChange={(e) =>
                    setHallForm({ ...hallForm, name: e.target.value })
                  }
                  className={inputClass}
                />

                <input
                  required
                  type="number"
                  min="1"
                  placeholder="Maximum Capacity"
                  value={hallForm.capacity}
                  onChange={(e) =>
                    setHallForm({ ...hallForm, capacity: e.target.value })
                  }
                  className={inputClass}
                />

                <input
                  type="number"
                  min="0"
                  placeholder="Width (meters)"
                  value={hallForm.width}
                  onChange={(e) =>
                    setHallForm({ ...hallForm, width: e.target.value })
                  }
                  className={inputClass}
                />

                <input
                  type="number"
                  min="0"
                  placeholder="Height (meters)"
                  value={hallForm.height}
                  onChange={(e) =>
                    setHallForm({ ...hallForm, height: e.target.value })
                  }
                  className={inputClass}
                />

                <input
                  placeholder="Facilities (comma separated)"
                  value={hallForm.facilities}
                  onChange={(e) =>
                    setHallForm({
                      ...hallForm,
                      facilities: e.target.value,
                    })
                  }
                  className={inputClass}
                />

                <select
                  value={hallForm.status}
                  onChange={(e) =>
                    setHallForm({ ...hallForm, status: e.target.value })
                  }
                  className={inputClass}
                >
                  <option>Available</option>
                  <option>In Use</option>
                  <option>Maintenance</option>
                </select>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-2 rounded-lg"
                >
                  {editingHallId ? "Update Ballroom" : "Save Ballroom"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowHallForm(false)}
                  className="border border-[#4A4455] px-5 py-2 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              placeholder="Search ballroom..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={inputClass}
            />

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className={inputClass}
            >
              <option>All</option>
              <option>Available</option>
              <option>In Use</option>
              <option>Maintenance</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredHalls.map((hall) => (
              <article
                key={hall.id}
                className="bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5"
              >
                <div className="flex justify-between items-start gap-3">
                  <h3 className="text-lg font-semibold">{hall.name}</h3>

                  <span className="text-xs bg-[#2C2833] text-[#C5FE32] px-3 py-1 rounded-full">
                    {hall.status}
                  </span>
                </div>

                <p className="text-sm text-[#968DA1] mt-5">
                  Maximum Guest Capacity
                </p>

                <p className="text-3xl font-bold mt-1">
                  {hall.capacity.toLocaleString()}
                </p>

                <div className="grid grid-cols-2 gap-3 mt-5 text-sm">
                  <div className="bg-[#100D16] rounded-lg p-3">
                    <p className="text-[#968DA1]">Width</p>
                    <p className="mt-1">{hall.width || "-"} m</p>
                  </div>

                  <div className="bg-[#100D16] rounded-lg p-3">
                    <p className="text-[#968DA1]">Height</p>
                    <p className="mt-1">{hall.height || "-"} m</p>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-sm text-[#968DA1] mb-2">Facilities</p>

                  <div className="flex flex-wrap gap-2">
                    {hall.facilities.map((facility, index) => (
                      <span
                        key={index}
                        className="text-xs bg-[#342D40] text-[#D3BBFF] px-3 py-2 rounded-full"
                      >
                        {facility}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mt-6">
                  <Link
                    to={`/hotels/${hotel._id}/halls/${hall.id}/layout`}
                    className="w-full border border-[#D3BBFF] text-[#D3BBFF] text-center rounded-lg py-2"
                  >
                    Design wall plan
                  </Link>
                  <button
                    onClick={() => openEditHall(hall)}
                    className="flex-1 border border-[#C5FE32] text-[#C5FE32] rounded-lg py-2"
                  >
                    Edit
                  </button>

                  <button
                    onClick={() => deleteHall(hall.id)}
                    className="flex-1 border border-red-400 text-red-400 rounded-lg py-2"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
        <AvailabilityCalendar
  halls={hotel.halls}
  bookings={bookings}
/>

        {/* BOOKING MANAGEMENT */}

        <section className="space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <div>
              <h2 className="text-xl font-semibold">
                Booking Management
              </h2>
              <p className="text-sm text-[#968DA1] mt-1">
                Manage event bookings and ballroom availability.
              </p>
            </div>

            <button
              onClick={openBookingForm}
              disabled={hotel.halls.length === 0}
              className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-3 rounded-lg disabled:opacity-40"
            >
              + Add Booking
            </button>
          </div>

          {/* NEW BOOKING FORM */}

          {showBookingForm && (
            <form
              onSubmit={saveBooking}
              className="bg-[#1E1A24] border border-[#4A4455] rounded-xl p-6 space-y-5"
            >
              <h3 className="text-lg font-semibold">New Event Booking</h3>

              {bookingMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-500/60 bg-red-500/10 px-4 py-3 text-sm text-red-300"
                >
                  {bookingMessage}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Event Name
                  </label>
                  <input
                    required
                    placeholder="Enter event name"
                    value={bookingForm.eventName}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        eventName: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Select Ballroom
                  </label>
                  <select
                    required
                    value={bookingForm.hallId}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        hallId: e.target.value,
                      })
                    }
                    className={inputClass}
                  >
                    {hotel.halls.map((hall) => (
                      <option key={hall.id} value={hall.id}>
                        {hall.name} — Capacity {hall.capacity}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Event Date
                  </label>
                  <input
                    required
                    type="date"
                    min={getLocalDateString()}
                    value={bookingForm.date}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        date: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Expected Guest Count
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={bookingForm.guestCount}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        guestCount: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Contact Person
                  </label>
                  <input
                    required
                    placeholder="Contact person's name"
                    value={bookingForm.contactPerson}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        contactPerson: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Contact Number
                  </label>
                  <input
                    required
                    placeholder="Contact number"
                    value={bookingForm.contactNumber}
                    onChange={(e) =>
                      setBookingForm({
                        ...bookingForm,
                        contactNumber: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-2 rounded-lg"
                >
                  Save Booking
                </button>

                <button
                  type="button"
                  onClick={() => setShowBookingForm(false)}
                  className="border border-[#4A4455] px-5 py-2 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* BOOKING FILTERS */}

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              placeholder="Search event or ballroom..."
              value={bookingSearch}
              onChange={(e) => setBookingSearch(e.target.value)}
              className={inputClass}
            />

            <select
              value={bookingFilter}
              onChange={(e) => setBookingFilter(e.target.value)}
              className={inputClass}
            >
              <option>All</option>
              <option>Pending</option>
              <option>Confirmed</option>
              <option>Cancelled</option>
            </select>
          </div>

          {/* BOOKINGS TABLE */}

          <div className="overflow-x-auto bg-[#1E1A24] border border-[#4A4455] rounded-xl">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#2C2833] text-[#D3BBFF]">
                <tr>
                  <th className="p-4">Event</th>
                  <th className="p-4">Ballroom</th>
                  <th className="p-4">Date</th>
                  <th className="p-4">Guests</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredBookings.map((booking) => (
                  <tr
                    key={booking.id}
                    className="border-t border-[#4A4455]"
                  >
                    <td className="p-4 font-semibold">
                      {booking.eventName}
                      <p className="text-xs text-[#968DA1] mt-1">
                        {booking.contactPerson}
                      </p>
                    </td>

                    <td className="p-4">{booking.hallName}</td>
                    <td className="p-4">{booking.date}</td>
                    <td className="p-4">
                      {booking.guestCount.toLocaleString()}
                    </td>

                    <td className="p-4">
                      <select
                        value={booking.status}
                        disabled={booking.fromEvent}
                        onChange={(e) =>
                          updateBookingStatus(
                            booking.id,
                            e.target.value
                          )
                        }
                        className={`rounded-lg p-2 ${statusClass(
                          booking.status
                        )}`}
                      >
                        <option>Pending</option>
                        <option>Confirmed</option>
                        <option>Cancelled</option>
                      </select>
                    </td>

                    <td className="p-4">
                      {booking.fromEvent ? "Managed by organizer" : <button
                        onClick={() => deleteBooking(booking.id)}
                        className="text-red-400 border border-red-400 rounded-lg px-3 py-2"
                      >
                        Delete
                      </button>}
                    </td>
                  </tr>
                ))}

                {filteredBookings.length === 0 && (
                  <tr>
                    <td
                      colSpan="6"
                      className="p-8 text-center text-[#968DA1]"
                    >
                      No bookings found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="text-center text-xs text-[#968DA1] border-t border-[#4A4455] pt-6">
          EventFlow EMS — Hotel Management Module
        </footer>
      </main>
    </div>
  );
}
