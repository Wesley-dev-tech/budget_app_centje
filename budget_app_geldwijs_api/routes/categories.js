// Routes voor de categorieen: GET /categories, PUT /categories/:id en DELETE /categories/:id.
// PUT maakt een eigen categorie of wijzigt ze. De app kiest het id zelf (een UUID), dat kan ook zonder internet.
import express from 'express';
import { withUser } from '../db.js';
import { assertValid, HttpError } from '../errors.js';
import { auth } from '../middleware/auth.js';
import { deleteCategory, deleteUnusedCategories, findCategories, saveCategory } from '../queries.js';
import { checkCategory, isId } from '../rules.js';

const router = express.Router();

router.get('/categories', auth, async (req, res) => {
  res.json(await withUser(req.user.id, findCategories));
});

router.put('/categories/:id', auth, async (req, res) => {
  assertValid(isId(req.params.id) ? checkCategory(req.body) : 'Het id is niet geldig');
  await withUser(req.user.id, (query) => saveCategory(query, req.user.id, req.params.id, req.body));
  res.status(204).end();
});

router.delete('/categories/:id', auth, async (req, res) => {
  const deleted = isId(req.params.id) && await withUser(req.user.id, async (query) => {
    const found = await deleteCategory(query, req.user.id, req.params.id);
    await deleteUnusedCategories(query, req.user.id);
    return found;
  });
  if (!deleted) {
    throw new HttpError(404, 'Deze categorie bestaat niet');
  }
  res.status(204).end();
});

export default router;
