import { useEffect, useState } from "react";
import api from "../services/api";
import Modal from "../components/Modal";
import BookDetail from "./BookDetail";

const FAMOUS_QUERIES = [
  "harry potter",
  "lord of the rings",
  "to kill a mockingbird",
  "1984",
  "pride and prejudice",
  "the hobbit",
  "the great gatsby",
  "moby dick",
  "war and peace",
  "crime and punishment",
  "the catcher in the rye",
  "the alchemist",
  "the da vinci code",
  "animal farm",
  "the little prince"
];

function getRandomQuery() {
  return FAMOUS_QUERIES[Math.floor(Math.random() * FAMOUS_QUERIES.length)];
}

function sanitizeCoverUrl(url) {
  if (!url) return null;
  // prefer https to avoid mixed-content blocking
  return url.replace(/^http:/, "https:");
}

export default function Discovery() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [activeBookId, setActiveBookId] = useState(null);

  // Famous books state
  const [famousBooks, setFamousBooks] = useState([]);
  const [famousLoading, setFamousLoading] = useState(false);

  // Google Books search state
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.get("/books/discover")
      .then(res => setBooks(res.data || []))
      .catch(err => {
        setError(err?.response?.data || err?.message || "Failed to load discovery");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setFamousLoading(true);
    setFamousBooks([]);
    const fetchFamous = async () => {
      try {
        const query = getRandomQuery();
        const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=6`;
        const resp = await fetch(url);
        const data = await resp.json();
        if (Array.isArray(data.items)) {
          const books = data.items.map(item => {
            const cover = sanitizeCoverUrl(
              item.volumeInfo.imageLinks?.thumbnail ||
              item.volumeInfo.imageLinks?.smallThumbnail
            );
            return {
              id: item.id,
              title: item.volumeInfo.title || "Unknown title",
              authors: item.volumeInfo.authors?.join(", ") || "Unknown author",
              coverUrl: cover || "/default-cover.png",
              description: item.volumeInfo.description || "No description",
              pages: item.volumeInfo.pageCount ?? null,
              genre: item.volumeInfo.categories?.join(", ") || "N/A",
            };
          }).filter(book => book.title && book.coverUrl);
          setFamousBooks(books);
        }
      } catch (err) {
        // ignore error
      } finally {
        setFamousLoading(false);
      }
    };
    fetchFamous();
  }, []);

  // Google Books search
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!search.trim()) return;
    setSearchLoading(true);
    setSearchResults([]);
    setBooks([]);
    setFamousBooks([]);
    try {
      const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(search)}&maxResults=8`;
      const resp = await fetch(url);
      const data = await resp.json();
      if (Array.isArray(data.items)) {
        // Normalize and filter
        const books = data.items.map(item => {
          const cover = sanitizeCoverUrl(
            item.volumeInfo.imageLinks?.thumbnail ||
            item.volumeInfo.imageLinks?.smallThumbnail
          );
          return {
            id: item.id,
            title: item.volumeInfo.title || "Unknown title",
            authors: item.volumeInfo.authors?.join(", ") || "Unknown author",
            coverUrl: cover || "/default-cover.png",
            description: item.volumeInfo.description || "No description",
            pages: item.volumeInfo.pageCount ?? null,
            genre: item.volumeInfo.categories?.join(", ") || "N/A",
          };
        }).filter(book => book.title && book.coverUrl);
        setSearchResults(books);
      }
    } catch (err) {
      setError("Failed to search Google Books");
    } finally {
      setSearchLoading(false);
    }
  };

  const addBookToList = async (b) => {
    try {
      const cover = sanitizeCoverUrl(b.coverUrl);
      const totalPages = Number.isFinite(b.pages) ? b.pages : parseInt(b.pages, 10) || 300;
      await api.post("/books", {
        title: b.title,
        author: b.authors,
        genre: b.genre,
        status: "planned",
        totalPages,
        description: b.description,
        thumbnail: cover,
        coverUrl: cover
      });
      alert("Added to your Future Reads!");
    } catch (err) {
      alert("Could not add book (maybe already in your library).");
    }
  };

  const openBook = (id) => {
    setActiveBookId(id);
    setModalOpen(true);
  };
  const closeModal = () => { setModalOpen(false); setActiveBookId(null); };

  return (
    <div className="card">
      <h2>Discover</h2>
      <div className="hint">Search Google Books or browse books from other readers and famous books.</div>

      {/* Google Books Search */}
      <form onSubmit={handleSearch} style={{ margin: "18px 0", display: "flex", gap: 10 }}>
        <input
          className="input"
          style={{ fontSize: 18, flex: 1 }}
          placeholder="Search Google Books..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <button className="btn accent" type="submit" style={{ fontSize: 18 }}>Search</button>
      </form>
      {searchLoading && <div className="center"><div className="spinner" /></div>}
      {searchResults.length > 0 && (
        <div>
          <h3 style={{ margin: "10px 0" }}>Google Books Results</h3>
          <div className="discovery-grid">
            {searchResults.map(b => (
              <div key={b.id} className="book-card">
                <img src={b.coverUrl} alt={b.title} />
                <h4>{b.title}</h4>
                <p>{b.authors}</p>
                <p>Genre: {b.genre}</p>
                <p>Pages: {b.pages}</p>
                <p className="book-description">
                  {b.description.length > 100 ? b.description.substring(0, 100) + "..." : b.description}
                </p>
                <button
                  className="btn accent"
                  style={{ fontSize: 18, marginTop: 10, width: 44, height: 44, borderRadius: "50%" }}
                  title="Add to Future Reads"
                  onClick={() => addBookToList(b)}
                >
                  <span style={{ fontSize: 28, lineHeight: 1 }}>+</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Famous Books Section */}
      {famousBooks.length > 0 && (
        <div style={{ margin: "18px 0" }}>
          <h3 style={{ margin: "0 0 10px 0" }}>Famous Books</h3>
          {famousLoading && <div className="center"><div className="spinner" /></div>}
          <div className="discovery-grid">
            {famousBooks.map(b => (
              <div key={b.id} className="book-card">
                <img src={b.coverUrl} alt={b.title} />
                <h4>{b.title}</h4>
                <p>{b.authors}</p>
                <p>Genre: {b.genre}</p>
                <p>Pages: {b.pages}</p>
                <p className="book-description">
                  {b.description.length > 100 ? b.description.substring(0, 100) + "..." : b.description}
                </p>
                <button
                  className="btn accent"
                  style={{ fontSize: 18, marginTop: 10, width: 44, height: 44, borderRadius: "50%" }}
                  title="Add to Future Reads"
                  onClick={() => addBookToList(b)}
                >
                  <span style={{ fontSize: 28, lineHeight: 1 }}>+</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User-shared books */}
      {books.length > 0 && (
        <>
          <h3 style={{ margin: "18px 0 10px 0" }}>Books from other users</h3>
          {loading && <div className="center"><div className="spinner" /></div>}
          {error && <div style={{ color: "var(--danger)" }}>{error}</div>}
          <div className="books-grid" style={{ marginTop: 18, fontSize: 18 }}>
            {books.map(b => (
              <div key={b._id} className="book-card" style={{
                cursor: "pointer",
                position: "relative",
                minHeight: 160,
                height: 200,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxSizing: "border-box"
              }}>
                <div>
                  <div className="book-title" style={{ fontSize: 20 }}>{b.title}</div>
                  <div className="book-meta" style={{ fontSize: 16 }}>{b.author || "Unknown"}</div>
                  <div className="kv" style={{ fontSize: 15 }}>Genre: {b.genre}</div>
                  <div className="kv" style={{ fontSize: 15 }}>By {b.userName || b.user}</div>
                </div>
                <button
                  className="btn accent"
                  style={{ fontSize: 18, marginTop: 10, width: 44, height: 44, borderRadius: "50%", alignSelf: "flex-end", display: "flex", alignItems: "center", justifyContent: "center" }}
                  title="Add to Future Reads"
                  onClick={() => addBookToList(b)}
                >
                  <span style={{ fontSize: 28, lineHeight: 1 }}>+</span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={closeModal} title="Book details">
        {modalOpen && <BookDetail bookId={activeBookId} onClose={closeModal} />}
      </Modal>
    </div>
  );
}
