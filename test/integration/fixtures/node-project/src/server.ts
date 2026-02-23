import express from 'express';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const app = express();
const prisma = new PrismaClient();

// Security issue: hardcoded secret
const SECRET = "my-secret-key-12345";

// Security issue: permissive CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  next();
});

// Performance issue: SELECT * equivalent, no pagination
app.get('/api/users', async (req, res) => {
  const users = await prisma.user.findMany();
  res.json(users);
});

// N+1 query issue
app.get('/api/users-with-posts', async (req, res) => {
  const users = await prisma.user.findMany();
  const result = [];
  for (const user of users) {
    const posts = await prisma.post.findMany({
      where: { authorId: user.id }
    });
    result.push({ ...user, posts });
  }
  res.json(result);
});

// Security issue: SQL injection via string interpolation
app.get('/api/search', async (req, res) => {
  const query = req.query.q as string;
  const results = await prisma.$queryRaw`SELECT * FROM "User" WHERE name LIKE '%${query}%'`;
  res.json(results);
});

// Security issue: JWT decoded without verification
app.get('/api/profile', (req, res) => {
  const token = req.headers.authorization;
  const decoded = jwt.decode(token);
  res.json(decoded);
});

// Best practice issue: console.log in production
app.post('/api/users', async (req, res) => {
  console.log('Creating user:', req.body);
  const user = await prisma.user.create({
    data: req.body
  });
  res.json(user);
});

// Security: eval usage
app.post('/api/compute', (req, res) => {
  const result = eval(req.body.expression);
  res.json({ result });
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});
