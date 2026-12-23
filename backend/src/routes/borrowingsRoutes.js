const express = require('express');
const controller = require('../controllers/borrowingsController');
const { asyncHandler } = require('../controllers/helpers');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', requireRole('admin'), asyncHandler(controller.listBorrowings));
router.get('/student/:studentId', asyncHandler(controller.listStudentBorrowings));
router.post('/', requireRole('student'), asyncHandler(controller.createBorrowing));
router.put('/:id/return', requireRole('student'), asyncHandler(controller.returnBorrowing));

module.exports = router;
