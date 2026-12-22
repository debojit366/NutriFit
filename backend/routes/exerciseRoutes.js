const express = require('express');
const { auth } = require('../middleware/auth');
const {
  generateExercisePlan,
  createPlan,
  getExercisePlans,
  getExercisePlan,
  updateExercisePlan,
  deleteExercisePlan,
  logProgress,
  getExerciseLibrary
} = require('../controllers/exerciseController');

const router = express.Router();

// All routes require authentication
router.use(auth);

router.post('/generate', generateExercisePlan);
router.post('/create', createPlan);
router.get('/', getExercisePlans);
router.get('/library', getExerciseLibrary);
router.get('/:id', getExercisePlan);
router.put('/:id', updateExercisePlan);
router.delete('/:id', deleteExercisePlan);
router.post('/:id/progress', logProgress);

module.exports = router;