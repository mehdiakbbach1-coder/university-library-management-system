const express = require('express');
const controller = require('../controllers/booksController');
const { asyncHandler } = require('../controllers/helpers');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/', asyncHandler(controller.listBooks));
router.get('/:id', asyncHandler(controller.getBook));
router.post('/', requireRole('admin'), asyncHandler(controller.createBook));
router.put('/:id', requireRole('admin'), asyncHandler(controller.updateBook));
router.delete('/:id', requireRole('admin'), asyncHandler(controller.deleteBook));

module.exports = router;
