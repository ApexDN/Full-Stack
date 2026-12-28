
import React, { useMemo, useState } from "react";
import "../hotel.css";

const localDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function AvailabilityCalendar({
  halls = [],
  bookings = [],
}) {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const [selectedHall, setSelectedHall] = useState("All");
  const [selectedDate, setSelectedDate] = useState(
    localDate(new Date())
  );

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthName = currentMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const calendarDays = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  const getDayBookings = (day) => {
    if (!day) return [];

    const date = localDate(new Date(year, month, day));

    return bookings.filter(
      (booking) =>
        booking.date === date &&
        booking.status !== "Cancelled" &&
        (selectedHall === "All" ||
          String(booking.hallId) === selectedHall)
    );
  };

  const selectedBookings = useMemo(
    () =>
      bookings.filter(
        (booking) =>
          booking.date === selectedDate &&
          booking.status !== "Cancelled" &&
          (selectedHall === "All" ||
            String(booking.hallId) === selectedHall)
      ),
    [bookings, selectedDate, selectedHall]
  );

  const goMonth = (amount) => {
    setCurrentMonth(new Date(year, month + amount, 1));
  };

  const today = localDate(new Date());

  return (
    <section className="hotel-ui stitch-root hotel-card max-w-4xl mx-auto w-full bg-[#1E1A24] border border-[#4A4455] rounded-xl p-4 md:p-5 space-y-4">

      {/* HEADER */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            Ballroom Availability Calendar
          </h2>
          <p className="text-xs text-[#968DA1] mt-1">
            Check event bookings and available dates.
          </p>
        </div>

        <select
          value={selectedHall}
          onChange={(e) => setSelectedHall(e.target.value)}
          className="bg-[#100D16] border border-[#4A4455] rounded-lg px-3 py-2 text-sm"
        >
          <option value="All">All Ballrooms</option>
          {halls.map((hall) => (
            <option key={hall.id} value={String(hall.id)}>
              {hall.name}
            </option>
          ))}
        </select>
      </div>

      {/* MONTH NAVIGATION */}
      <div className="flex justify-between items-center">
        <button
          onClick={() => goMonth(-1)}
          className="border border-[#4A4455] rounded-lg px-3 py-1.5 text-sm hover:border-[#C5FE32]"
          aria-label="Previous month"
        >
          ←
        </button>

        <h3 className="text-base font-semibold">{monthName}</h3>

        <button
          onClick={() => goMonth(1)}
          className="border border-[#4A4455] rounded-lg px-3 py-1.5 text-sm hover:border-[#C5FE32]"
          aria-label="Next month"
        >
          →
        </button>
      </div>

      {/* CALENDAR GRID */}
      <div className="grid grid-cols-7 gap-1.5">

        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
          (day) => (
            <div
              key={day}
              className="text-center text-[11px] font-semibold text-[#968DA1] py-1"
            >
              {day}
            </div>
          )
        )}

        {calendarDays.map((day, index) => {
          const dayBookings = getDayBookings(day);

          const date = day
            ? localDate(new Date(year, month, day))
            : "";

          const isSelected = date === selectedDate;
          const isToday = date === today;

          const hasConfirmed = dayBookings.some(
            (booking) => booking.status === "Confirmed"
          );

          const hasPending = dayBookings.some(
            (booking) => booking.status === "Pending"
          );

          return (
            <button
              key={index}
              disabled={!day}
              onClick={() => day && setSelectedDate(date)}
              className={`
                hotel-calendar-day min-h-14 sm:min-h-16 rounded-md border p-1.5 text-left transition
                ${!day ? "border-transparent" : "border-[#4A4455]"}
                ${isSelected ? "bg-[#26391C] border-[#C5FE32]" : "bg-[#100D16]"}
                ${day ? "hover:border-[#C5FE32]" : ""}
              `}
            >
              {day && (
                <>
                  <span
                    className={`text-xs ${
                      isToday
                        ? "text-[#C5FE32] font-bold"
                        : "text-[#E8DFEE]"
                    }`}
                  >
                    {day}
                  </span>

                  <div className="flex gap-1 mt-1">
                    {hasConfirmed && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C5FE32]" />
                    )}

                    {hasPending && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    )}
                  </div>

                  {dayBookings.length > 0 && (
                    <p className="text-[9px] text-[#968DA1] mt-0.5">
                      {dayBookings.length} booking(s)
                    </p>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* LEGEND */}
      <div className="flex flex-wrap gap-4 text-[11px] text-[#B8B0C2]">
        <span className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#C5FE32]" />
          Confirmed
        </span>

        <span className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          Pending
        </span>
      </div>

      {/* SELECTED DATE BOOKINGS */}
      <div className="border-t border-[#4A4455] pt-3">
        <h3 className="text-sm font-semibold mb-2">
          Bookings on {selectedDate}
        </h3>

        {selectedBookings.length === 0 ? (
          <p className="text-xs text-[#968DA1]">
            No active bookings for this date. The selected ballroom is available.
          </p>
        ) : (
          <div className="anim-stagger space-y-2">
            {selectedBookings.map((booking) => (
              <div
                key={booking.id}
                className="hotel-card bg-[#100D16] border border-[#4A4455] rounded-lg p-3"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">
                      {booking.eventName}
                    </p>

                    <p className="text-xs text-[#968DA1] mt-1">
                      {booking.hallName} · {booking.guestCount} guests
                    </p>
                  </div>

                  <span
                    className={`text-[10px] px-2 py-1 rounded-full h-fit ${
                      booking.status === "Confirmed"
                        ? "bg-[#26391C] text-[#C5FE32]"
                        : "bg-[#342D40] text-amber-300"
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
