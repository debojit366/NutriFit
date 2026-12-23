const express = require('express');
const { auth } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const {
  generateDietPlan,
  createCustomDietPlan,
  getDietPlans,
  getDietPlan,
  updateDietPlan,
  deleteDietPlan,
  swapMeals,
  addFeedback
} = require('../controllers/dietController');

const router = express.Router();

// All routes require authentication
router.use(auth);

router.post('/generate', asyncHandler(generateDietPlan));
router.post('/', asyncHandler(createCustomDietPlan));
router.get('/', asyncHandler(getDietPlans));
router.get('/:id', asyncHandler(getDietPlan));
router.put('/:id', asyncHandler(updateDietPlan));
router.post('/:id/swap-meals', asyncHandler(swapMeals));
router.delete('/:id', asyncHandler(deleteDietPlan));
router.post('/:id/feedback', asyncHandler(addFeedback));

module.exports = router;
