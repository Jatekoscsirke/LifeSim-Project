import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/800.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/400-italic.css';
import '@fontsource/eb-garamond/600.css';
// Styles in cascade order: later files may build on earlier ones.
import './styles/base.css';
import './styles/front.css';
import './styles/title.css';
import './styles/game.css';
import './styles/year-card.css';
import './styles/debug.css';
import './styles/scene.css';
import './styles/stage.css';
import './styles/hud.css';
import './styles/journal.css';
import './styles/roll-window.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
