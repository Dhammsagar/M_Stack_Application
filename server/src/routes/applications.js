const { Router } = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const protect = require('../middleware/auth');
const { STATUSES } = require('../models/Application');
const ctrl = require('../controllers/applicationController');

const router = Router();
router.use(protect);

const idRule = param('id').isMongoId().withMessage('Invalid application id');

// `optional` lets PATCH send only changed fields; POST adds required rules on top.
const fieldRules = [
  body('company').optional().trim().notEmpty().withMessage('Company cannot be empty').isLength({ max: 100 }),
  body('role').optional().trim().notEmpty().withMessage('Role cannot be empty').isLength({ max: 100 }),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('location').optional().trim().isLength({ max: 100 }),
  body('jobUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ require_protocol: true })
    .withMessage('Job URL must be a valid http(s) URL'),
  body('appliedDate').optional().isISO8601().withMessage('Applied date must be a valid date').toDate(),
  body('notes').optional().trim().isLength({ max: 1000 }).withMessage('Notes max 1000 characters'),
];

router.get(
  '/',
  [
    // isString() rejects repeated params (?search=a&search=b arrive as arrays).
    query('status').optional({ values: 'falsy' }).isString().isIn(STATUSES).withMessage('Invalid status filter'),
    query('search').optional().isString().withMessage('Search must be a single text value').isLength({ max: 100 }),
    query('sort').optional().isString().isIn(['newest', 'oldest', 'company']).withMessage('Invalid sort'),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validate,
  ctrl.list
);
router.get('/stats', ctrl.stats);
router.get('/:id', idRule, validate, ctrl.getOne);
router.post(
  '/',
  [
    body('company').exists().withMessage('Company is required'),
    body('role').exists().withMessage('Role is required'),
    ...fieldRules,
  ],
  validate,
  ctrl.create
);
router.patch('/:id', idRule, ...fieldRules, validate, ctrl.update);
router.delete('/:id', idRule, validate, ctrl.remove);

module.exports = router;
