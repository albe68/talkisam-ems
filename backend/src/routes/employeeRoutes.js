const express = require('express');
const employeeController = require('../controllers/employeeController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/roles');

const router = express.Router();

router.use(authenticate, authorizeRoles('employee', 'super_admin'));

router.get('/profile', employeeController.getProfile);
router.patch('/profile', employeeController.updateProfile);

module.exports = router;
