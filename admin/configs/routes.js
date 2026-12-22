// admin/configs/routes.js

import { Router } from 'express';

import * as enterprises from '../controllers/enterprise_controllers.js';
import * as storeApis from '../apis/stores_apis.js';
import * as categoryApis from '../apis/categories_apis.js';
import * as productApis from '../apis/products_apis.js';
import * as profileApis from '../apis/profile_apis.js';
import * as orderApis from '../apis/orders_apis.js';
import * as scheduleApis from '../apis/schedules_apis.js';
import * as optionGroupApis from '../apis/option_groups_apis.js';
import * as reviewApis from '../apis/reviews_apis.js';
import * as storeProfileApis from '../apis/store_profile_apis.js';
import * as panelApis from '../apis/panel_apis.js';
import { requireRole, requireAuth } from '../../configs/middlewares.js';
import { accesoPanel, accesoApiPanel, soloJson } from '../../configs/acceso_panel.js';

const router = Router();

// Cada panel es una app React con su propio router interno.
// Todas sus URLs entregan la misma vista base (controlador "panel");
// para agregar una pantalla nueva, súmala a la lista de su panel.

// enterprises
router.get([
  '/enterprises',
  '/enterprises/menu',
  '/enterprises/Micarta',
  '/enterprises/NuevoProducto',
  '/enterprises/agotados',
  '/enterprises/perfil',
  '/enterprises/horario',
], accesoPanel, enterprises.panel);

// api del panel: lo que el administrador publica en la página (ver configs/acceso_panel.js)
const panel = Router();
panel.use(accesoApiPanel, soloJson);
panel.get('/menu', panelApis.obtenerMenu);
panel.put('/menu', panelApis.guardarMenu);
panel.patch('/menu/agotado', panelApis.agotadoMenu);
panel.get('/carta', panelApis.obtenerCarta);
panel.put('/carta', panelApis.guardarCarta);
panel.patch('/carta/agotado', panelApis.agotadoCarta);
panel.get('/horario', panelApis.obtenerHorario);
panel.put('/horario', panelApis.guardarHorario);
panel.get('/local', panelApis.obtenerLocal);
panel.put('/local', panelApis.guardarLocal);
panel.post('/fotos', panelApis.subirFoto);
router.use('/api/v1/panel', panel);

// api calificaciones: el local las ve y responde
router.get('/api/v1/stores/:id/reviews', requireAuth, reviewApis.listStoreReviews);
router.get('/api/v1/my-store/reviews', requireRole('enterprises'), storeApis.loadMyStore, reviewApis.listMyStoreReviews);
router.patch('/api/v1/my-store/reviews/:id/reply', requireRole('enterprises'), storeApis.loadMyStore, reviewApis.replyMyStoreReview);

// api locales y carta (cualquier usuario con sesión)
router.get('/api/v1/me', requireAuth, profileApis.getMe);
router.get('/api/v1/stores', requireAuth, storeApis.listStores);
router.get('/api/v1/stores/:id', requireAuth, storeApis.getStoreById);
router.get('/api/v1/stores/:id/products', requireAuth, productApis.listStoreProducts);

// api mi local: categorías y productos (solo enterprises, sobre SU local)
router.get('/api/v1/my-store', requireRole('enterprises'), storeApis.loadMyStore, storeApis.getMyStore);
router.put('/api/v1/my-store/status', requireRole('enterprises'), storeApis.loadMyStore, storeApis.setMyReceptionStatus);

router.get('/api/v1/my-store/categories', requireRole('enterprises'), storeApis.loadMyStore, categoryApis.listMyCategories);
router.post('/api/v1/my-store/categories', requireRole('enterprises'), storeApis.loadMyStore, categoryApis.createMyCategory);
router.put('/api/v1/my-store/categories/:id', requireRole('enterprises'), storeApis.loadMyStore, categoryApis.updateMyCategory);
router.delete('/api/v1/my-store/categories/:id', requireRole('enterprises'), storeApis.loadMyStore, categoryApis.deleteMyCategory);

