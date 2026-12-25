
import React, { useEffect, useState } from "react";
import AvailabilityCalendar from "./AvailabilityCalendar";


const STORAGE_KEY = "eventflow_hotel_demo";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const apiRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("token");

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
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

const defaultHotel = {
  name: "Atelier Suites",
  location: "Colombo, Sri Lanka",
  contact: "+94 11 234 5678",
  email: "info@ateliersuites.lk",
  description:
    "Premium event venue offering elegant spaces for corporate events, weddings and special occasions.",
  halls: [
    {
      id: 1,
      name: "Skyline Ballroom",
      capacity: 1500,
      width: 80,
      height: 60,
      facilities: ["Stage", "Sound System", "Lighting"],
      status: "Available",
    },
    {
      id: 2,
      name: "Grand Atrium",
      capacity: 1000,
      width: 60,
      height: 45,
      facilities: ["Exhibition Space", "Air Conditioning"],
      status: "Available",
    },
    {
      id: 3,
      name: "Rooftop Terrace",
      capacity: 500,
      width: 40,
      height: 30,
      facilities: ["Outdoor Space", "Acoustic Sound"],
      status: "Available",
    },
  ],
  bookings: [],
};

function readHotel() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultHotel;

    const parsed = JSON.parse(saved);

    return {
      ...defaultHotel,
      ...parsed,
      halls: parsed.halls || defaultHotel.halls,
      bookings: parsed.bookings || [],
    };
  } catch {
    return defaultHotel;
  }
}

const inputClass =
  "w-full bg-[#100D16] border border-[#4A4455] rounded-lg p-3 text-white outline-none focus:border-[#C5FE32]";

export default function HotelManagement() {
  const [hotel, setHotel] = useState(readHotel);
  const [editingHotel, setEditingHotel] = useState(false);
  const [hotelForm, setHotelForm] = useState(readHotel);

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

  useEffect(() => {
  const loadHotel = async () => {
    try {
      const data = await apiRequest("/hotels");

      const selectedHotel = Array.isArray(data) ? data[0] : data;

      if (!selectedHotel) {
        setMessage("No hotel is assigned to this account.");
        return;
      }

      const mappedHotel = {
        ...selectedHotel,
        email: "",
        halls: (selectedHotel.halls || []).map((hall) => ({
          ...hall,
          id: hall._id,
          facilities: [],
          status: "Available",
        })),
        bookings: [],
      };

      setHotel(mappedHotel);
      setHotelForm(mappedHotel);
    } catch (error) {
      setMessage(error.message);
    }
  };

  loadHotel();
}, []);

  // HOTEL INFORMATION

  const saveHotel = (event) => {
    event.preventDefault();

    if (!hotelForm.name.trim() || !hotelForm.location.trim()) {
      notify("Please enter the hotel name and location.");
      return;
    }

    setHotel((previous) => ({
      ...previous,
      ...hotelForm,
    }));

    setEditingHotel(false);
    notify("Hotel information saved successfully.");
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
      id: editingHallId || Date.now(),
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

    setHotel((previous) => ({
      ...previous,
      halls: editingHallId
        ? previous.halls.map((hall) =>
            hall.id === editingHallId ? hallData : hall
          )
        : [...previous.halls, hallData],
    }));

    setShowHallForm(false);
    setEditingHallId(null);
    setHallForm(emptyHall);
    notify("Ballroom saved successfully.");
  };

  const deleteHall = (id) => {
    const hasBookings = hotel.bookings.some(
      (booking) =>
        booking.hallId === id && booking.status !== "Cancelled"
    );

    if (hasBookings) {
      notify("This ballroom has active bookings. Cancel those bookings first.");
      return;
    }

    if (!window.confirm("Delete this ballroom?")) return;

    setHotel((previous) => ({
      ...previous,
      halls: previous.halls.filter((hall) => hall.id !== id),
    }));

    notify("Ballroom deleted successfully.");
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

  const saveBooking = (event) => {
    event.preventDefault();

    const hall = hotel.halls.find(
      (item) => String(item.id) === String(bookingForm.hallId)
    );

    if (!hall) {
      setBookingMessage("Please select a valid ballroom.");
      return;
    }

    if (Number(bookingForm.guestCount) > hall.capacity) {
      setBookingMessage(
        `Guest count exceeds the capacity of ${hall.name} (${hall.capacity}).`
      );
      return;
    }

    // A ballroom can have only one active booking per date.
    // Compare IDs as strings because select inputs return string values.
    const conflict = hotel.bookings.some(
      (booking) =>
        String(booking.hallId) === String(hall.id) &&
        booking.date === bookingForm.date &&
        booking.status !== "Cancelled"
    );

    if (conflict) {
      setBookingMessage("This ballroom already has an active booking on that date.");
      return;
    }

    const newBooking = {
      id: Date.now(),
      eventName: bookingForm.eventName.trim(),
      hallId: hall.id,
      hallName: hall.name,
      date: bookingForm.date,
      guestCount: Number(bookingForm.guestCount),
      contactPerson: bookingForm.contactPerson.trim(),
      contactNumber: bookingForm.contactNumber.trim(),
      status: "Pending",
      createdAt: new Date().toISOString(),
    };

    setHotel((previous) => ({
      ...previous,
      bookings: [...previous.bookings, newBooking],
    }));

    setShowBookingForm(false);
    setBookingForm(emptyBooking);
    setBookingMessage("");
    notify("Booking added successfully.");
  };

  const updateBookingStatus = (id, status) => {
    const targetBooking = hotel.bookings.find(
      (booking) => String(booking.id) === String(id)
    );

    if (!targetBooking) return;

    // Do not allow a cancelled booking to be reactivated if another
    // active booking already occupies the same ballroom and date.
    if (status !== "Cancelled") {
      const conflict = hotel.bookings.some(
        (booking) =>
          String(booking.id) !== String(id) &&
          String(booking.hallId) === String(targetBooking.hallId) &&
          booking.date === targetBooking.date &&
          booking.status !== "Cancelled"
      );

      if (conflict) {
        notify("Cannot activate this booking. This ballroom already has another active booking on that date.");
        return;
      }
    }

    setHotel((previous) => ({
      ...previous,
      bookings: previous.bookings.map((booking) =>
        String(booking.id) === String(id)
          ? { ...booking, status }
          : booking
      ),
    }));

    notify(`Booking status changed to ${status}.`);
  };

  const deleteBooking = (id) => {
    if (!window.confirm("Delete this booking?")) return;

    setHotel((previous) => ({
      ...previous,
      bookings: previous.bookings.filter(
        (booking) => booking.id !== id
      ),
    }));

    notify("Booking deleted successfully.");
  };

  const filteredBookings = hotel.bookings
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

  const pendingBookings = hotel.bookings.filter(
    (booking) => booking.status === "Pending"
  ).length;

  const confirmedBookings = hotel.bookings.filter(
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
            Frontend Demo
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

                <div className="flex gap-2 mt-6">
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
  bookings={hotel.bookings}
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
                      <button
                        onClick={() => deleteBooking(booking.id)}
                        className="text-red-400 border border-red-400 rounded-lg px-3 py-2"
                      >
                        Delete
                      </button>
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
