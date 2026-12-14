import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Items } from './pages/Items';
import { Boxes } from './pages/Boxes';
import { ItemPage } from './pages/ItemPage';
import { NewItem } from './pages/NewItem';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="mudanca" element={<Items key="mudanca" destination="mudanca" />} />
          <Route path="vendas" element={<Items key="venda" destination="venda" />} />
          <Route path="decidir" element={<Items key="indefinido" destination="indefinido" />} />
          <Route path="caixas" element={<Boxes />} />
          <Route path="item/:id" element={<ItemPage />} />
          <Route path="novo" element={<NewItem />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