router.get('/api/v1/my-store/products', requireRole('enterprises'), storeApis.loadMyStore, productApis.listMyProducts);
router.post('/api/v1/my-store/products', requireRole('enterprises'), storeApis.loadMyStore, productApis.createMyProduct);
router.get('/api/v1/my-store/products/:id', requireRole('enterprises'), storeApis.loadMyStore, productApis.getMyProductById);
router.put('/api/v1/my-store/products/:id', requireRole('enterprises'), storeApis.loadMyStore, productApis.updateMyProduct);
router.delete('/api/v1/my-store/products/:id', requireRole('enterprises'), storeApis.loadMyStore, productApis.deleteMyProduct);

// api perfil del local: datos, contacto y galería de fotografías
router.get('/api/v1/my-store/profile', requireRole('enterprises'), storeApis.loadMyStore, storeProfileApis.getMyProfile);
router.put('/api/v1/my-store/profile', requireRole('enterprises'), storeApis.loadMyStore, storeProfileApis.updateMyProfile);
router.post('/api/v1/my-store/photos', requireRole('enterprises'), storeApis.loadMyStore, storeProfileApis.addMyPhoto);
router.delete('/api/v1/my-store/photos/:id', requireRole('enterprises'), storeApis.loadMyStore, storeProfileApis.deleteMyPhoto);

// api fotos: producto (carpeta public/assets/img/uploads/products) y logo del local (uploads/stores)
router.post('/api/v1/my-store/products/:id/picture', requireRole('enterprises'), storeApis.loadMyStore, productApis.setMyProductPicture);
router.delete('/api/v1/my-store/products/:id/picture', requireRole('enterprises'), storeApis.loadMyStore, productApis.deleteMyProductPicture);
router.put('/api/v1/my-store/logo', requireRole('enterprises'), storeApis.loadMyStore, storeApis.setMyLogo);
router.delete('/api/v1/my-store/logo', requireRole('enterprises'), storeApis.loadMyStore, storeApis.deleteMyLogo);

// api opciones y agregados de los productos (solo enterprises)
router.get('/api/v1/my-store/products/:productId/option-groups', requireRole('enterprises'), storeApis.loadMyStore, optionGroupApis.listMyOptionGroups);
router.post('/api/v1/my-store/products/:productId/option-groups', requireRole('enterprises'), storeApis.loadMyStore, optionGroupApis.createMyOptionGroup);
router.put('/api/v1/my-store/option-groups/:id', requireRole('enterprises'), storeApis.loadMyStore, optionGroupApis.updateMyOptionGroup);
router.delete('/api/v1/my-store/option-groups/:id', requireRole('enterprises'), storeApis.loadMyStore, optionGroupApis.deleteMyOptionGroup);

// api mi local: horario de atención (solo enterprises, sobre SU local)
router.get('/api/v1/my-store/schedule', requireRole('enterprises'), storeApis.loadMyStore, scheduleApis.getMySchedule);
router.put('/api/v1/my-store/schedule', requireRole('enterprises'), storeApis.loadMyStore, scheduleApis.saveMySchedule);

// api mi local: pedidos (solo enterprises, sobre SU local)
router.get('/api/v1/my-store/orders', requireRole('enterprises'), storeApis.loadMyStore, orderApis.listStoreOrders);
router.get('/api/v1/my-store/orders/day', requireRole('enterprises'), storeApis.loadMyStore, orderApis.getStoreOrdersOfDay);
router.get('/api/v1/my-store/orders/by-code/:code', requireRole('enterprises'), storeApis.loadMyStore, orderApis.getStoreOrderByCode);
router.patch('/api/v1/my-store/orders/:id/status', requireRole('enterprises'), storeApis.loadMyStore, orderApis.changeStoreOrderStatus);

router.post('/enterprises/logout', enterprises.salir);

export default router;
