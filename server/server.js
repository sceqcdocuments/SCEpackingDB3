/**
 * Southern Coast Exports (Pvt) Ltd — MongoDB Atlas Sync API
 *
 * IMPORTANT SECURITY NOTES:
 * - NEVER hardcode your MongoDB connection string or password in this file.
 * - Set MONGODB_URI and SYNC_API_KEY as environment variables on your host
 *   (e.g., Render, Railway, Fly.io, Vercel) or in a local `.env` file (gitignored).
 */
'use strict';

try {
  require('dotenv').config();
} catch (_) {
  // Optional in cloud hosts where env vars are injected directly
}
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const { MongoClient } = require('mongodb');

const PORT = Number(process.env.PORT || 3000);
const DB_NAME = process.env.DB_NAME || 'SouthernCoastPackingDB';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

const ALLOWED_TABLES = [
  'users',
  'categories',
  'suppliers',
  'items',
  'purchaseOrders',
  'grns',
  'grnItems',
  'inspections',
  'issues',
  'issueItems',
  'adjustments',
  'settings'
];

const app = express();
app.use(express.json({ limit: '25mb' }));
app.use(
  cors({
    origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map((s) => s.trim()),
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Sync-Key']
  })
);

function timingSafeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireSyncKey(req, res, next) {
  const expected = String(process.env.SYNC_API_KEY || '').trim();
  if (!expected) {
    return res.status(503).json({
      error: 'Server SYNC_API_KEY is not configured. Set SYNC_API_KEY environment variable on the server.'
    });
  }
  const provided = req.get('X-Sync-Key') || '';
  if (!timingSafeEqualStr(provided, expected)) {
    return res.status(401).json({ error: 'Unauthorized: invalid X-Sync-Key.' });
  }
  return next();
}

let mongoClient = null;
let database = null;

async function getDb() {
  const uri = String(process.env.MONGODB_URI || '').trim();
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable.');
  }
  if (database) return database;
  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 9000
  });
  try {
    await client.connect();
    mongoClient = client;
    database = client.db(DB_NAME);
    return database;
  } catch (err) {
    try { await client.close(); } catch (_) {}
    mongoClient = null;
    database = null;
    throw err;
  }
}

// Public root ping so hosting platforms see the service is alive
app.get('/', (req, res) => {
  res.json({
    service: 'Southern Coast Packing Materials Sync API',
    status: 'running',
    database: DB_NAME
  });
});

// Authenticated health check (used by "Test Connection" in Settings)
app.get('/api/health', requireSyncKey, async (req, res) => {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    const meta = await db.collection('_syncMeta').findOne({ _id: 'latest' });
    res.json({
      ok: true,
      database: DB_NAME,
      lastSyncAt: meta ? meta.lastSyncAt : null
    });
  } catch (err) {
    res.status(500).json({ error: 'MongoDB connection failed: ' + err.message });
  }
});

// Pull full snapshot from MongoDB Atlas
app.get('/api/sync/pull', requireSyncKey, async (req, res) => {
  try {
    const db = await getDb();
    const data = {};
    for (const name of ALLOWED_TABLES) {
      const docs = await db.collection(name).find({}, { projection: { _id: 0 } }).toArray();
      data[name] = docs;
    }
    const meta = await db.collection('_syncMeta').findOne({ _id: 'latest' });
    res.json({
      ok: true,
      app: 'SouthernCoastPackingDB',
      syncedAt: meta ? meta.lastSyncAt : new Date().toISOString(),
      data
    });
  } catch (err) {
    res.status(500).json({ error: 'Pull failed: ' + err.message });
  }
});

// Push full snapshot from client IndexedDB to MongoDB Atlas
app.post('/api/sync/push', requireSyncKey, async (req, res) => {
  try {
    const payload = req.body;
    if (!payload || payload.app !== 'SouthernCoastPackingDB' || !payload.data) {
      return res.status(400).json({ error: 'Invalid sync payload.' });
    }
    const db = await getDb();
    const syncedAt = new Date().toISOString();
    const counts = {};

    for (const name of ALLOWED_TABLES) {
      const rows = payload.data[name];
      if (!Array.isArray(rows)) continue;
      const col = db.collection(name);
      await col.deleteMany({});
      if (rows.length > 0) {
        const cleanRows = rows.map((r) => {
          const copy = { ...r };
          delete copy._id;
          return copy;
        });
        await col.insertMany(cleanRows, { ordered: false });
      }
      counts[name] = rows.length;
    }

    await db.collection('_syncMeta').updateOne(
      { _id: 'latest' },
      { $set: { lastSyncAt: syncedAt, counts } },
      { upsert: true }
    );

    res.json({ ok: true, syncedAt, counts });
  } catch (err) {
    res.status(500).json({ error: 'Push failed: ' + err.message });
  }
});

module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Southern Coast Sync API listening on port ${PORT}`);
  });
}
