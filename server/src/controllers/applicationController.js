const Application = require('../models/Application');
const AppError = require('../utils/AppError');

const { STATUSES } = Application;
const EDITABLE = ['company', 'role', 'status', 'location', 'jobUrl', 'appliedDate', 'notes'];
const SORTS = {
  newest: { appliedDate: -1, _id: -1 },
  oldest: { appliedDate: 1, _id: 1 },
  company: { company: 1, _id: 1 },
};

function pick(body) {
  return EDITABLE.reduce((acc, key) => {
    if (body[key] !== undefined) acc[key] = body[key];
    return acc;
  }, {});
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findOwned(id, userId) {
  const doc = await Application.findOne({ _id: id, user: userId });
  if (!doc) throw new AppError('Application not found', 404);
  return doc;
}

// GET /api/applications?status=&search=&sort=&page=&limit=
async function list(req, res) {
  const { status, search, sort = 'newest' } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(SORTS[sort] || SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({ items, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
}

// GET /api/applications/stats
async function stats(req, res) {
  const rows = await Application.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  rows.forEach((r) => {
    byStatus[r._id] = r.count;
  });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const responded = byStatus.Interview + byStatus.Offer + byStatus.Rejected;
  const sent = total - byStatus.Wishlist;
  res.json({
    total,
    byStatus,
    responseRate: sent ? Math.round((responded / sent) * 100) : 0,
  });
}

async function getOne(req, res) {
  res.json(await findOwned(req.params.id, req.user._id));
}

async function create(req, res) {
  const doc = await Application.create({ ...pick(req.body), user: req.user._id });
  res.status(201).json(doc);
}

async function update(req, res) {
  const doc = await findOwned(req.params.id, req.user._id);
  Object.assign(doc, pick(req.body));
  await doc.save();
  res.json(doc);
}

async function remove(req, res) {
  const doc = await findOwned(req.params.id, req.user._id);
  await doc.deleteOne();
  res.status(204).end();
}

module.exports = { list, stats, getOne, create, update, remove };
