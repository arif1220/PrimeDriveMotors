import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CAR_CATEGORIES } from '../data/catalog';
import { calculateDispatchQuote } from '../utils/businessRules';
import type { CarCategory, CarVehicle, FuelType } from '../types/models';
import { CarCard } from '../components/CarCard';
import { CarDetailModal } from '../components/CarDetailModal';

export const InventoryPage: React.FC = () => {
  const { cars, showroomSettings, navigate, setSelectedCarForOrder } = useApp();
  const initialCategory = (() => {
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category');
    return cat && CAR_CATEGORIES.includes(cat as CarCategory) ? (cat as 'All' | CarCategory) : 'All';
  })();

  const [queryText, setQueryText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | CarCategory>(initialCategory);
  const [fuelFilter, setFuelFilter] = useState<'All' | FuelType>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'economy'>('featured');
  const [detailCar, setDetailCar] = useState<CarVehicle | null>(null);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = cars.filter((car) => {
      if (selectedCategory !== 'All' && car.category !== selectedCategory) return false;
      if (fuelFilter !== 'All' && car.fuelType !== fuelFilter) return false;
      if (!q) return true;
      return (
        car.title.toLowerCase().includes(q) ||
        car.make.toLowerCase().includes(q) ||
        car.model.toLowerCase().includes(q) ||
        car.category.toLowerCase().includes(q) ||
        car.engine.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.priceUsd - b.priceUsd;
      if (sortBy === 'price_desc') return b.priceUsd - a.priceUsd;
      if (sortBy === 'economy') return b.kmPerLiter - a.kmPerLiter;
      return Number(b.featured) - Number(a.featured) || b.year - a.year;
    });
  }, [cars, queryText, selectedCategory, fuelFilter, sortBy]);

  const handleOrder = (car: CarVehicle) => {
    setSelectedCarForOrder(car);
    navigate('/order');
  };

  return (
    <div className="bg-[#F8FAFC] min-h-[80vh]">
      <section className="bg-[#0A0F1A] text-white py-14 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            Complete Showroom Lineup
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl mt-1 tracking-tight">
            Browse All Vehicles ({cars.length})
          </h1>
          <p className="text-slate-300 mt-2 max-w-2xl text-sm sm:text-base">
            Every vehicle can be ordered directly to your address for inspection and test drive by
            paying only distance-based petrol (or EV charging eq.) and driver fees in crypto.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        {/* Search & Filters */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search make, model, engine, or category..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="md:col-span-3 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                value={fuelFilter}
                onChange={(e) => setFuelFilter(e.target.value as 'All' | FuelType)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-amber-500"
                aria-label="Filter by fuel type"
              >
                <option value="All">All Fuel Types</option>
                <option value="Petrol">Petrol</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Electric">Electric EV</option>
                <option value="Diesel">Diesel</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-amber-500"
                aria-label="Sort vehicles"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="economy">Best Fuel Economy (km/L)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            {CAR_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0A0F1A] text-amber-400'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between text-sm text-slate-600">
          <span className="font-mono-num">
            Showing <strong className="text-[#0A0F1A]">{filtered.length}</strong> of {cars.length}{' '}
            vehicles
          </span>
          {(selectedCategory !== 'All' || fuelFilter !== 'All' || queryText) ? (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setFuelFilter('All');
                setQueryText('');
              }}
              className="text-amber-700 font-semibold hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          ) : null}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <p className="font-display font-bold text-lg text-[#0A0F1A]">No matching vehicles found</p>
            <p className="text-sm text-slate-500">
              Try clearing your search filter or ask our Admin team in Live Chat about upcoming stock.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((car) => {
              const est = calculateDispatchQuote(car, 15, showroomSettings).totalDispatchUsd;
              return (
                <CarCard
                  key={car.id}
                  car={car}
                  onViewDetails={setDetailCar}
                  onOrderTestDrive={handleOrder}
                  estimatedDispatchUsd={est}
                />
              );
            })}
          </div>
        )}
      </div>

      <CarDetailModal
        car={detailCar}
        onClose={() => setDetailCar(null)}
        onOrderTestDrive={handleOrder}
      />
    </div>
  );
};
