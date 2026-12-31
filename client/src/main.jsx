import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Font files are bundled with the site (no calls to Google Fonts)
import '@fontsource-variable/geist';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/playfair-display';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
