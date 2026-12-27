import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useDemoData } from './hooks/useDemoData';
import { useDemoFilter } from './hooks/useDemoFilter';
import Hero from './components/discovery/Hero';
import AddEditModal from './components/management/AddEditModal';
import SearchBar from './components/discovery/SearchBar';
import CategoryGrid from './components/discovery/CategoryGrid';
import DemoList from './components/discovery/DemoList';
import { CATEGORIES } from './constants/categoryData';
import DemoJumpNav from './components/discovery/DemoJumpNav';
import { resolveCategory, getExtraCategories, normalizeCategory } from './utils/categoryUtils';
import { searchCategoriesWithDemos } from './utils/discoverySearch';

export default function App() {
  const { entries, loading, error, refetch } = useDemoData();
  const { query, setQuery, region, setRegion, regions, groups } = useDemoFilter(entries);

  const [selectedCategory, setSelectedCategory] = useState(() => {
    return localStorage.getItem('navagis_selectedCategory') || null;
  });

  const [categorySearchQuery, setCategorySearchQuery] = useState(() => {
    return localStorage.getItem('navagis_categorySearchQuery') || '';
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDemo, setEditingDemo] = useState(null);

  const [currentPage, setCurrentPage] = useState(() => {
    const savedPage = localStorage.getItem('navagis_currentPage');
    return savedPage ? parseInt(savedPage, 10) : 1;
  });
  const itemsPerPage = 12;

  const [scrolled, setScrolled] = useState(false);
  const [pendingDemoId, setPendingDemoId] = useState(null);

  useEffect(() => {
    if (selectedCategory) {
      localStorage.setItem('navagis_selectedCategory', selectedCategory);
    } else {
      localStorage.removeItem('navagis_selectedCategory');
    }
  }, [selectedCategory]);

  useEffect(() => {
    localStorage.setItem('navagis_categorySearchQuery', categorySearchQuery);
  }, [categorySearchQuery]);

  useEffect(() => {
    localStorage.setItem('navagis_currentPage', currentPage.toString());
  }, [currentPage]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 280);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const allCategories = useMemo(
    () => [...CATEGORIES, ...getExtraCategories(entries || [])],
    [entries]
  );

  const categoryResults = useMemo(
    () => searchCategoriesWithDemos(allCategories, entries, categorySearchQuery),
    [allCategories, entries, categorySearchQuery]
  );

  const categoryFilteredDemos = useMemo(() => {
    const allDemos = groups.flatMap(([category, categoryDemos]) =>
      categoryDemos.map((demo) => {
        const raw = demo.category || category;
        return { ...demo, categoryName: resolveCategory(raw) || raw };
      })
    );

    if (!selectedCategory) return allDemos;

    const target = normalizeCategory(selectedCategory);
    return allDemos.filter((demo) => normalizeCategory(demo.categoryName) === target);
  }, [groups, selectedCategory]);

  const totalPages = Math.ceil(categoryFilteredDemos.length / itemsPerPage);

  const currentDemos = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return categoryFilteredDemos.slice(startIndex, startIndex + itemsPerPage);
  }, [categoryFilteredDemos, currentPage, itemsPerPage]);

  useEffect(() => {
    if (pendingDemoId === null || !selectedCategory) return;
    if (!currentDemos.some((demo) => String(demo.id) === pendingDemoId)) return;

    const frame = requestAnimationFrame(() => {
      const row = document.getElementById(`demo-${pendingDemoId}`);
      row?.scrollIntoView({ block: 'start', behavior: 'instant' });
      setPendingDemoId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingDemoId, selectedCategory, currentDemos]);

  const handleSelectCategory = (catName) => {
    setPendingDemoId(null);
    setSelectedCategory(catName);
    setCurrentPage(1);
    setQuery('');
    setRegion('ALL');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectDemo = (catName, demo) => {
    const target = normalizeCategory(catName);
    const categoryDemos = entries.filter((entry) =>
      normalizeCategory(resolveCategory(entry.category) || entry.category || 'Uncategorized') === target
    );
    const index = categoryDemos.findIndex((entry) => String(entry.id) === String(demo.id));

    setQuery('');
    setRegion('ALL');
    setSelectedCategory(catName);
    setCurrentPage(index >= 0 ? Math.floor(index / itemsPerPage) + 1 : 1);
    setPendingDemoId(String(demo.id));
  };

  const handleGoHome = () => {
    setPendingDemoId(null);
    setSelectedCategory(null);
    setCategorySearchQuery('');
    setQuery('');
    setRegion('ALL');
    setCurrentPage(1);

    localStorage.removeItem('navagis_selectedCategory');
    localStorage.removeItem('navagis_categorySearchQuery');
    localStorage.removeItem('navagis_currentPage');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToCategories = () => {
    setPendingDemoId(null);
    setSelectedCategory(null);
    setQuery('');
    setRegion('ALL');
    setCurrentPage(1);

    localStorage.removeItem('navagis_selectedCategory');
    localStorage.removeItem('navagis_currentPage');

    setTimeout(() => {
      const categoryElement = document.getElementById('categories-section');
      if (categoryElement) {
        categoryElement.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 50);
  };

  const handleOpenAddModal = useCallback(() => {
    setEditingDemo(null);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const handleClearFilters = useCallback((e) => {
    e.preventDefault();
    setQuery('');
    setRegion('ALL');
  }, [setQuery, setRegion]);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p className="loading-text-screen">Loading Navagis Demo Portal...</p>
      </div>
    );
  }

  if (error) return <div className="error-screen">Error: {error}</div>;

  const isNavbarSolid = selectedCategory || scrolled;

  return (
    <div className="app-shell">

      {/* TOP HEADER */}
      <header className={`app-header ${isNavbarSolid ? 'navbar-white' : 'navbar-transparent'}`}>
        <div className="header-left">
          <div
            className="logo-section"
            onClick={handleGoHome}
            style={{ cursor: 'pointer' }}
            title="Back to Home"
          >
            <img
              src={isNavbarSolid ? "/Navagis-Logo-Red.webp" : "/Navagis-Logo-White.png"}
              alt="Navagis Logo"
              className="navagis-logo"
            />
          </div>

          {selectedCategory && (
            <button
              type="button"
              className="btn-back-header"
              onClick={handleBackToCategories}
            >
              &larr; Back to Categories
            </button>
          )}
        </div>

        <button
          type="button"
          className={`btn-header ${isNavbarSolid ? 'btn-red' : 'btn-white-outline'}`}
          aria-label="Add a New Demo"
          onClick={handleOpenAddModal}
        >
          <span className="btn-icon">+</span>
          <span className="btn-text">Add a New Demo</span>
        </button>
      </header>

      {/* VIEW 1: CATEGORIES VIEW (HERO + CATEGORY GRID) */}
      {!selectedCategory && (
        <>
          <Hero />

          <main className="gallery-container" id="categories-section">
            <CategoryGrid
              categories={categoryResults}
              searchQuery={categorySearchQuery}
              onSearchChange={setCategorySearchQuery}
              onSelect={handleSelectCategory}
              onSelectDemo={handleSelectDemo}
            />
          </main>
        </>
      )}

      {/* VIEW 2: DEMO LIST VIEW (NO HERO BANNER) */}
      {selectedCategory && (
        <main className="gallery-container demo-view-container">
          <div className="demo-view-header">

            <h2 className="category-demo-title">
              <span className="category-title-highlight">{selectedCategory}</span> Demos
            </h2>

            <p className="demo-intro">
              Choose a demo and launch it live in a new tab. See how it works before you talk to us.
            </p>
          </div>

          <section className="demo-filter-section">
            <SearchBar 
              query={query} 
              onQueryChange={setQuery} 
              region={region} 
              onRegionChange={setRegion} 
              regions={regions.filter((r) => r !== 'EMEA')}
            />
            <div className="demo-summary">
              
              {(query || region !== 'ALL') && (
                <a href="#clear" onClick={handleClearFilters} className="demo-clear-link">
                  Clear filters
                </a>
              )}
            </div>
          </section>

          {currentDemos.length > 0 ? (
            <>

              {currentDemos.length > 1 && (
                <DemoJumpNav
                  demos={currentDemos}
                  startIndex={(currentPage - 1) * itemsPerPage}
                />
              )}
              
              <DemoList demos={currentDemos} />

              {/* PAGINATION */}
              {totalPages > 1 && (
                <div className="pagination-wrapper">
                  <button
                    type="button"
                    className="pagination-btn"
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                  >
                    &lt; Prev
                  </button>

                  <span className="pagination-info">
                    Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong>
                  </span>

                  <button
                    type="button"
                    className="pagination-btn"
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                  >
                    Next &gt;
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="discovery-empty">
              <p>No demos available for this category and filter selection.</p>
            </div>
          )}
        </main>
      )}

      {/* ADD / EDIT MODAL */}
      <AddEditModal 
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSaveSuccess={refetch}
        editingDemo={editingDemo}
        entries={entries}
      />
    </div>
  );
}
