
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import HandoffQueue from './components/HandoffQueue.jsx';
import { API_URL } from './auth.js';
import './hotel.css';

// Count-up animation for dashboard statistics only
function CountUpNumber({ value }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const target = Number(value);

    if (!Number.isFinite(target)) {
      setCount(0);
      return;
    }

    const duration = 1200;
    const startTime = performance.now();
    let frameId;

    const animate = (currentTime) => {
      const progress = Math.min(
        (currentTime - startTime) / duration,
        1
      );

      const easedProgress = 1 - Math.pow(1 - progress, 3);

      setCount(Math.round(target * easedProgress));

      if (progress < 1) {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return <>{count.toLocaleString()}</>;
}

function HotelAdminDashboard({ onLogout }) {
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      const token = localStorage.getItem('token');

      if (!token) {
        navigate('/login');
        return;
      }

      try {
        setLoading(true);
        setError('');

        const response = await fetch(`${API_URL}/hotel/dashboard`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });

        const body = await response.json();

        if (!response.ok) {
          throw new Error(
            body.message || 'Unable to load hotel dashboard'
          );
        }

        setDashboard(body.data);
      } catch (err) {
        setError(err.message || 'Something went wrong');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    if (onLogout) {
      onLogout();
    }

    navigate('/login');
  };

  const hotel = dashboard?.hotel;
  const hallSummary = dashboard?.hallSummary;
  const menuSummary = dashboard?.menuSummary;

  const summaryCards = [
    {
      label: 'Total Ballrooms',
      value: hallSummary?.totalHalls,
      countUp: true,
      description: 'Registered halls',
      color: '#C5FE32',
    },
    {
      label: 'Total Hall Capacity',
      value: hallSummary?.totalCapacity,
      countUp: true,
      description: 'Maximum guest capacity',
      color: '#E8DFEE',
    },
    {
      label: 'Available Menus',
      value: menuSummary?.totalMenus,
      countUp: true,
      description: 'Registered banquet menus',
      color: '#FFB783',
    },
    {
      label: 'Average Menu Price',
      value:
        menuSummary?.averagePricePerPerson !== undefined
          ? `Rs. ${Number(
              menuSummary.averagePricePerPerson
            ).toLocaleString()}`
          : '—',
      countUp: false,
      description: 'Price per person',
      color: '#D3BBFF',
    },
  ];

  return (
    <div className="hotel-ui stitch-root min-h-screen bg-[#100D16] text-[#E8DFEE] flex flex-col md:flex-row">

      {/* Sidebar */}
      <aside className="w-full md:w-60 shrink-0 bg-[#100D16] border-r border-[#4A4455] p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-2xl font-heading font-bold">
              Marquee
            </h2>

            <span className="text-xs bg-[#4A4455] text-[#D3BBFF] px-3 py-1 rounded-full">
              Hotel Admin
            </span>
          </div>

          <p className="text-xs uppercase tracking-wider text-[#968DA1] mb-3">
            Venue Control
          </p>

          <nav className="space-y-2">
            <a
              href="#overview"
              className="block rounded-lg bg-[#4A4455] text-[#D3BBFF] px-3 py-3"
            >
              Venue & Bookings
            </a>

            <a
              href="#ballrooms"
              className="block rounded-lg px-3 py-3 text-[#CCC3D8] hover:bg-[#221E28]"
            >
              Ballrooms & Capacity
            </a>

            <a
              href="/hotel-admin/hotel"
              className="block rounded-lg px-3 py-3 text-[#CCC3D8] hover:bg-[#221E28]"
            >
              Hotel Management
            </a>

            <a
              href="#approvals"
              className="block rounded-lg px-3 py-3 text-[#CCC3D8] hover:bg-[#221E28]"
            >
              Layout Approvals
            </a>

            <a
              href="/hotel-admin/menus"
              className="block rounded-lg px-3 py-3 text-[#CCC3D8] hover:bg-[#221E28]"
            >
              Banquet & Catering
            </a>
          </nav>
        </div>

        <div className="border-t border-[#4A4455] pt-5 mt-8">
          <p className="font-semibold">
            {hotel?.name || 'Hotel Account'}
          </p>

          <p className="text-sm text-[#968DA1]">
            {hotel?.location || 'Hotel Admin'}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">

        <header className="bg-[#100D16] border-b border-[#4A4455] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#CCC3D8]">
            {hotel?.name || 'Hotel'} /{' '}
            <span className="text-white">
              Venue & Bookings
            </span>
          </p>

          <div className="flex gap-3">
            <a
              href="/hotel-admin/hotel"
              className="border border-[#4A4455] rounded-full px-4 py-2 text-sm hover:border-[#D3BBFF]"
            >
              Manage Hotel
            </a>

            <a
              href="/hotel-admin/menus"
              className="bg-[#C5FE32] text-[#263500] font-semibold rounded-full px-5 py-2 text-sm"
            >
              Manage Menus
            </a>

            <button
              onClick={handleLogout}
              className="border border-red-400 text-red-400 rounded-full px-4 py-2 text-sm hover:bg-red-400 hover:text-white"
            >
              Logout
            </button>
          </div>
        </header>

        <main
          id="overview"
          className="max-w-7xl mx-auto p-6 space-y-6"
        >

          {/* Page Heading */}
          <section className="flex flex-wrap justify-between items-end gap-4">
            <div>
              <h1 className="font-heading text-2xl font-semibold">
                Hotel Venue & Ballroom Control
              </h1>

              <p className="text-sm text-[#968DA1] mt-2">
                Manage your hotel information, halls and banquet menus.
              </p>
            </div>

            {hotel?.approvalStatus && (
              <span className="bg-[#2C2833] text-[#D3BBFF] rounded-full px-4 py-2 text-xs font-semibold">
                Hotel Status: {hotel.approvalStatus}
              </span>
            )}
          </section>

          {/* Loading */}
          {loading && (
            <div className="anim-shimmer bg-[#1E1A24] border border-[#4A4455] rounded-xl p-8 text-center">
              <p className="text-[#D3BBFF]">
                Loading hotel dashboard...
              </p>
            </div>
          )}

          {/* Error */}
          {!loading && error && (
            <div className="bg-[#1E1A24] border border-red-400 rounded-xl p-6">
              <h2 className="text-red-400 font-semibold">
                Dashboard could not be loaded
              </h2>

              <p className="text-sm text-[#CCC3D8] mt-2">
                {error}
              </p>

              <button
                onClick={() => window.location.reload()}
                className="mt-4 border border-[#4A4455] rounded-full px-4 py-2 text-sm"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Dashboard Data */}
          {!loading && !error && dashboard && (
            <>
              {/* Summary Cards */}
              <section className="anim-stagger grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {summaryCards.map((card) => (
                  <article
                    key={card.label}
                    className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5"
                  >
                    <p className="text-sm text-[#968DA1]">
                      {card.label}
                    </p>

                    <h2
                      className="font-heading text-2xl font-bold mt-2"
                      style={{ color: card.color }}
                    >
                      {card.countUp &&
                      card.value !== undefined &&
                      Number.isFinite(Number(card.value)) ? (
                        <CountUpNumber value={card.value} />
                      ) : (
                        card.value ?? '—'
                      )}
                    </h2>

                    <p className="text-xs text-[#968DA1] mt-2">
                      {card.description}
                    </p>
                  </article>
                ))}
              </section>

              {/* Hotel Information */}
              <section className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="font-semibold text-lg">
                      Hotel Information
                    </h2>

                    <p className="text-sm text-[#968DA1] mt-1">
                      Your registered hotel details
                    </p>
                  </div>

                  <a
                    href="/hotel-admin/hotel"
                    className="border border-[#4A4455] rounded-full px-4 py-2 text-xs hover:border-[#D3BBFF]"
                  >
                    Edit Hotel
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5">
                  <div>
                    <p className="text-xs text-[#968DA1]">
                      Hotel Name
                    </p>

                    <p className="mt-1 font-medium">
                      {hotel?.name || 'Not available'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#968DA1]">
                      Location
                    </p>

                    <p className="mt-1 font-medium">
                      {hotel?.location || 'Not available'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#968DA1]">
                      Approval Status
                    </p>

                    <p className="mt-1 font-medium capitalize">
                      {hotel?.approvalStatus || 'Not available'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#968DA1]">
                      Menu Types
                    </p>

                    <p className="mt-1 font-medium">
                      {menuSummary?.menuTypes?.length
                        ? menuSummary.menuTypes.join(', ')
                        : 'No menus registered'}
                    </p>
                  </div>
                </div>
              </section>

              {/* Ballroom Summary */}
              <section
                id="ballrooms"
                className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5"
              >
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <h2 className="font-semibold text-lg">
                      Ballrooms & Capacity
                    </h2>

                    <p className="text-sm text-[#968DA1] mt-1">
                      Hall information from your hotel account
                    </p>
                  </div>

                  <a
                    href="/hotel-admin/hotel"
                    className="border border-[#4A4455] rounded-full px-4 py-2 text-xs hover:border-[#D3BBFF]"
                  >
                    Manage Halls
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
                  <div className="hotel-card bg-[#2C2833] rounded-lg p-4">
                    <p className="text-sm text-[#968DA1]">
                      Registered Halls
                    </p>

                    <p className="text-2xl font-bold text-[#C5FE32] mt-2">
                      {hallSummary?.totalHalls ?? 0}
                    </p>
                  </div>

                  <div className="hotel-card bg-[#2C2833] rounded-lg p-4">
                    <p className="text-sm text-[#968DA1]">
                      Total Capacity
                    </p>

                    <p className="text-2xl font-bold text-[#D3BBFF] mt-2">
                      {hallSummary?.totalCapacity?.toLocaleString() ?? 0}
                    </p>
                  </div>
                </div>
              </section>

              {/* Layout Handoffs - intentionally static */}
              <section
                id="approvals"
                className="bg-[#1E1A24] border border-[#4A4455] rounded-xl overflow-hidden"
              >
                <div className="p-5 border-b border-[#4A4455]">
                  <h2 className="font-semibold">
                    Organizer Booking & Floor Plan Queue
                  </h2>

                  <p className="text-xs text-[#968DA1] mt-2">
                    Received event layouts and booking information
                  </p>
                </div>

                <div className="p-5">
                  <HandoffQueue />
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default HotelAdminDashboard;
