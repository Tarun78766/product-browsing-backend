import React, { useState, useEffect } from "react";
import axios from "axios";
import { 
  Database, 
  WifiOff, 
  RefreshCw, 
  AlertCircle, 
  Calendar, 
  TrendingUp, 
  Package, 
  Filter, 
  Tag,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft
} from "lucide-react";


const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

function App() {
  // State for data
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  
  // State for filters & button-based pagination
  const [selectedCategory, setSelectedCategory] = useState("");
  const [limit, setLimit] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);
  
  // pageCursors[0] = null (page 1), pageCursors[1] = cursor to fetch page 2, etc.
  const [pageCursors, setPageCursors] = useState([null]);
  const [hasMore, setHasMore] = useState(false);
  
  // State for UI indicators
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [inserting, setInserting] = useState(false);

  // Stats computed from active items
  const [stats, setStats] = useState({
    totalCount: 0,
    avgPrice: 0,
    minPrice: 0,
    maxPrice: 0
  });

  // Verify connection to the backend
  const checkConnection = async () => {
    setCheckingConnection(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/`, { timeout: 3000 });
      if (response.data && response.data.status === "ok") {
        setIsConnected(true);
        setError(null);
      } else {
        setIsConnected(false);
      }
    } catch (err) {
      console.error("Backend health check failed:", err.message);
      setIsConnected(false);
    } finally {
      setCheckingConnection(false);
    }
  };

  // Fetch all categories once
  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/categories`);
      if (response.data && response.data.categories) {
        setCategories(response.data.categories);
      }
    } catch (err) {
      console.error("Failed to load categories:", err.message);
    }
  };

  // Fetch products for a specific page number
  const fetchProducts = async (pageNumber, currentCursors = pageCursors) => {
    setLoading(true);
    setError(null);

    try {
      const params = {
        limit: limit
      };

      if (selectedCategory) {
        params.category = selectedCategory;
      }

      // Retrieve the cursor needed for this page
      const cursorForPage = currentCursors[pageNumber - 1];
      if (cursorForPage) {
        params.cursor = cursorForPage;
      }

      const response = await axios.get(`${API_BASE_URL}/products`, { params });
      const { data, next_cursor, has_more } = response.data;
      
      setProducts(data || []);
      setHasMore(has_more);
      setCurrentPage(pageNumber);

      // If we got a next cursor, and haven't stored the cursor for the next page yet
      if (next_cursor && currentCursors.length <= pageNumber) {
        setPageCursors(prev => {
          const updated = [...prev];
          updated[pageNumber] = next_cursor;
          return updated;
        });
      }
      
      setIsConnected(true);
    } catch (err) {
      console.error("Failed to fetch products:", err.message);
      setError(
        err.response?.data?.error || 
        "Cannot connect to the products backend server. Please verify it is running on port 3000."
      );
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  };

  // Check connection and fetch categories on load
  useEffect(() => {
    const initialize = async () => {
      await checkConnection();
      fetchCategories();
    };
    initialize();
  }, []);

  // Whenever connection goes from offline to online, fetch categories if they're empty
  useEffect(() => {
    if (isConnected && categories.length === 0) {
      fetchCategories();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected]);

  // Whenever filters or limits change, reset the list and load page 1
  useEffect(() => {
    if (isConnected) {
      setPageCursors([null]);
      setCurrentPage(1);
      fetchProducts(1, [null]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, limit, isConnected]);

  // Recalculate stats when products array changes
  useEffect(() => {
    if (products.length === 0) {
      setStats({
        totalCount: 0,
        avgPrice: 0,
        minPrice: 0,
        maxPrice: 0
      });
      return;
    }

    const prices = products.map(p => p.price);
    const totalCount = products.length;
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const avgPrice = prices.reduce((sum, val) => sum + val, 0) / totalCount;

    setStats({
      totalCount,
      avgPrice: parseFloat(avgPrice.toFixed(2)),
      minPrice: parseFloat(minPrice.toFixed(2)),
      maxPrice: parseFloat(maxPrice.toFixed(2))
    });
  }, [products]);

  // Quick refresh helper
  const handleRefresh = async () => {
    await checkConnection();
    if (isConnected) {
      fetchCategories();
      setPageCursors([null]);
      setCurrentPage(1);
      fetchProducts(1, [null]);
    }
  };

  // Insert test products for pagination testing
  const insertTestProducts = async () => {
    setInserting(true);
    try {
      await axios.post(`${API_BASE_URL}/test/insert`);
      alert("50 new products inserted in the database!\n\nNotice: We are NOT refreshing to Page 1. This lets you observe that the pagination remains completely stable and unaffected on your current page.");
      // Refetch the current page using the same cursor to show that data remains stable
      await fetchProducts(currentPage);
    } catch (err) {
      console.error("Failed to insert products:", err.message);
      alert("Failed to insert products");
    } finally {
      setInserting(false);
    }
  };

  // Helper to calculate which page buttons to show (maximum 5 buttons visible at once)
  const getVisiblePageNumbers = () => {
    const totalAvailablePages = pageCursors.length;
    const maxVisible = 5;
    const pages = [];
    
    if (totalAvailablePages <= maxVisible) {
      for (let i = 1; i <= totalAvailablePages; i++) {
        pages.push(i);
      }
    } else {
      let start = Math.max(1, currentPage - 2);
      let end = Math.min(totalAvailablePages, currentPage + 2);
      
      if (start === 1) {
        end = maxVisible;
      } else if (end === totalAvailablePages) {
        start = totalAvailablePages - maxVisible + 1;
      }
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
    }
    return pages;
  };

  // Render Table Skeletons for Loading State
  const renderTableSkeletons = () => {
    const skeletonCount = limit || 10;
    return Array.from({ length: skeletonCount }).map((_, idx) => (
      <tr key={`skeleton-row-${idx}`} className="skeleton-row">
        <td><div className="skeleton-shimmer skeleton-text-id"></div></td>
        <td><div className="skeleton-shimmer skeleton-text-name"></div></td>
        <td><div className="skeleton-shimmer skeleton-text-badge"></div></td>
        <td><div className="skeleton-shimmer skeleton-text-price"></div></td>
        <td><div className="skeleton-shimmer skeleton-text-date"></div></td>
      </tr>
    ));
  };

  const visiblePages = getVisiblePageNumbers();

  return (
    <div className="dashboard">
      {/* Top Header */}
      <header className="header">
        <div className="brand-section">
          <h1 className="brand-title">Products Dashboard</h1>
          <p className="brand-subtitle">
            Listing products in tabular layout with button-based pagination and category filters
          </p>
        </div>
        
        <div className={`status-badge ${isConnected ? "connected" : "disconnected"}`}>
          <div className="status-dot"></div>
          <span>{isConnected ? "API Server Connected" : "API Server Offline"}</span>
          <button 
            className="reset-btn" 
            style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem", marginLeft: "0.5rem" }}
            onClick={handleRefresh}
            disabled={checkingConnection}
          >
            {checkingConnection ? "Checking..." : <RefreshCw size={12} />}
          </button>
        </div>
      </header>

      {/* Main Connection Down State */}
      {!isConnected && !loading ? (
        <div className="empty-state" style={{ border: "1px dashed var(--color-error)", background: "rgba(220, 38, 38, 0.02)" }}>
          <WifiOff size={48} className="empty-state-icon" style={{ color: "var(--color-error)" }} />
          <h2 className="empty-state-title">Backend API Unreachable</h2>
          <p className="empty-state-desc">
            We tried to connect to your backend at <code style={{color: "var(--color-primary)"}}>{API_BASE_URL}</code>, but the connection timed out. 
            Make sure your Express server is running on port 3000.
          </p>
          <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
            <button className="pagination-btn active" style={{ display: "flex", gap: "0.5rem", padding: "0.5rem 1.5rem" }} onClick={handleRefresh}>
              <RefreshCw size={16} /> Retry Connection
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Dashboard Stats */}
          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon primary">
                <Package size={24} />
              </div>
              <div className="stat-info">
                <span className="stat-label">Products on Page</span>
                <span className="stat-value">{stats.totalCount}</span>
              </div>
            </div>
            
            <div className="stat-card">
              <div className="stat-icon accent">
                <TrendingUp size={24} />
              </div>
              <div className="stat-info">
                <span className="stat-label">Avg Price (Page)</span>
                <span className="stat-value">${stats.avgPrice.toLocaleString()}</span>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon success">
                <Tag size={24} />
              </div>
              <div className="stat-info">
                <span className="stat-label">Price Range (Page)</span>
                <span className="stat-value">
                  {stats.totalCount > 0 ? `$${stats.minPrice} - $${stats.maxPrice}` : "$0.00"}
                </span>
              </div>
            </div>
          </section>

          {/* Controls & Filter Panel */}
          <section className="controls-container">
            <div className="controls-row">
              <h2 className="filters-title">
                <Filter size={18} style={{ color: "var(--color-primary)" }} /> Filters & Settings
              </h2>
              
              <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                <button 
                  className="reset-btn"
                  style={{
                    backgroundColor: "var(--color-primary)",
                    color: "white",
                    borderColor: "var(--color-primary)",
                    fontWeight: "600",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem"
                  }}
                  onClick={insertTestProducts}
                  disabled={inserting || !isConnected}
                >
                  <Database size={16} />
                  {inserting ? "Inserting..." : "Insert 50 New Products"}
                </button>

                <div className="setting-group">
                  <span className="setting-label">Page Size:</span>
                  <select 
                    className="custom-select"
                    value={limit}
                    onChange={(e) => setLimit(Number(e.target.value))}
                  >
                    <option value={5}>5 per page</option>
                    <option value={10}>10 per page</option>
                    <option value={20}>20 per page</option>
                    <option value={50}>50 per page</option>
                    <option value={100}>100 per page</option>
                  </select>

                  <button 
                    className="reset-btn"
                    onClick={() => {
                      setSelectedCategory("");
                      setLimit(20);
                    }}
                    title="Reset Filter Settings"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>

            {/* Categories tabs row */}
            <div className="category-tabs">
              <button 
                className={`category-tab ${selectedCategory === "" ? "active" : ""}`}
                onClick={() => setSelectedCategory("")}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`category-tab ${selectedCategory === cat ? "active" : ""}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </section>

          {/* Error Message Box */}
          {error && (
            <div 
              style={{
                background: "rgba(220, 38, 38, 0.05)",
                border: "1px solid rgba(220, 38, 38, 0.15)",
                borderRadius: "12px",
                padding: "1rem 1.5rem",
                marginBottom: "2rem",
                color: "var(--color-error)",
                display: "flex",
                alignItems: "center",
                gap: "0.75rem"
              }}
            >
              <AlertCircle size={20} style={{ color: "var(--color-error)", flexShrink: 0 }} />
              <div>
                <strong>Error:</strong> {error}
              </div>
            </div>
          )}

          {/* Table Container */}
          <div className="table-container">
            <table className="products-table">
              <thead>
                <tr>
                  <th>Product ID</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Date Created</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  renderTableSkeletons()
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan="5">
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "3rem 1rem", gap: "1rem" }}>
                        <Database size={40} style={{ color: "var(--text-muted)" }} />
                        <h3 className="empty-state-title" style={{ fontSize: "1.2rem" }}>No Products Found</h3>
                        <p className="empty-state-desc" style={{ fontSize: "0.875rem" }}>
                          No products found matching this filter query. Try seeding the database:
                        </p>
                        <code style={{
                          background: "#f1f5f9",
                          padding: "0.4rem 0.8rem",
                          borderRadius: "6px",
                          fontSize: "0.8rem",
                          color: "var(--color-primary)",
                          border: "1px solid var(--border-color)",
                        }}>
                          npm run seed
                        </code>
                      </div>
                    </td>
                  </tr>
                ) : (
                  products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <span className="product-id-text" title={`Full ID: ${product.id}`}>
                          {product.id}
                        </span>
                      </td>
                      <td>
                        <strong>{product.name}</strong>
                      </td>
                      <td>
                        <span className="category-badge">{product.category}</span>
                      </td>
                      <td>
                        <span className="price-text">${product.price.toFixed(2)}</span>
                      </td>
                      <td>
                        <span style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                          <Calendar size={13} style={{ color: "var(--text-muted)" }} />
                          {new Date(product.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          })}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Button-based Pagination UI */}
          {products.length > 0 && (
            <footer className="pagination-container">
              {/* Back to First Page Button */}
              <button
                className="pagination-btn pagination-btn-arrow"
                onClick={() => fetchProducts(1)}
                disabled={currentPage === 1 || loading}
                title="Go to First Page"
              >
                <ChevronsLeft size={16} />
              </button>

              {/* Back Button */}
              <button
                className="pagination-btn pagination-btn-arrow"
                onClick={() => fetchProducts(currentPage - 1)}
                disabled={currentPage === 1 || loading}
                title="Go to Previous Page"
              >
                <ChevronLeft size={16} />
              </button>

              {/* Discovered numbered pages */}
              {visiblePages.map((pageNum) => (
                <button
                  key={pageNum}
                  className={`pagination-btn ${currentPage === pageNum ? "active" : ""}`}
                  onClick={() => fetchProducts(pageNum)}
                  disabled={loading}
                >
                  {pageNum}
                </button>
              ))}

              {/* Next Button */}
              <button
                className="pagination-btn pagination-btn-arrow"
                onClick={() => fetchProducts(currentPage + 1)}
                disabled={!hasMore || loading}
                title="Go to Next Page"
              >
                <ChevronRight size={16} />
              </button>
            </footer>
          )}
        </>
      )}
    </div>
  );
}

export default App;
