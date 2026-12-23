const express = require('express');
const controller = require('../controllers/studentsController');
const { asyncHandler } = require('../controllers/helpers');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireRole('admin'));
router.get('/', asyncHandler(controller.listStudents));
router.get('/:id', asyncHandler(controller.getStudent));
router.post('/', asyncHandler(controller.createStudent));

module.exports = router;
