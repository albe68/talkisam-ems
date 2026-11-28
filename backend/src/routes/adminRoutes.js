const express = require('express');
const adminEmployeeController = require('../controllers/adminEmployeeController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/roles');

const router = express.Router();

router.use(authenticate, authorizeRoles('super_admin'));

router.get('/dashboard', adminEmployeeController.getDashboard);
router.get('/employees', adminEmployeeController.listEmployees);
router.get('/employees/:id', adminEmployeeController.getEmployeeById);
router.post('/employees', adminEmployeeController.createEmployee);
router.put('/employees/:id', adminEmployeeController.updateEmployee);
router.post('/employees/:id/resend-invite', adminEmployeeController.resendInvite);
router.delete('/employees/:id', adminEmployeeController.deleteEmployee);

module.exports = router;
