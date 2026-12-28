import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './stitch.css';
import './hotel.css';

createRoot(document.getElementById('root')).render(<App />);

// Fade out the branded initial loader once the app has mounted.
requestAnimationFrame(() => {
  const loader = document.getElementById('initial-loader');
  if (!loader) return;
  loader.classList.add('done');
  setTimeout(() => loader.remove(), 350);
});
