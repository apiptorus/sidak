const router = require('express').Router();
const db = require('../db');
const { wrap } = require('../util');

router.get('/', wrap(async (req, res) => {
  const items = await db.query('SELECT * FROM notifikasi WHERE user_id=? ORDER BY id DESC LIMIT 50', [req.user.id]);
  const belum = Number((await db.query('SELECT COUNT(*) c FROM notifikasi WHERE user_id=? AND dibaca=0', [req.user.id]))[0].c);
  res.json({ items, belum_dibaca: belum });
}));
router.get('/jumlah', wrap(async (req, res) => {
  res.json({ belum_dibaca: Number((await db.query('SELECT COUNT(*) c FROM notifikasi WHERE user_id=? AND dibaca=0', [req.user.id]))[0].c) });
}));
router.post('/baca', wrap(async (req, res) => {
  if (req.body && req.body.id) await db.run('UPDATE notifikasi SET dibaca=1 WHERE id=? AND user_id=?', [req.body.id, req.user.id]);
  else await db.run('UPDATE notifikasi SET dibaca=1 WHERE user_id=?', [req.user.id]);
  res.json({ ok: true });
}));
module.exports = router;
