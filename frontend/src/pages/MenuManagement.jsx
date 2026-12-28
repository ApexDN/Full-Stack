
import React, { useEffect, useMemo, useState } from 'react';

import { API_URL } from '../auth.js';
import '../hotel.css';

const emptyMenu = {
  name: '',
  description: '',
  type: 'Buffet',
  pricePerPerson: '',
  options: '',
};

const inputClass =
  'w-full bg-[#100D16] border border-[#4A4455] rounded-lg p-3 text-white outline-none focus:border-[#C5FE32]';

export default function MenuManagement() {
  const [menus, setMenus] = useState([]);
  const [hotelId, setHotelId] = useState('');
  const [menuForm, setMenuForm] = useState(emptyMenu);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const token = localStorage.getItem('token');

  const apiRequest = async (url, options = {}) => {
    const response = await fetch(`${API_URL}${url}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Request failed');
    }

    return result.data;
  };

  const loadMenus = async (id) => {
    const data = await apiRequest(`/hotels/${id}/menus`);
    setMenus(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    const initialize = async () => {
      try {
        if (!token) {
          setMessage('Please login before accessing Menu Management.');
          setLoading(false);
          return;
        }

        let user = null;

        try {
          user = JSON.parse(localStorage.getItem('user') || 'null');
        } catch {
          user = null;
        }

        // Verify the current user with the backend.
        const me = await apiRequest('/auth/me');
        user = me?.user || me || user;

        if (user) {
          localStorage.setItem('user', JSON.stringify(user));
        }

        if (user?.role !== 'hotel_admin') {
          setMessage(
            'Menu Management requires a hotel_admin account. Please login with an authorized hotel account.'
          );
          setLoading(false);
          return;
        }

        const assignedHotelId =
          typeof user.hotelId === 'object'
            ? user.hotelId?._id
            : user.hotelId;

        if (!assignedHotelId) {
          setMessage(
            'Your account has no assigned hotel. Please contact the platform administrator.'
          );
          setLoading(false);
          return;
        }

        setHotelId(assignedHotelId);
        await loadMenus(assignedHotelId);
      } catch (error) {
        setMessage(error.message);
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, []);

  const notify = (text) => setMessage(text);

  const openAddForm = () => {
    setMenuForm(emptyMenu);
    setEditingId(null);
    setMessage('');
    setShowForm(true);
  };

  const openEditForm = (menu) => {
    setMenuForm({
      name: menu.name || '',
      description: menu.description || '',
      type: menu.type || 'Buffet',
      pricePerPerson: String(menu.pricePerPerson ?? ''),
      options: (menu.options || []).join(', '),
    });

    setEditingId(menu._id);
    setMessage('');
    setShowForm(true);
  };

  const saveMenu = async (event) => {
    event.preventDefault();
    setMessage('');

    const name = menuForm.name.trim();
    const price = Number(menuForm.pricePerPerson);

    if (!name || !menuForm.description.trim()) {
      notify('Please enter the menu name and description.');
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      notify('Please enter a valid price per person.');
      return;
    }

    const menuData = {
      name,
      description: menuForm.description.trim(),
      type: menuForm.type,
      pricePerPerson: price,
      options: menuForm.options
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    };

    try {
      setSaving(true);

      if (editingId) {
        await apiRequest(
          `/hotels/${hotelId}/menus/${editingId}`,
          {
            method: 'PUT',
            body: JSON.stringify(menuData),
          }
        );

        notify('Menu updated successfully.');
      } else {
        await apiRequest(`/hotels/${hotelId}/menus`, {
          method: 'POST',
          body: JSON.stringify(menuData),
        });

        notify('New menu added successfully.');
      }

      await loadMenus(hotelId);
      setShowForm(false);
      setMenuForm(emptyMenu);
      setEditingId(null);
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteMenu = async (id) => {
    if (!window.confirm('Are you sure you want to delete this menu?')) {
      return;
    }

    try {
      await apiRequest(`/hotels/${hotelId}/menus/${id}`, {
        method: 'DELETE',
      });

      await loadMenus(hotelId);
      notify('Menu deleted successfully.');
    } catch (error) {
      notify(error.message);
    }
  };

  const filteredMenus = useMemo(() => {
    return menus.filter((menu) => {
      const matchesSearch =
        menu.name?.toLowerCase().includes(search.toLowerCase()) ||
        menu.description?.toLowerCase().includes(search.toLowerCase()) ||
        (menu.options || []).some((item) =>
          item.toLowerCase().includes(search.toLowerCase())
        );

      const matchesFilter =
        filter === 'All' || menu.type === filter;

      return matchesSearch && matchesFilter;
    });
  }, [menus, search, filter]);

  const averagePrice =
    menus.length > 0
      ? menus.reduce(
          (total, menu) => total + Number(menu.pricePerPerson),
          0
        ) / menus.length
      : 0;

  if (loading) {
    return (
      <div className="hotel-ui stitch-root min-h-screen bg-[#100D16] text-white flex items-center justify-center">
        <div className="anim-shimmer rounded-xl p-8">Loading Menu Management...</div>
      </div>
    );
  }

  if (!hotelId) {
    return (
      <div className="hotel-ui stitch-root min-h-screen bg-[#100D16] text-white p-8">
        <h1 className="text-2xl font-bold mb-4">Menu Management</h1>
        <div className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5">
          <p className="text-red-300">{message}</p>
          <button
            onClick={() => {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              window.location.href = '/login';
            }}
            className="mt-5 bg-[#C5FE32] text-[#263500] px-5 py-2 rounded-lg font-semibold"
          >
            Login Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="hotel-ui stitch-root min-h-screen bg-[#100D16] text-[#E8DFEE]">
      <main className="max-w-7xl mx-auto p-5 md:p-8 space-y-8">
        <header className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <p className="text-sm text-[#968DA1]">
              Hotel Admin / Menu Management
            </p>
            <h1 className="text-3xl font-bold mt-2">
              Menu Management
            </h1>
            <p className="text-sm text-[#968DA1] mt-2">
              Manage menus saved in the EventFlow database.
            </p>
          </div>

          <span className="bg-[#2C2833] text-[#C5FE32] px-4 py-2 rounded-full text-xs">
            MongoDB Connected
          </span>
        </header>

        {message && (
          <div className="bg-[#24301B] border border-[#526B35] text-[#C5FE32] rounded-lg p-4 flex justify-between gap-3">
            <span>{message}</span>
            <button onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        <section className="anim-stagger grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5">
            <p className="text-sm text-[#968DA1]">Total Menus</p>
            <h2 className="text-3xl font-bold mt-3">{menus.length}</h2>
          </div>

          <div className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5">
            <p className="text-sm text-[#968DA1]">
              Average Price Per Person
            </p>
            <h2 className="text-3xl font-bold mt-3">
              LKR {averagePrice.toLocaleString('en-US', {
                maximumFractionDigits: 2,
              })}
            </h2>
          </div>
        </section>

        <section className="space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-4">
            <div>
              <h2 className="text-xl font-semibold">Available Menus</h2>
              <p className="text-sm text-[#968DA1] mt-1">
                Total menus: {menus.length}
              </p>
            </div>

            <button
              onClick={openAddForm}
              className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-3 rounded-lg"
            >
              + Add New Menu
            </button>
          </div>

          {showForm && (
            <form
              onSubmit={saveMenu}
              className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-6 space-y-5"
            >
              <h3 className="text-lg font-semibold">
                {editingId ? 'Edit Menu' : 'Create New Menu'}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Menu Name
                  </label>
                  <input
                    required
                    value={menuForm.name}
                    onChange={(e) =>
                      setMenuForm({ ...menuForm, name: e.target.value })
                    }
                    className={inputClass}
                    placeholder="Example: Wedding Premium Menu"
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Menu Type
                  </label>
                  <select
                    value={menuForm.type}
                    onChange={(e) =>
                      setMenuForm({ ...menuForm, type: e.target.value })
                    }
                    className={inputClass}
                  >
                    <option>Buffet</option>
                    <option>Vegetarian</option>
                    <option>Non-Vegetarian</option>
                    <option>Set Menu</option>
                    <option>Corporate</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Price Per Person (LKR)
                  </label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={menuForm.pricePerPerson}
                    onChange={(e) =>
                      setMenuForm({
                        ...menuForm,
                        pricePerPerson: e.target.value,
                      })
                    }
                    className={inputClass}
                    placeholder="2500"
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Food Items / Menu Options
                  </label>
                  <input
                    value={menuForm.options}
                    onChange={(e) =>
                      setMenuForm({ ...menuForm, options: e.target.value })
                    }
                    className={inputClass}
                    placeholder="Rice, Chicken, Salad, Dessert"
                  />
                  <p className="text-xs text-[#968DA1] mt-2">
                    Separate food items using commas.
                  </p>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm text-[#968DA1] mb-2">
                    Description
                  </label>
                  <textarea
                    required
                    rows="3"
                    value={menuForm.description}
                    onChange={(e) =>
                      setMenuForm({
                        ...menuForm,
                        description: e.target.value,
                      })
                    }
                    className={inputClass}
                    placeholder="Describe the menu..."
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[#C5FE32] text-[#263500] font-semibold px-5 py-2 rounded-lg disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Menu'
                      : 'Save Menu'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setMenuForm(emptyMenu);
                    setEditingId(null);
                  }}
                  className="border border-[#4A4455] px-5 py-2 rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              placeholder="Search menu or food item..."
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
              <option>Buffet</option>
              <option>Vegetarian</option>
              <option>Non-Vegetarian</option>
              <option>Set Menu</option>
              <option>Corporate</option>
            </select>
          </div>

          {filteredMenus.length === 0 ? (
            <div className="bg-[#1E1A24] border border-[#4A4455] rounded-xl p-10 text-center">
              <h3 className="text-lg font-semibold">No Menus Found</h3>
              <p className="text-sm text-[#968DA1] mt-2">
                Add a new menu to get started.
              </p>
            </div>
          ) : (
            <div className="anim-stagger grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredMenus.map((menu) => (
                <article
                  key={menu._id}
                  className="hotel-card bg-[#1E1A24] border border-[#4A4455] rounded-xl p-5"
                >
                  <div className="flex justify-between items-start gap-3">
                    <h3 className="text-lg font-semibold">{menu.name}</h3>
                    <span className="text-xs bg-[#342D40] text-[#D3BBFF] px-3 py-1 rounded-full">
                      {menu.type}
                    </span>
                  </div>

                  <p className="text-sm text-[#968DA1] mt-3">
                    {menu.description}
                  </p>

                  <div className="mt-5">
                    <p className="text-sm text-[#968DA1]">
                      Price Per Person
                    </p>
                    <p className="text-2xl font-bold text-[#C5FE32] mt-1">
                      LKR {Number(menu.pricePerPerson).toLocaleString('en-US')}
                    </p>
                  </div>

                  <div className="mt-5">
                    <p className="text-sm text-[#968DA1] mb-2">
                      Menu Options
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {(menu.options || []).map((item, index) => (
                        <span
                          key={index}
                          className="text-xs bg-[#342D40] text-[#D3BBFF] px-3 py-2 rounded-full"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 mt-6">
                    <button
                      onClick={() => openEditForm(menu)}
                      className="flex-1 border border-[#C5FE32] text-[#C5FE32] rounded-lg py-2"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => deleteMenu(menu._id)}
                      className="flex-1 border border-red-400 text-red-400 rounded-lg py-2"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <footer className="text-center text-xs text-[#968DA1] border-t border-[#4A4455] pt-6">
          EventFlow EMS — Menu Management Module
        </footer>
      </main>
    </div>
  );
}
