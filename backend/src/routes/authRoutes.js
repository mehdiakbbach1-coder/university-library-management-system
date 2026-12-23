const express = require('express');
const controller = require('../controllers/authController');
const { asyncHandler } = require('../controllers/helpers');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/login', asyncHandler(controller.login));
router.get('/me', authenticate, asyncHandler(controller.me));
router.post('/logout', authenticate, asyncHandler(controller.logout));

module.exports = router;
