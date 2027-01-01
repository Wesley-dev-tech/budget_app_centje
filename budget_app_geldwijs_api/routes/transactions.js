// Routes voor de verrichtingen (inkomsten en uitgaven):
// GET /transactions, PUT /transactions/:id, DELETE /transactions/:id en POST /changes.
// PUT maakt een verrichting of wijzigt ze. De app kiest het id zelf (een UUID), dat kan ook zonder internet.
import express from 'express';
import { withUser } from '../db.js';
import { assertValid, HttpError } from '../errors.js';
import { auth } from '../middleware/auth.js';
import {
  deleteCategory, deleteTransaction, deleteUnusedCategories, findTransactions, saveCategory, saveTransaction,
} from '../queries.js';
import { checkCategory, checkTransaction, isId } from '../rules.js';

const router = express.Router();

// Alle verrichtingen gaan in 1 keer naar de app: die rekent zelf en werkt ook zonder internet verder
router.get('/transactions', auth, async (req, res) => {
  res.json(await withUser(req.user.id, (query) => findTransactions(query)));
});

router.put('/transactions/:id', auth, async (req, res) => {
  assertValid(isId(req.params.id) ? checkTransaction(req.body) : 'Het id is niet geldig');
  await withUser(req.user.id, async (query) => {
    await saveTransaction(query, req.user.id, req.params.id, req.body);
    await deleteUnusedCategories(query, req.user.id);
  });
  res.status(204).end();
});

router.delete('/transactions/:id', auth, async (req, res) => {
  const deleted = isId(req.params.id) && await withUser(req.user.id, async (query) => {
    const found = await deleteTransaction(query, req.params.id);
    await deleteUnusedCategories(query, req.user.id);
    return found;
  });
  if (!deleted) {
    throw new HttpError(404, 'Deze verrichting bestaat niet');
  }
  res.status(204).end();
});

// Is dit een lijst van hoogstens 500 wijzigingen met elk een geldig id?
function isChangeList(list) {
  return Array.isArray(list) && list.length <= 500 && list.every((change) => isId(change?.id));
}

// Veel wijzigingen in 1 keer: wat de app zonder internet bewaarde, of een vaste verrichting die in stukken gesplitst wordt.
// Body: { categories: [{ id, category }], transactions: [{ id, transaction }] }. null in plaats van de inhoud = verwijderen.
// Het is 1 transactie: alles lukt, of er verandert niets. Iets verwijderen wat al weg is, is geen fout.
router.post('/changes', auth, async (req, res) => {
  const { categories = [], transactions = [] } = req.body ?? {};
  if (!isChangeList(categories) || !isChangeList(transactions)) {
    throw new HttpError(400, 'De wijzigingen zijn niet geldig');
  }
  for (const { category } of categories) {
    assertValid(category === null ? null : checkCategory(category));
  }
  for (const { transaction } of transactions) {
    assertValid(transaction === null ? null : checkTransaction(transaction));
  }

  await withUser(req.user.id, async (query) => {
    const userId = req.user.id;
    // Eerst de nieuwe categorieen, want een verrichting kan er al een gebruiken. Verwijderen komt als laatste.
    for (const { id, category } of categories) {
      if (category) await saveCategory(query, userId, id, category);
    }
    for (const { id, transaction } of transactions) {
      if (transaction) await saveTransaction(query, userId, id, transaction);
    }
    for (const { id, transaction } of transactions) {
      if (!transaction) await deleteTransaction(query, id);
    }
    for (const { id, category } of categories) {
      if (!category) await deleteCategory(query, userId, id);
    }
    await deleteUnusedCategories(query, userId);
  });
  res.status(204).end();
});

export default router;
