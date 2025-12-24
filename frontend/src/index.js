import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

document.title = "ReaderBoxd – Your life in pages";

// Add scroll overlay effect
window.addEventListener("scroll", () => {
  if (window.scrollY > 40) {
    document.documentElement.classList.add("scrolled");
  } else {
    document.documentElement.classList.remove("scrolled");
  }
});

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
