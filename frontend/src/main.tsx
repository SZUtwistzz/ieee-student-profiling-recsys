import React from 'react';
import ReactDOM from 'react-dom/client';
// Self-hosted, so the demo looks the same without internet access.
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/noto-serif-sc/wght.css';
import './index.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
