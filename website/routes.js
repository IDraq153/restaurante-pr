// website/routes.js
import { Router } from 'express';

import * as controller from './controllers.js';
import * as api from './apis.js';
import { redirectIfAuthenticated, requireAuth, redirecionarSiLogueado} from '../configs/middlewares.js'; 

const router = Router();

router.get('/', controller.home);
// Imagen del menú de hoy para compartir (antes de /menu)
router.get('/menu/compartir', controller.compartirMenu);
// Atajo para compartir el menú del día
router.get('/menu', (req, res) => res.redirect(301, '/#menu'));
//router.post('/sign-in', redirectIfAuthenticated, controller.login);
//router.get('/sign-out', requireAuth, controller.logout);
//router.get('/api/v1/sessions', api.sessionInfo);
router.get('/login', redirecionarSiLogueado, controller.login);
router.post('/login', controller.ingresar);
router.post('/sign-in', redirectIfAuthenticated, controller.login);
router.get('/sign-out', requireAuth, controller.logout);
router.get('/RecuperarContrasena', redirectIfAuthenticated, controller.RecuperarContrasena);
router.post('/logout', controller.Home_Cerrar_ses)

router.get('/api/v1/sessions', api.sessionInfo);

export default router;
