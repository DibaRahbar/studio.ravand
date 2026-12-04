import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CursorLight from './CursorLight';
import RavandSections from './RavandSections';
import RootsongHero from './RootsongHero';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootsongHero />
    <RavandSections />
    <CursorLight />
  </StrictMode>,
);
