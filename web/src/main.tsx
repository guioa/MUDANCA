import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import './index.css';
import { initTheme } from './theme';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Items } from './pages/Items';
import { Boxes } from './pages/Boxes';
import { ItemPage } from './pages/ItemPage';
import { NewItem } from './pages/NewItem';
import { Labels } from './pages/Labels';
import { BoxPage } from './pages/BoxPage';
import { Rooms } from './pages/Rooms';
import { Plan } from './pages/Plan';
import { Settings } from './pages/Settings';

initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": se o aparelho pede menos movimento, as animações viram só fade */}
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="mudanca" element={<Items key="mudanca" destination="mudanca" />} />
          <Route path="vendas" element={<Items key="venda" destination="venda" />} />
          <Route path="decidir" element={<Items key="indefinido" destination="indefinido" />} />
          <Route path="caixas" element={<Boxes />} />
          <Route path="caixas/etiquetas" element={<Labels />} />
          <Route path="caixa/:id" element={<BoxPage />} />
          <Route path="comodos" element={<Rooms />} />
          <Route path="planta" element={<Plan />} />
          <Route path="ajustes" element={<Settings />} />
          <Route path="item/:id" element={<ItemPage />} />
          <Route path="novo" element={<NewItem />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);
